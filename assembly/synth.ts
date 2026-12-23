// Real-time synthesizer for the demo. No allocation after module start, no imports.
//
// Signal flow:  events -> voices -> {dry, delay send, reverb send} -> ping-pong delay
//               -> 8-line FDN reverb -> DC block -> master gain -> glue -> limiter/soft clip
//               (strings, choir and pad go through a chorus bus, choir through formant filters first)
//
// Instruments: 0 kick, 1 snare/clap, 2 hat, 3 acid, 4 sub bass, 5 pad, 6 pluck,
//              7 bell/lead, 8 riser, 9 impact, 10 drone, 11 perc, 12 supersaw, 13 choir,
//              14 electric piano, 15 strings, 16 clap, 17 marimba/kalimba, 18 tom, 19 shimmer

// ---------------------------------------------------------------- constants
const BLOCK: i32 = 128;
const TAU: f32 = 6.2831853;
const PI_F: f32 = 3.14159265;
const NUM_INST: i32 = 20;
const MAXQ: i32 = 4096;
const NPH: i32 = 28; // oscillator phases per voice

let sr: f32 = 48000;
let isr: f32 = 1.0 / 48000.0;
let bpm: f32 = 126;

// ---------------------------------------------------------------- buffers
const outL = memory.data(512, 16);
const outR = memory.data(512, 16);

const dryL = new StaticArray<f32>(BLOCK);
const dryR = new StaticArray<f32>(BLOCK);
const revL = new StaticArray<f32>(BLOCK);
const revR = new StaticArray<f32>(BLOCK);
const dlyL = new StaticArray<f32>(BLOCK);
const dlyR = new StaticArray<f32>(BLOCK);
const duckBuf = new StaticArray<f32>(BLOCK);

// ---------------------------------------------------------------- math helpers
const SINN: i32 = 4096;
const sineTab = new StaticArray<f32>(SINN + 1);
for (let i = 0; i <= SINN; i++) {
  unchecked(sineTab[i] = <f32>Math.sin(6.283185307179586 * <f64>i / <f64>SINN));
}

/** sine of a phase measured in cycles (any sign) */
@inline function sinc(ph: f32): f32 {
  let x = (ph - floorf(ph)) * <f32>SINN;
  let i = <i32>x;
  const f = x - <f32>i;
  i &= SINN - 1;
  const a = unchecked(sineTab[i]);
  return a + (unchecked(sineTab[i + 1]) - a) * f;
}
@inline function floorf(x: f32): f32 { return f32.floor(x); }
@inline function frac(x: f32): f32 { return x - f32.floor(x); }
@inline function clampf(x: f32, lo: f32, hi: f32): f32 { return x < lo ? lo : (x > hi ? hi : x); }
@inline function unit(x: f32, def: f32): f32 { return x == x ? clampf(x, 0, 1) : def; }
@inline function flush(x: f32): f32 { return f32.abs(x) < 1.0e-15 ? <f32>0 : x; }
/** per-sample multiplier for an exponential decay with time constant tau (seconds) */
@inline function decay(tau: f32): f32 { return Mathf.exp(-isr / tau); }
@inline function pow2(x: f32): f32 { return Mathf.exp(x * 0.69314718); }
/** fast tanh (Pade), exact limits at +-3 */
@inline function tanhf(x: f32): f32 {
  if (x > 3) return 1;
  if (x < -3) return -1;
  const x2 = x * x;
  return x * (27 + x2) / (27 + 9 * x2);
}
@inline function blep(t: f32, dt: f32): f32 {
  if (t < dt) { const x = t / dt; return x + x - x * x - 1; }
  if (t > 1 - dt) { const x = (t - 1) / dt; return x * x + x + x + 1; }
  return 0;
}
@inline function saw(t: f32, dt: f32): f32 { return 2 * t - 1 - blep(t, dt); }
@inline function square(t: f32, dt: f32): f32 {
  let v: f32 = t < 0.5 ? 1 : -1;
  v += blep(t, dt);
  v -= blep(frac(t + 0.5), dt);
  return v;
}

let seed: u32 = 0x9e3779b9;
@inline function rnd(): u32 {
  let x = seed;
  x ^= x << 13; x ^= x >> 17; x ^= x << 5;
  seed = x;
  return x;
}
/** white noise in [-1, 1) */
@inline function noise(): f32 { return <f32><i32>rnd() * 4.6566129e-10; }
@inline function urand(): f32 { return <f32>(rnd() >> 8) * 5.9604645e-8; }

// ---------------------------------------------------------------- filters
/** TPT state variable filter */
class SVF {
  s1: f32 = 0; s2: f32 = 0;
  a1: f32 = 0; a2: f32 = 0; a3: f32 = 0; k: f32 = 1;
  lp: f32 = 0; bp: f32 = 0; hp: f32 = 0;
  reset(): void { this.s1 = 0; this.s2 = 0; this.lp = 0; this.bp = 0; this.hp = 0; }
  @inline set(fc: f32, q: f32): void {
    const g = Mathf.tan(PI_F * clampf(fc, 10, sr * 0.45) * isr);
    const k: f32 = 1 / q;
    this.k = k;
    const a1: f32 = 1 / (1 + g * (g + k));
    this.a1 = a1;
    this.a2 = g * a1;
    this.a3 = g * g * a1;
  }
  @inline run(x: f32): void {
    const v3 = x - this.s2;
    const v1 = this.a1 * this.s1 + this.a2 * v3;
    const v2 = this.s2 + this.a2 * this.s1 + this.a3 * v3;
    this.s1 = flush(2 * v1 - this.s1);
    this.s2 = flush(2 * v2 - this.s2);
    this.lp = v2;
    this.bp = v1;
    this.hp = x - this.k * v1 - v2;
  }
}

// ---------------------------------------------------------------- voices
class Voice {
  active: bool = false;
  inst: i32 = 0;
  serial: u32 = 0;
  t: i32 = 0;      // samples since note start
  durS: i32 = 0;   // gate length in samples
  freq: f32 = 0;
  target: f32 = 0; // glide target
  vel: f32 = 0;
  a: f32 = 0;
  b: f32 = 0;
  c: f32 = 0;
  kill: f32 = 1;
  killStep: f32 = 0;
  amp: f32 = 0;    // envelopes and their multipliers
  e1: f32 = 0; e2: f32 = 0; e3: f32 = 0;
  m1: f32 = 0; m2: f32 = 0; m3: f32 = 0;
  panL: f32 = 0.7071; panR: f32 = 0.7071;
  z1: f32 = 0; z2: f32 = 0;
  ph: StaticArray<f32> = new StaticArray<f32>(NPH);
  inc: StaticArray<f32> = new StaticArray<f32>(NPH);
  fa: SVF = new SVF();
  fb: SVF = new SVF();
  // ladder state
  l1: f32 = 0; l2: f32 = 0; l3: f32 = 0; l4: f32 = 0;

  @inline setPan(p: f32): void {
    const x = clampf(p, 0, 1) * 0.25;
    this.panL = sinc(x + 0.25);
    this.panR = sinc(x);
  }
  /** fast declick fade used for voice stealing; returns false when finished */
  @inline tick(): bool {
    if (this.killStep > 0) {
      this.kill -= this.killStep;
      if (this.kill <= 0) { this.kill = 0; this.active = false; return false; }
    }
    return true;
  }
}

//                                        kick snr hat acid sub pad arp bell rise imp drone perc saw choir ep str clap mar tom shim
const POLY: StaticArray<i32> = [            1,  3,  4,  1,   1, 14, 12,  8,   2,   2,  4,    8,  18,  12,  14, 14,  3,  10,  5,  14];
const SPARE: StaticArray<i32> = [           2,  2,  3,  1,   2,  6,  4,  3,   1,   1,  2,    3,   6,   5,   4,  6,  1,   3,  2,   4];
const poolStart = new StaticArray<i32>(NUM_INST);
const poolSize = new StaticArray<i32>(NUM_INST);
let totalVoices: i32 = 0;
for (let i = 0; i < NUM_INST; i++) {
  poolStart[i] = totalVoices;
  poolSize[i] = POLY[i] + SPARE[i];
  totalVoices += POLY[i] + SPARE[i];
}
const voices = new StaticArray<Voice>(totalVoices);
for (let i = 0; i < totalVoices; i++) voices[i] = new Voice();
let serialCounter: u32 = 0;

function allocVoice(inst: i32): Voice {
  const start = unchecked(poolStart[inst]);
  const size = unchecked(poolSize[inst]);
  let count = 0;
  let oldest: Voice | null = null;
  let free: Voice | null = null;
  let quietest: Voice | null = null;
  for (let i = start; i < start + size; i++) {
    const v = unchecked(voices[i]);
    if (!v.active) { free = v; continue; }
    if (v.killStep > 0) {
      if (quietest == null || v.kill < quietest.kill) quietest = v;
    } else {
      count++;
      if (oldest == null || v.serial < oldest.serial) oldest = v;
    }
  }
  if (count >= unchecked(POLY[inst]) && oldest != null) {
    oldest.killStep = isr / 0.004;
    if (quietest == null) quietest = oldest;
  }
  const v = free != null ? free : (quietest != null ? quietest : unchecked(voices[start]));
  v.active = true;
  v.inst = inst;
  v.serial = ++serialCounter;
  v.t = 0;
  v.kill = 1;
  v.killStep = 0;
  v.amp = 0;
  v.z1 = 0; v.z2 = 0;
  v.fa.reset();
  v.fb.reset();
  v.l1 = 0; v.l2 = 0; v.l3 = 0; v.l4 = 0;
  return v;
}

// ---------------------------------------------------------------- bus writers
@inline function mixOut(i: i32, l: f32, r: f32, rev: f32, dly: f32): void {
  unchecked(dryL[i] += l);
  unchecked(dryR[i] += r);
  unchecked(revL[i] += l * rev);
  unchecked(revR[i] += r * rev);
  unchecked(dlyL[i] += l * dly);
  unchecked(dlyR[i] += r * dly);
}

// ---------------------------------------------------------------- sidechain
let duckDepth: f32 = 0;
let duckT: i32 = 1 << 30;
let duckEnv: f32 = 0;

function renderDuck(from: i32, to: i32): void {
  const hold = <i32>(0.035 * sr);
  const len: f32 = sr * 60.0 / bpm * 0.68;
  const up: f32 = 1 - decay(0.0022);
  for (let i = from; i < to; i++) {
    let target: f32 = 0;
    if (duckT < hold) target = 1;
    else {
      const x: f32 = 1 - <f32>(duckT - hold) / len;
      if (x > 0) target = x * x;
    }
    if (duckT < (1 << 30)) duckT++;
    duckEnv = flush(duckEnv + (target - duckEnv) * up);
    unchecked(duckBuf[i] = 1 - duckDepth * duckEnv);
  }
}

// ---------------------------------------------------------------- 0 kick
function startKick(v: Voice): void {
  duckDepth = v.c;
  duckT = 0;
  const end: f32 = (v.freq >= 30 && v.freq <= 90) ? v.freq : 49;
  v.freq = end;
  v.ph[0] = 0;
  v.e1 = 1; v.m1 = decay(0.028);             // body pitch sweep
  v.e2 = 1; v.m2 = decay(0.0045);            // punch sweep
  v.e3 = 1; v.m3 = decay(0.075 + v.b * v.b * 0.28); // tail
  v.durS = <i32>(sr * (0.2 + v.b * 0.55));
  v.fa.set(3200, 0.7);
}
function renderKick(v: Voice, from: i32, to: i32): void {
  const hold = <i32>(0.045 * sr);
  const drive: f32 = 1.15 + v.a * 1.7;
  const norm: f32 = 1 / tanhf(drive);
  const click: f32 = 0.08 + v.a * 0.22;
  const sweep: f32 = 105 + v.a * 40;
  const punch: f32 = 120 + v.a * 380;
  const fadeLen = <i32>(0.04 * sr);
  const gain: f32 = v.vel * 0.73;
  for (let i = from; i < to; i++) {
    if (!v.tick()) return;
    const f = v.freq + sweep * v.e1 + punch * v.e2;
    v.ph[0] = frac(v.ph[0] + f * isr);
    let env: f32 = 1;
    if (v.t > hold) { env = v.e3; v.e3 *= v.m3; }
    const left = v.durS - v.t;
    if (left < fadeLen) env *= <f32>left / <f32>fadeLen;
    let x = tanhf(sinc(v.ph[0]) * drive) * norm * env;
    if (v.t < <i32>(0.012 * sr)) {
      v.fa.run(noise());
      x += v.fa.bp * v.e2 * v.e2 * click * 2.0;
    }
    v.e1 *= v.m1; v.e2 *= v.m2;
    x *= gain * v.kill;
    unchecked(dryL[i] += x);
    unchecked(dryR[i] += x);
    if (++v.t >= v.durS) { v.active = false; return; }
  }
}

// ---------------------------------------------------------------- 1 snare / clap
function startSnare(v: Voice): void {
  v.freq = (v.freq >= 100 && v.freq <= 450) ? v.freq : 188;
  v.ph[0] = 0; v.ph[1] = 0.0;
  v.e1 = 1; v.m1 = decay(0.072);  // snare noise
  v.e2 = 1; v.m2 = decay(0.048);  // body
  v.e3 = 1; v.m3 = decay(0.0065); // clap burst
  v.z1 = 1;                       // clap tail
  v.z2 = decay(0.085 + v.b * 0.12);
  v.durS = <i32>(sr * 0.55);
  v.fa.set(2600 + v.b * 1800, 0.65);
  v.fb.set(1150 + v.b * 500, 1.4);
}
function renderSnare(v: Voice, from: i32, to: i32): void {
  const burst = <i32>(0.0105 * sr);
  const tailAt = <i32>(0.028 * sr);
  const fadeLen = <i32>(0.05 * sr);
  const clap = v.a;
  const snare: f32 = 1 - v.a;
  const gain: f32 = v.vel * 1.12;
  for (let i = from; i < to; i++) {
    if (!v.tick()) return;
    const atk: f32 = v.t < 32 ? <f32>v.t * 0.03125 : 1;
    const nz = noise();
    let l: f32 = 0;
    if (snare > 0.005) {
      v.fa.run(nz);
      const pm: f32 = 1 + 0.55 * v.e2 * v.e2;
      v.ph[0] = frac(v.ph[0] + v.freq * pm * isr);
      v.ph[1] = frac(v.ph[1] + v.freq * 1.78 * pm * isr);
      l += ((v.fa.bp * 0.7 + v.fa.hp * 0.3) * v.e1 * 0.95 +
            (sinc(v.ph[0]) * 0.65 + sinc(v.ph[1]) * 0.3) * v.e2) * snare;
    }
    if (clap > 0.005) {
      v.fb.run(nz);
      let env: f32 = 0;
      if (v.t < tailAt) {
        if (v.t > 0 && v.t % burst == 0) v.e3 = 1;
        env = v.e3; v.e3 *= v.m3;
      } else {
        env = v.z1 * 0.8; v.z1 *= v.z2;
      }
      l += v.fb.bp * env * 1.9 * clap;
    }
    const left = v.durS - v.t;
    if (left < fadeLen) l *= <f32>left / <f32>fadeLen;
    l = tanhf(l * 1.2) * atk * gain * v.kill;
    v.e1 *= v.m1; v.e2 *= v.m2;
    mixOut(i, l, l, 0.26, 0.03);
    if (++v.t >= v.durS) { v.active = false; return; }
  }
}

// ---------------------------------------------------------------- 2 hat
const HATF: StaticArray<f32> = [205.3, 304.4, 369.6, 522.7, 540.0, 800.0];
function startHat(v: Voice): void {
  const scale: f32 = 1.65 + v.a * 0.5;
  for (let k = 0; k < 6; k++) {
    v.ph[k] = urand();
    v.inc[k] = HATF[k] * scale * isr;
  }
  const tau = clampf(<f32>v.durS * isr * 0.34, 0.010, 0.5);
  v.e1 = 1; v.m1 = decay(tau);
  v.durS = <i32>(sr * clampf(tau * 6, 0.05, 2.0));
  v.fa.set(8200 + v.a * 3000, 0.9);
  v.fb.set(5800 + v.a * 2500, 0.75);
  v.setPan(v.b);
}
function renderHat(v: Voice, from: i32, to: i32): void {
  const fadeLen = <i32>(0.01 * sr);
  const gain: f32 = v.vel * 0.72;
  const bright: f32 = 0.35 + v.a * 0.45;
  for (let i = from; i < to; i++) {
    if (!v.tick()) return;
    let s: f32 = 0;
    for (let k = 0; k < 6; k++) {
      let p = unchecked(v.ph[k]);
      const d = unchecked(v.inc[k]);
      s += square(p, d);
      p += d; if (p >= 1) p -= 1;
      unchecked(v.ph[k] = p);
    }
    const nz = noise();
    v.fa.run(s * 0.33 + nz * 0.7);
    v.fb.run(v.fa.bp * 0.9 + nz * bright * 0.5);
    let env = v.e1;
    v.e1 *= v.m1;
    if (v.t < 48) env *= <f32>v.t / 48.0;
    const left = v.durS - v.t;
    if (left < fadeLen) env *= <f32>left / <f32>fadeLen;
    const x = v.fb.hp * env * gain * v.kill;
    mixOut(i, x * v.panL * 1.41, x * v.panR * 1.41, 0.07, 0.02);
    if (++v.t >= v.durS) { v.active = false; return; }
  }
}

// ---------------------------------------------------------------- 3 acid (mono, glide)
let acidHp: f32 = 0;
let acidHpX: f32 = 0;

function scheduleAcid(freq: f32, durS: i32, vel: f32, a: f32, b: f32, c: f32): void {
  let cur: Voice | null = null;
  const start = unchecked(poolStart[3]);
  for (let i = start; i < start + unchecked(poolSize[3]); i++) {
    const v = unchecked(voices[i]);
    if (v.active && v.killStep == 0) cur = v;
  }
  if (cur != null) {
    // overlapping note: slide into it without retriggering; otherwise retrigger
    // while keeping oscillator phase and filter state, so there is no click
    const slide = cur.t < cur.durS;
    cur.target = freq;
    cur.a = a; cur.b = b; cur.c = c;
    if (slide) {
      cur.durS = cur.t + durS;
      if (vel > cur.vel) cur.e1 = f32.max(cur.e1, 0.6);
    } else {
      cur.freq = freq;
      cur.t = 0;
      cur.durS = durS;
      cur.e1 = 1;
    }
    cur.vel = vel;
    cur.m1 = decay(0.07 + (1 - c) * 0.09 + b * 0.05);
    return;
  }
  const v = allocVoice(3);
  v.freq = freq; v.target = freq;
  v.durS = durS; v.vel = vel; v.a = a; v.b = b; v.c = c;
  v.ph[0] = 0;
  v.e1 = 1;
  v.m1 = decay(0.07 + (1 - c) * 0.09 + b * 0.05);
  v.e2 = 90 * Mathf.pow(2, b * 5.6); // smoothed base cutoff
  acidHp = 0; acidHpX = 0;
}
function renderAcid(v: Voice, from: i32, to: i32): void {
  const glide: f32 = 1 - decay(0.028);
  const atk: f32 = 1 - decay(0.0012);
  const rel: f32 = 1 - decay(0.009);
  const smooth: f32 = 1 - decay(0.01);
  const base: f32 = 90 * Mathf.pow(2, v.b * 5.6);
  const envOct: f32 = (0.8 + v.c * 3.2) * (0.55 + 0.45 * v.vel);
  const k: f32 = 0.4 + v.c * 3.35;
  const comp: f32 = 1 + k * 0.32;
  const sq = v.a;
  const hpR: f32 = 1 - TAU * 35 * isr;
  const gain: f32 = (0.3 + 0.7 * v.vel) * 0.40;
  for (let i = from; i < to; i++) {
    if (!v.tick()) return;
    v.freq += (v.target - v.freq) * glide;
    v.e2 += (base - v.e2) * smooth;
    const dt = v.freq * isr;
    const p = v.ph[0];
    const osc = saw(p, dt) * (1 - sq) + square(p, dt) * sq * 0.72;
    v.ph[0] = frac(p + dt);
    const fc = clampf(v.e2 * pow2(envOct * v.e1), 30, sr * 0.42);
    // zero-delay-feedback ladder, run at 2x
    const w = PI_F * fc * isr * 0.5;
    const g = w < 0.3 ? w * (1 + w * w * 0.33333) : Mathf.tan(w);
    const h: f32 = 1 / (1 + g);
    const G = g * h;
    const G2 = G * G;
    const G4 = G2 * G2;
    const inS = osc * comp * 0.8;
    const den: f32 = 1 / (1 + k * G4);
    let y: f32 = 0;
    for (let os = 0; os < 2; os++) {
      const S = (G2 * G * v.l1 + G2 * v.l2 + G * v.l3 + v.l4) * h;
      const u = tanhf((inS - k * S) * den);
      let d = (u - v.l1) * G; let y1 = d + v.l1; v.l1 = y1 + d;
      d = (y1 - v.l2) * G; const y2 = d + v.l2; v.l2 = y2 + d;
      d = (y2 - v.l3) * G; const y3 = d + v.l3; v.l3 = y3 + d;
      d = (y3 - v.l4) * G; const y4 = d + v.l4; v.l4 = y4 + d;
      y += y4;
    }
    v.e1 *= v.m1;
    v.e1 = flush(v.e1);
    const gate = v.t < v.durS;
    v.amp += ((gate ? <f32>1 : <f32>0) - v.amp) * (gate ? atk : rel);
    let x = tanhf(y * 0.5 * 1.8);
    const hp = x - acidHpX + hpR * acidHp;
    acidHpX = x; acidHp = flush(hp);
    x = hp * v.amp * gain * v.kill * unchecked(duckBuf[i]);
    mixOut(i, x, x, 0.06, 0.16);
    v.t++;
    if (!gate && v.amp < 0.0002) { v.active = false; return; }
  }
  v.l1 = flush(v.l1); v.l2 = flush(v.l2); v.l3 = flush(v.l3); v.l4 = flush(v.l4);
}

// ---------------------------------------------------------------- 4 sub / rolling bass
function startSub(v: Voice): void {
  v.ph[0] = 0;    // sine
  v.ph[1] = 0.5;  // saw starts at its zero crossing
  v.ph[2] = 0.5;
  v.e1 = 1; v.m1 = decay(0.055 + v.a * 0.03);
}
function renderSub(v: Voice, from: i32, to: i32): void {
  const atk: f32 = 1 - decay(0.0016);
  const rel: f32 = 1 - decay(0.008);
  const dt = v.freq * isr;
  const grit = v.a;
  const drive: f32 = 1 + grit * 3;
  const norm: f32 = 1 / tanhf(drive * 0.9);
  const gain: f32 = v.vel * 0.34;
  for (let i = from; i < to; i++) {
    if (!v.tick()) return;
    if ((v.t & 15) == 0) v.fa.set(v.freq * (2.2 + 6.5 * v.e1 + grit * 5), 0.8 + grit * 0.7);
    v.ph[0] = frac(v.ph[0] + dt);
    const s = (saw(v.ph[1], dt) + saw(v.ph[2], dt * 1.004)) * 0.5;
    v.ph[1] = frac(v.ph[1] + dt);
    v.ph[2] = frac(v.ph[2] + dt * 1.004);
    v.fa.run(s);
    let x = sinc(v.ph[0]) * 0.82 + v.fa.lp * (0.42 + grit * 0.25);
    x = tanhf(x * drive * 0.9) * norm;
    v.e1 *= v.m1;
    const gate = v.t < v.durS;
    v.amp += ((gate ? <f32>1 : <f32>0) - v.amp) * (gate ? atk : rel);
    x *= v.amp * gain * v.kill * unchecked(duckBuf[i]);
    unchecked(dryL[i] += x);
    unchecked(dryR[i] += x);
    v.t++;
    if (!gate && v.amp < 0.0002) { v.active = false; return; }
  }
}

// ---------------------------------------------------------------- 5 pad
const DETUNE: StaticArray<f32> = [-0.1100, -0.0629, -0.0195, 0.0, 0.0199, 0.0621, 0.1077];
const SPREAD: StaticArray<f32> = [0.05, 0.82, 0.3, 0.5, 0.7, 0.18, 0.95];
const spreadL = new StaticArray<f32>(8);
const spreadR = new StaticArray<f32>(8);
for (let i = 0; i < 7; i++) {
  spreadL[i] = <f32>Math.cos(<f64>SPREAD[i] * 1.5707963);
  spreadR[i] = <f32>Math.sin(<f64>SPREAD[i] * 1.5707963);
}
const sideL = new StaticArray<f32>(8);
const sideR = new StaticArray<f32>(8);
for (let i = 0; i < 3; i++) { sideL[i] = 1; sideR[i + 3] = 1; }

let bankL: f32 = 0, bankR: f32 = 0;
/** eight band-limited saws (v.ph, v.inc; an unused lane has inc 0 and gain 0) panned into bankL/R */
@inline function sawBank(v: Voice, vib: f32, gl: StaticArray<f32>, gr: StaticArray<f32>): void {
  const php = changetype<usize>(v.ph), inp = changetype<usize>(v.inc);
  const one = f32x4.splat(1), two = f32x4.splat(2), k = f32x4.splat(vib);
  let l = f32x4.splat(0), r = f32x4.splat(0);
  for (let o: usize = 0; o < 32; o += 16) {
    let t = v128.load(php + o);
    const d = f32x4.mul(v128.load(inp + o), k);
    const lo = f32x4.div(t, d), hi = f32x4.div(f32x4.sub(t, one), d);
    const blo = f32x4.sub(f32x4.sub(f32x4.mul(two, lo), f32x4.mul(lo, lo)), one);
    const bhi = f32x4.add(f32x4.add(f32x4.mul(hi, hi), f32x4.mul(two, hi)), one);
    const blepped = v128.or(v128.and(blo, f32x4.lt(t, d)), v128.and(bhi, f32x4.gt(t, f32x4.sub(one, d))));
    const x = f32x4.sub(f32x4.sub(f32x4.mul(two, t), one), blepped);
    l = f32x4.add(l, f32x4.mul(x, v128.load(changetype<usize>(gl) + o)));
    r = f32x4.add(r, f32x4.mul(x, v128.load(changetype<usize>(gr) + o)));
    t = f32x4.add(t, d);
    v128.store(php + o, f32x4.sub(t, v128.and(one, f32x4.ge(t, one))));
  }
  bankL = f32x4.extract_lane(l, 0) + f32x4.extract_lane(l, 1) + f32x4.extract_lane(l, 2) + f32x4.extract_lane(l, 3);
  bankR = f32x4.extract_lane(r, 0) + f32x4.extract_lane(r, 1) + f32x4.extract_lane(r, 2) + f32x4.extract_lane(r, 3);
}

function startPad(v: Voice): void {
  for (let k = 0; k < 7; k++) {
    v.ph[k] = urand();
    v.inc[k] = v.freq * (1 + DETUNE[k] * 0.16) * isr;
  }
  v.ph[7] = urand(); // filter LFO (lane 7 of the saw bank stands still)
  v.inc[7] = 0;
  const dur: f32 = <f32>v.durS * isr;
  v.m1 = isr / clampf(dur * 0.28, 0.04, 1.6);    // attack step
  v.m2 = decay(clampf(dur * 0.35, 0.25, 1.8) / 4.6); // release
  v.e1 = 0;
}
function renderPad(v: Voice, from: i32, to: i32): void {
  const glassy = v.a;
  const sawAmt: f32 = Mathf.cos(glassy * PI_F * 0.5);
  const glAmt: f32 = Mathf.sin(glassy * PI_F * 0.5);
  const base: f32 = 260 * Mathf.pow(2, v.b * 5.2) + v.freq;
  const gain: f32 = v.vel * 0.072;
  for (let i = from; i < to; i++) {
    if (!v.tick()) return;
    if (v.t < v.durS) {
      v.e1 = f32.min(v.e1 + v.m1, 1);
      v.amp = v.e1 * v.e1 * (3 - 2 * v.e1);
    } else {
      v.amp *= v.m2;
      if (v.amp < 0.0012) { v.active = false; return; }
    }
    if ((v.t & 31) == 0) {
      v.ph[7] = frac(v.ph[7] + 32 * isr * 0.13);
      const fc = base * (1 + 0.28 * sinc(v.ph[7])) * (0.45 + 0.55 * v.amp);
      v.fa.set(fc, 0.8);
      v.fb.set(fc * 1.03, 0.8);
    }
    let sl: f32 = 0, sr2: f32 = 0, gl: f32 = 0, gr: f32 = 0;
    if (sawAmt > 0.02) {
      sawBank(v, 1, spreadL, spreadR);
      sl = bankL; sr2 = bankR;
    } else {
      for (let k = 0; k < 7; k++) unchecked(v.ph[k] = frac(v.ph[k] + v.inc[k]));
    }
    if (glAmt > 0.02) {
      // soft, glassy: phase-modulated sines with a shimmering octave
      const p1 = v.ph[1], p3 = v.ph[3], p5 = v.ph[5];
      const c0 = sinc(p3 + 0.09 * sinc(p3 * 2));
      const m: f32 = 0.05 + v.b * 0.12;
      gl = c0 + sinc(p1 + m * sinc(p1 * 3)) * 0.8 + sinc(p5 * 2) * (0.1 + v.b * 0.25);
      gr = c0 + sinc(p5 + m * sinc(p5 * 3)) * 0.8 + sinc(p1 * 2) * (0.1 + v.b * 0.25);
    }
    v.fa.run(sl * sawAmt);
    v.fb.run(sr2 * sawAmt);
    const g = v.amp * gain * v.kill;
    const l = (v.fa.lp + gl * glAmt * 1.05) * g;
    const r = (v.fb.lp + gr * glAmt * 1.05) * g;
    unchecked(enL[i] += l);
    unchecked(enR[i] += r);
    v.t++;
  }
}

// ---------------------------------------------------------------- 6 pluck / arp
function startPluck(v: Voice): void {
  v.ph[0] = 0; v.ph[1] = 0; v.ph[2] = 0.5; v.ph[3] = 0.5;
  const dur: f32 = <f32>v.durS * isr;
  v.e1 = 1; v.m1 = decay(clampf(dur * 0.9, 0.07, 0.7)); // amplitude
  v.e2 = 1; v.m2 = decay(0.035 + v.b * 0.075);          // timbre
  v.m3 = decay(0.025);                                  // release
  v.e3 = 1;
  v.setPan(v.c);
}
function renderPluck(v: Voice, from: i32, to: i32): void {
  const fm = v.a;
  const sw: f32 = 1 - v.a;
  const dt = v.freq * isr;
  const idx: f32 = (0.08 + v.b * 0.42) * clampf(1600 / v.freq, 0.25, 1.2);
  const atk = <f32>0.0015 * sr;
  const gain: f32 = v.vel * 0.235;
  for (let i = from; i < to; i++) {
    if (!v.tick()) return;
    let x: f32 = 0;
    if (sw > 0.01) {
      if ((v.t & 15) == 0) v.fa.set(v.freq * 1.3 + 300 * Mathf.pow(2, v.b * 5) * v.e2 + 150, 1.9);
      const s = saw(v.ph[2], dt) + saw(v.ph[3], dt * 1.006);
      v.ph[2] = frac(v.ph[2] + dt);
      v.ph[3] = frac(v.ph[3] + dt * 1.006);
      v.fa.run(s * 0.55);
      x += v.fa.lp * sw * 1.1;
    }
    if (fm > 0.01) {
      v.ph[0] = frac(v.ph[0] + dt);
      v.ph[1] = frac(v.ph[1] + dt * 2.001);
      const mod = sinc(v.ph[1]) * idx * (0.15 + v.e2);
      x += sinc(v.ph[0] + mod) * fm * 0.95;
    }
    let env = v.e1;
    v.e1 *= v.m1; v.e2 *= v.m2;
    v.e2 = flush(v.e2);
    if (<f32>v.t < atk) env *= <f32>v.t / atk;
    if (v.t >= v.durS) { env *= v.e3; v.e3 *= v.m3; }
    x *= env * gain * v.kill * unchecked(duckBuf[i]);
    mixOut(i, x * v.panL * 1.41, x * v.panR * 1.41, 0.24, 0.42);
    v.t++;
    if (env < 0.0002 && v.t > 200) { v.active = false; return; }
  }
}

// ---------------------------------------------------------------- 7 bell / lead
function startBell(v: Voice): void {
  for (let k = 0; k < 8; k++) v.ph[k] = 0;
  v.ph[3] = 0.5; v.ph[4] = 0.25;
  const dur: f32 = <f32>v.durS * isr;
  v.e1 = 1; v.m1 = decay(clampf(dur * 0.7, 0.35, 2.2));  // bell amp
  v.e2 = 1; v.m2 = decay(clampf(dur * 0.25, 0.08, 0.6)); // bell brightness
  v.e3 = 1; v.m3 = decay(0.11);                          // lead release
  v.setPan(0.5 + (urand() - 0.5) * 0.3);
}
function renderBell(v: Voice, from: i32, to: i32): void {
  const lead = v.a;
  const bell: f32 = 1 - v.a;
  const dt = v.freq * isr;
  const atk = <f32>0.002 * sr;
  const gain: f32 = v.vel * 0.35;
  const idx: f32 = (0.1 + v.b * 0.3) * clampf(1800 / v.freq, 0.25, 1.0);
  const leadAtk: f32 = 1 - decay(0.018);
  for (let i = from; i < to; i++) {
    if (!v.tick()) return;
    let l: f32 = 0, r: f32 = 0;
    let env: f32 = 0;
    if (bell > 0.01) {
      v.ph[0] = frac(v.ph[0] + dt);
      v.ph[1] = frac(v.ph[1] + dt * 3.503);
      v.ph[2] = frac(v.ph[2] + dt * 2.0015);
      const m = sinc(v.ph[1]) * idx * (0.2 + v.e2);
      let x = sinc(v.ph[0] + m) * 0.8 + sinc(v.ph[2] + m * 0.4) * 0.22 * v.e2;
      let e = v.e1;
      if (<f32>v.t < atk) e *= <f32>v.t / atk;
      env = e;
      x *= e * bell;
      l = x; r = x;
    }
    v.e1 *= v.m1; v.e2 *= v.m2;
    v.e2 = flush(v.e2);
    if (lead > 0.01) {
      // singing lead: detuned saws + triangle-ish sine, vibrato fading in
      const onset = clampf((<f32>v.t * isr - 0.12) * 3.5, 0, 1);
      v.ph[6] = frac(v.ph[6] + 5.4 * isr);
      const vib: f32 = 1 + sinc(v.ph[6]) * 0.0085 * onset;
      const d = dt * vib;
      const s1 = saw(v.ph[3], d * 0.996);
      const s2 = saw(v.ph[4], d * 1.004);
      v.ph[3] = frac(v.ph[3] + d * 0.996);
      v.ph[4] = frac(v.ph[4] + d * 1.004);
      v.ph[5] = frac(v.ph[5] + d);
      if ((v.t & 15) == 0) {
        const fc = v.freq * (2 + v.b * 5 + 2.5 * v.e2) + 300;
        v.fa.set(fc, 1.4);
        v.fb.set(fc * 1.05, 1.4);
      }
      const body = sinc(v.ph[5]) * 0.5;
      v.fa.run(s1 * 0.45 + s2 * 0.15);
      v.fb.run(s2 * 0.45 + s1 * 0.15);
      if (v.t < v.durS) v.z1 += (1 - v.z1) * leadAtk;
      else v.z1 *= v.m3;
      const e = v.z1 * lead * 0.82;
      l += (v.fa.lp + body) * e;
      r += (v.fb.lp + body) * e;
      env = f32.max(env, v.z1);
    }
    // bell tails ring past the gate, but are windowed out for very short notes
    if (v.t > v.durS && bell > 0.01) v.e1 *= 0.99997;
    const g = gain * v.kill;
    mixOut(i, l * g * v.panL * 1.41, r * g * v.panR * 1.41, 0.45, 0.3);
    v.t++;
    if (env < 0.0002 && v.t > v.durS) { v.active = false; return; }
  }
}

// ---------------------------------------------------------------- 8 riser
function startRiser(v: Voice): void {
  v.freq = (v.freq >= 25 && v.freq <= 1000) ? v.freq : 110;
  v.ph[0] = 0; v.ph[1] = 0.33; v.ph[2] = 0.66;
}
function renderRiser(v: Voice, from: i32, to: i32): void {
  const tone = v.a;
  const nAmt: f32 = Mathf.cos(tone * PI_F * 0.5);
  const tAmt: f32 = Mathf.sin(tone * PI_F * 0.5);
  const inv: f32 = 1 / <f32>v.durS;
  const fadeIn: f32 = sr * 0.02;
  const fadeOut: f32 = sr * 0.006;
  const gain: f32 = v.vel * 0.2;
  for (let i = from; i < to; i++) {
    if (!v.tick()) return;
    const x = <f32>v.t * inv;
    if ((v.t & 15) == 0) {
      const fc: f32 = <f32>250 * Mathf.pow(2, x * (4.2 + v.b * 1.6));
      v.fa.set(fc, 1.3 + x * 2.2);
      v.fb.set(fc * 1.09, 1.3 + x * 2.2);
      v.e1 = v.freq * Mathf.pow(2, x * x * 3.0) * isr;
    }
    let env: f32 = 0.07 + 0.93 * x * x;
    if (<f32>v.t < fadeIn) env *= <f32>v.t / fadeIn;
    const left = <f32>(v.durS - v.t);
    if (left < fadeOut) env *= left / fadeOut;
    v.fa.run(noise());
    v.fb.run(noise());
    const d = v.e1;
    const s1 = saw(v.ph[0], d), s2 = saw(v.ph[1], d * 1.011), s3 = saw(v.ph[2], d * 0.989);
    v.ph[0] = frac(v.ph[0] + d);
    v.ph[1] = frac(v.ph[1] + d * 1.011);
    v.ph[2] = frac(v.ph[2] + d * 0.989);
    const g = env * gain * v.kill;
    const l = (v.fa.bp * nAmt * 1.5 + (s1 + s2 * 0.8) * tAmt * 0.38) * g;
    const r = (v.fb.bp * nAmt * 1.5 + (s1 + s3 * 0.8) * tAmt * 0.38) * g;
    mixOut(i, l, r, 0.3, 0.1);
    if (++v.t >= v.durS) { v.active = false; return; }
  }
}

// ---------------------------------------------------------------- 9 impact
function startImpact(v: Voice): void {
  v.freq = (v.freq >= 20 && v.freq <= 80) ? v.freq : 34;
  v.ph[0] = 0;
  v.e1 = 1; v.m1 = decay(0.09);  // pitch
  v.e2 = 1; v.m2 = decay(0.32 + v.b * 0.5);  // boom
  v.e3 = 1; v.m3 = decay(0.22 + v.a * 0.45); // wash
  v.durS = <i32>(sr * (2.0 + v.b * 2.0));
}
function renderImpact(v: Voice, from: i32, to: i32): void {
  const fadeLen = <i32>(0.3 * sr);
  const gain: f32 = v.vel * 0.54;
  for (let i = from; i < to; i++) {
    if (!v.tick()) return;
    if ((v.t & 31) == 0) {
      const fc: f32 = 180 + (2500 + v.a * 7000) * v.e3;
      v.fa.set(fc, 0.6);
      v.fb.set(fc, 0.6);
    }
    v.ph[0] = frac(v.ph[0] + (v.freq + 75 * v.e1) * isr);
    const boom = tanhf(sinc(v.ph[0]) * 1.6) * v.e2;
    v.fa.run(noise());
    v.fb.run(noise());
    let atk: f32 = v.t < 96 ? <f32>v.t / 96.0 : 1;
    const left = v.durS - v.t;
    if (left < fadeLen) atk *= <f32>left / <f32>fadeLen;
    const w = v.e3 * 0.5;
    const g = gain * v.kill * atk;
    const l = (boom * 0.8 + v.fa.lp * w) * g;
    const r = (boom * 0.8 + v.fb.lp * w) * g;
    v.e1 *= v.m1; v.e2 *= v.m2; v.e3 *= v.m3;
    unchecked(dryL[i] += l);
    unchecked(dryR[i] += r);
    unchecked(revL[i] += v.fa.lp * w * g * 1.3 + boom * g * 0.12);
    unchecked(revR[i] += v.fb.lp * w * g * 1.3 + boom * g * 0.12);
    if (++v.t >= v.durS) { v.active = false; return; }
  }
}

// ---------------------------------------------------------------- 10 drone
const PARTIALS: i32 = 12;
function startDrone(v: Voice): void {
  for (let k = 0; k < PARTIALS; k++) {
    const h = <f32>(k + 1);
    v.ph[k] = urand();
    v.ph[k + PARTIALS] = urand();
    // slowly beating pair per partial
    const beat: f32 = (0.11 + 0.09 * h * (0.4 + urand())) * (0.35 + v.b * 1.6);
    v.inc[k] = v.freq * h * isr;
    v.inc[k + PARTIALS] = (v.freq * h + beat) * isr;
  }
  v.ph[2 * PARTIALS] = urand();  // "jivari" sweep
  v.ph[2 * PARTIALS + 1] = 0;    // sub
  const dur: f32 = <f32>v.durS * isr;
  v.m1 = isr / clampf(dur * 0.3, 0.05, 2.5);
  v.m2 = decay(clampf(dur * 0.3, 0.3, 2.5) / 4.6);
  v.e1 = 0;
}
// per-voice partial gains are recomputed at control rate into these scratch tables
const dGain = new StaticArray<f32>(10 * PARTIALS);
function renderDrone(v: Voice, from: i32, to: i32, slot: i32): void {
  const gain: f32 = v.vel * 0.16;
  const sweepRate: f32 = 0.06 + v.b * 0.3;
  const base = slot * PARTIALS;
  let fresh = true;
  for (let i = from; i < to; i++) {
    if (!v.tick()) return;
    if (v.t < v.durS) {
      v.e1 = f32.min(v.e1 + v.m1, 1);
      v.amp = v.e1 * v.e1;
    } else {
      v.amp *= v.m2;
      if (v.amp < 0.0001) { v.active = false; return; }
    }
    if (fresh || (v.t & 63) == 0) {
      fresh = false;
      if ((v.t & 63) == 0) v.ph[2 * PARTIALS] = frac(v.ph[2 * PARTIALS] + 64 * isr * sweepRate);
      const centre: f32 = 2.5 + (1.5 + v.a * 6) * (0.5 + 0.5 * sinc(v.ph[2 * PARTIALS]));
      for (let k = 0; k < PARTIALS; k++) {
        const h = <f32>(k + 1);
        const d = h - centre;
        let g: f32 = (<f32>1 / Mathf.pow(h, 1.55 - v.a * 0.85)) * 0.55 + (0.2 + v.a * 0.25) / (1 + d * d * 1.4);
        if (v.freq * h > sr * 0.4) g = 0;
        unchecked(dGain[base + k] = g);
      }
    }
    let l: f32 = 0, r: f32 = 0;
    for (let k = 0; k < PARTIALS; k++) {
      let p = unchecked(v.ph[k]) + unchecked(v.inc[k]);
      let q = unchecked(v.ph[k + PARTIALS]) + unchecked(v.inc[k + PARTIALS]);
      p -= floorf(p); q -= floorf(q);
      unchecked(v.ph[k] = p);
      unchecked(v.ph[k + PARTIALS] = q);
      const s1 = sinc(p), s2 = sinc(q);
      const g = unchecked(dGain[base + k]);
      if (k & 1) { l += (s1 + s2 * 0.45) * g; r += (s2 + s1 * 0.45) * g; }
      else { l += (s2 + s1 * 0.45) * g; r += (s1 + s2 * 0.45) * g; }
    }
    v.ph[2 * PARTIALS + 1] = frac(v.ph[2 * PARTIALS + 1] + v.freq * 0.5 * isr);
    const sub = v.freq > 70 ? sinc(v.ph[2 * PARTIALS + 1]) * 0.3 : <f32>0;
    const g = v.amp * gain * v.kill * unchecked(duckBuf[i]);
    mixOut(i, (l * 0.75 + sub) * g, (r * 0.75 + sub) * g, 0.42, 0.04);
    v.t++;
  }
}

// ---------------------------------------------------------------- 11 perc
function startPerc(v: Voice): void {
  v.ph[0] = 0; v.ph[1] = 0; v.ph[2] = 0; v.ph[3] = 0;
  const a = v.a;
  v.e1 = 1; v.m1 = decay(clampf(<f32>v.durS * isr * 0.5, 0.03, 0.4)); // amp
  v.e2 = 1; v.m2 = decay(0.018);  // pitch bend
  v.e3 = 1; v.m3 = decay(0.03);   // upper partial / FM index
  v.durS = <i32>(sr * 2.0);
  v.z1 = clampf(1 - a * 2, 0, 1);              // wood weight
  v.z2 = clampf(a * 2 - 1, 0, 1);              // blip weight
  v.setPan(v.c);
  v.fa.set(f32.min(v.freq * 3, 9000), 1.5);
}
function renderPerc(v: Voice, from: i32, to: i32): void {
  const wood = v.z1, blip = v.z2;
  const skin: f32 = 1 - wood - blip;
  const dt = v.freq * isr;
  const gain: f32 = v.vel * 0.50;
  const bend: f32 = 0.45 * skin + 0.25 * wood - 0.4 * blip;
  for (let i = from; i < to; i++) {
    if (!v.tick()) return;
    const d = dt * (1 + bend * v.e2);
    v.ph[0] = frac(v.ph[0] + d);
    let x: f32 = 0;
    if (wood > 0.01) {
      v.ph[1] = frac(v.ph[1] + d * 2.76);
      x += (sinc(v.ph[0]) * 0.8 + sinc(v.ph[1]) * 0.45 * v.e3) * wood * v.e3 * 0.4;
      x += sinc(v.ph[0]) * wood * v.e1 * 0.55;
    }
    if (skin > 0.01) {
      v.ph[2] = frac(v.ph[2] + d * 1.593);
      v.ph[3] = frac(v.ph[3] + d * 2.295);
      x += (sinc(v.ph[0]) * 0.85 + sinc(v.ph[2]) * 0.3 * v.e3 + sinc(v.ph[3]) * 0.22 * v.e3) * skin * v.e1;
    }
    if (blip > 0.01) {
      v.ph[1] = frac(v.ph[1] + d * 1.41);
      x += sinc(v.ph[0] + sinc(v.ph[1]) * 0.55 * v.e3 + sinc(v.ph[1]) * 0.04) * blip * v.e1 * 0.85;
    }
    if (v.t < 96) {
      v.fa.run(noise());
      const tr: f32 = 1 - <f32>v.t / 96.0;
      x = x * (<f32>v.t / 96.0 + 0.0) + v.fa.bp * tr * <f32>v.t / 96.0 * 1.2 * (1 - blip);
    }
    const env = v.e1;
    v.e1 *= v.m1; v.e2 *= v.m2; v.e3 *= v.m3;
    v.e2 = flush(v.e2); v.e3 = flush(v.e3);
    x *= gain * v.kill;
    mixOut(i, x * v.panL * 1.41, x * v.panR * 1.41, 0.17, 0.18);
    v.t++;
    if (env < 0.0003 || v.t >= v.durS) { v.active = false; return; }
  }
}

// ---------------------------------------------------------------- ensemble + choir buses
const chL = new StaticArray<f32>(BLOCK);
const chR = new StaticArray<f32>(BLOCK);
const enL = new StaticArray<f32>(BLOCK);
const enR = new StaticArray<f32>(BLOCK);
let vowel: f32 = 0.7, vowelTarget: f32 = 0.7;
let tremPh: f32 = 0;

// ---------------------------------------------------------------- 12 supersaw (chord stabs and leads)
// a brightness, b sustain (0 stab .. 1 singing lead), c detune
function startSuper(v: Voice): void {
  const det: f32 = 0.07 + 0.11 * v.c;
  for (let k = 0; k < 7; k++) { v.ph[k] = urand(); v.inc[k] = v.freq * (1 + DETUNE[k] * det) * isr; }
  v.ph[7] = 0; v.inc[7] = 0;
  v.e2 = 1; v.m2 = decay(0.06 + v.b * 0.32);   // filter envelope
  v.e3 = 1; v.m3 = decay(0.09 + v.b * 0.5);    // amp decay to sustain
  v.m1 = decay(0.035 + v.b * 0.08);            // release
  v.e1 = 1; v.z2 = 1;
}
function renderSuper(v: Voice, from: i32, to: i32): void {
  const sus: f32 = 0.18 + 0.72 * v.b;
  const atk: f32 = 1 / (0.005 * sr);
  const gain: f32 = v.vel * 0.09;
  const base: f32 = v.freq * 1.3 + 260 * Mathf.pow(2, v.a * 4);
  const envAmt: f32 = 2.6 - v.b * 1.7;
  for (let i = from; i < to; i++) {
    if (!v.tick()) return;
    if ((v.t & 15) == 0) {
      const fc = f32.min(base * (1 + envAmt * v.e2), 11000);
      v.fa.set(fc, 0.85);
      v.fb.set(fc * 1.04, 0.85);
      if (v.b > 0.6) {
        const onset = clampf((<f32>v.t * isr - 0.16) * 3, 0, 1);
        v.z2 = 1 + sinc(<f32>v.t * isr * 5.3) * 0.006 * onset;
      }
    }
    sawBank(v, v.z2, spreadL, spreadR);
    const l = bankL, r = bankR;
    v.fa.run(l);
    v.fb.run(r);
    v.amp = f32.min(<f32>v.t * atk, 1) * (sus + (1 - sus) * v.e3) * v.e1;
    v.e2 = flush(v.e2 * v.m2); v.e3 = flush(v.e3 * v.m3);
    if (v.t >= v.durS) { v.e1 *= v.m1; if (v.e1 < 0.001) { v.active = false; return; } }
    const g = v.amp * gain * v.kill * (0.2 + 0.8 * unchecked(duckBuf[i]));
    mixOut(i, v.fa.lp * g, v.fb.lp * g, 0.3, 0.17);
    v.t++;
  }
}

// ---------------------------------------------------------------- 13 choir (formants live on the bus)
// a vowel (0 ooh .. 1 aah), b breath
function startChoir(v: Voice): void {
  for (let k = 0; k < 6; k++) v.ph[k] = urand();
  const dur: f32 = <f32>v.durS * isr;
  v.m1 = isr / clampf(dur * 0.25, 0.05, 0.45);
  v.m2 = decay(0.22);
  v.e1 = 0; v.z2 = 1;
  vowelTarget = v.a;
}
function renderChoir(v: Voice, from: i32, to: i32): void {
  const gain: f32 = v.vel * 0.145;
  const dt = v.freq * isr;
  const rate: f32 = 4.8 + v.ph[5];
  const breath: f32 = v.b * 0.35;
  for (let i = from; i < to; i++) {
    if (!v.tick()) return;
    if (v.t < v.durS) { v.e1 = f32.min(v.e1 + v.m1, 1); v.amp = v.e1 * v.e1 * (3 - 2 * v.e1); }
    else { v.amp *= v.m2; if (v.amp < 0.0002) { v.active = false; return; } }
    if ((v.t & 31) == 0) v.z2 = sinc(<f32>v.t * isr * rate + v.ph[4]) * 0.007 * clampf(<f32>v.t * isr * 2.5, 0.2, 1);
    const d1: f32 = dt * (1 + v.z2) * 0.997;
    const d2: f32 = dt * (1 - v.z2 * 0.6) * 1.004;
    const s1 = saw(v.ph[0], d1), s2 = saw(v.ph[1], d2);
    v.ph[0] = frac(v.ph[0] + d1);
    v.ph[1] = frac(v.ph[1] + d2);
    const nz = noise() * breath;
    const g = v.amp * gain * v.kill;
    unchecked(chL[i] += (s1 + s2 * 0.45 + nz) * g);
    unchecked(chR[i] += (s2 + s1 * 0.45 + nz) * g);
    v.t++;
  }
}

// ---------------------------------------------------------------- 14 electric piano
// a bark, b tremolo depth, c pan
function startEpiano(v: Voice): void {
  v.ph[0] = 0; v.ph[1] = 0; v.ph[2] = 0;
  v.e1 = 1; v.m1 = decay(clampf(1.6 * Mathf.sqrt(220 / v.freq), 0.45, 2.4));
  v.e2 = 1; v.m2 = decay(0.28);
  v.e3 = 1; v.m3 = decay(0.018);
  v.z1 = 1; v.z2 = decay(0.09); // release
  v.setPan(v.c);
}
function renderEpiano(v: Voice, from: i32, to: i32): void {
  const dt = v.freq * isr;
  const scale: f32 = clampf(900 / v.freq, 0.35, 1.2);
  const idx: f32 = (0.05 + v.a * 0.17 + v.vel * 0.09) * scale;
  const tine: f32 = v.freq * 14 < sr * 0.3 ? <f32>0.11 : <f32>0;
  const gain: f32 = v.vel * 0.22;
  const trem: f32 = v.b * 0.32;
  const atk: f32 = 1 / (0.003 * sr);
  for (let i = from; i < to; i++) {
    if (!v.tick()) return;
    v.ph[0] = frac(v.ph[0] + dt);
    v.ph[1] = frac(v.ph[1] + dt * 1.0006);
    v.ph[2] = frac(v.ph[2] + dt * 14);
    const m = sinc(v.ph[1]) * idx * (0.3 + 0.7 * v.e2);
    let x = sinc(v.ph[0] + m) + sinc(v.ph[2]) * tine * v.e3;
    let env = v.e1 * f32.min(<f32>v.t * atk, 1);
    v.e1 *= v.m1; v.e2 = flush(v.e2 * v.m2); v.e3 = flush(v.e3 * v.m3);
    if (v.t >= v.durS) { env *= v.z1; v.z1 *= v.z2; }
    x *= env * gain * v.kill * (0.6 + 0.4 * unchecked(duckBuf[i]));
    const w = sinc(tremPh + <f32>i * 4.6 * isr) * trem;
    mixOut(i, x * v.panL * 1.41 * (1 + w), x * v.panR * 1.41 * (1 - w), 0.3, 0.16);
    v.t++;
    if (env < 0.0003 && v.t > 500) { v.active = false; return; }
  }
}

// ---------------------------------------------------------------- 15 ensemble strings
// a brightness, b swell time
const STRD: StaticArray<f32> = [-0.0062, 0.0021, 0.0048, -0.0045, -0.0017, 0.0067];
function startStrings(v: Voice): void {
  for (let k = 0; k < 6; k++) { v.ph[k] = urand(); v.inc[k] = v.freq * (1 + STRD[k]) * isr; }
  for (let k = 6; k < 8; k++) { v.ph[k] = 0; v.inc[k] = 0; }
  v.e2 = urand(); // vibrato phase
  const dur: f32 = <f32>v.durS * isr;
  v.m1 = isr / clampf(f32.min(0.12 + v.b * 1.1, dur * 0.5), 0.05, 1.4);
  v.m2 = decay(0.3);
  v.e1 = 0; v.z2 = 1;
}
function renderStrings(v: Voice, from: i32, to: i32): void {
  const gain: f32 = v.vel * 0.072;
  const fc: f32 = 700 + v.a * 3600 + v.freq;
  for (let i = from; i < to; i++) {
    if (!v.tick()) return;
    if (v.t < v.durS) { v.e1 = f32.min(v.e1 + v.m1, 1); v.amp = v.e1 * v.e1 * (3 - 2 * v.e1); }
    else { v.amp *= v.m2; if (v.amp < 0.0015) { v.active = false; return; } }
    if ((v.t & 31) == 0) {
      v.z2 = 1 + sinc(<f32>v.t * isr * 5.1 + v.e2) * 0.0032;
      const f = fc * (0.55 + 0.45 * v.amp);
      v.fa.set(f, 0.6);
      v.fb.set(f * 1.05, 0.6);
    }
    sawBank(v, v.z2, sideL, sideR);
    const l = bankL, r = bankR;
    v.fa.run(l);
    v.fb.run(r);
    const g = v.amp * gain * v.kill;
    unchecked(enL[i] += v.fa.lp * g);
    unchecked(enR[i] += v.fb.lp * g);
    v.t++;
  }
}

// ---------------------------------------------------------------- 16 clap
// a tone, b room
function startClap(v: Voice): void {
  v.e3 = 1; v.m3 = decay(0.0055);
  v.z1 = 1; v.z2 = decay(0.07 + v.b * 0.13);
  v.durS = <i32>(sr * (0.3 + v.b * 0.35));
  v.fa.set(1050 + v.a * 650, 1.25);
  v.fb.set(1180 + v.a * 750, 1.25);
}
function renderClap(v: Voice, from: i32, to: i32): void {
  const burst = <i32>(0.0095 * sr);
  const tailAt = burst * 3;
  const fadeLen = <i32>(0.08 * sr);
  const gain: f32 = v.vel * 1.6;
  const rev: f32 = 0.32 + v.b * 0.3;
  for (let i = from; i < to; i++) {
    if (!v.tick()) return;
    let env: f32 = 0;
    if (v.t < tailAt) {
      if (v.t > 0 && v.t % burst == 0) v.e3 = 1;
      env = v.e3; v.e3 *= v.m3;
    } else {
      env = v.z1 * 0.65; v.z1 *= v.z2;
    }
    const left = v.durS - v.t;
    if (left < fadeLen) env *= <f32>left / <f32>fadeLen;
    if (v.t < 24) env *= <f32>v.t / 24.0;
    v.fa.run(noise());
    v.fb.run(noise());
    const g = env * gain * v.kill;
    mixOut(i, tanhf((v.fa.bp + v.fa.hp * 0.12) * g), tanhf((v.fb.bp + v.fb.hp * 0.12) * g), rev, 0.04);
    if (++v.t >= v.durS) { v.active = false; return; }
  }
}

// ---------------------------------------------------------------- 17 marimba / kalimba
// a wood..tine, b brightness, c pan
function startMarimba(v: Voice): void {
  v.ph[0] = 0; v.ph[1] = 0; v.ph[2] = 0;
  v.e1 = 1; v.m1 = decay(clampf(0.3 * Mathf.sqrt(440 / v.freq) + v.a * 0.25, 0.14, 0.85));
  v.e2 = 1; v.m2 = decay(0.035 + v.a * 0.05);
  v.e3 = 1; v.m3 = decay(0.008);
  v.durS = <i32>(sr * 2.5);
  v.fa.set(f32.min(v.freq * 4, 6000), 1.2);
  v.setPan(v.c);
}
function renderMarimba(v: Voice, from: i32, to: i32): void {
  const dt = v.freq * isr;
  const r2: f32 = v.a < 0.5 ? <f32>3.99 : <f32>5.93;
  const r3: f32 = v.a < 0.5 ? <f32>9.2 : <f32>13.3;
  const a2: f32 = v.freq * r2 < sr * 0.3 ? 0.14 + v.b * 0.22 : <f32>0;
  const a3: f32 = v.freq * r3 < sr * 0.25 ? v.b * 0.12 : <f32>0;
  const gain: f32 = v.vel * 0.3;
  const click = <i32>(0.006 * sr);
  for (let i = from; i < to; i++) {
    if (!v.tick()) return;
    v.ph[0] = frac(v.ph[0] + dt);
    v.ph[1] = frac(v.ph[1] + dt * r2);
    v.ph[2] = frac(v.ph[2] + dt * r3);
    let x = sinc(v.ph[0] + sinc(v.ph[0]) * 0.04 * v.e2) * v.e1 + sinc(v.ph[1]) * a2 * v.e2 + sinc(v.ph[2]) * a3 * v.e3;
    if (v.t < click) { v.fa.run(noise()); x += v.fa.bp * (1 - <f32>v.t / <f32>click) * v.b * 0.5; }
    if (v.t < 72) x *= <f32>v.t / 72.0;
    const env = v.e1;
    v.e1 *= v.m1; v.e2 = flush(v.e2 * v.m2); v.e3 = flush(v.e3 * v.m3);
    x *= gain * v.kill;
    mixOut(i, x * v.panL * 1.41, x * v.panR * 1.41, 0.28, 0.24);
    v.t++;
    if (env < 0.0025 || v.t >= v.durS) { v.active = false; return; }
  }
}

// ---------------------------------------------------------------- 18 tom
// a stick, b ring, c pan
function startTom(v: Voice): void {
  v.ph[0] = 0; v.ph[1] = 0;
  v.e1 = 1; v.m1 = decay(0.08 + v.b * 0.16);
  v.e2 = 1; v.m2 = decay(0.028);
  v.e3 = 1; v.m3 = decay(0.045);
  v.durS = <i32>(sr * (0.4 + v.b * 0.6));
  v.fa.set(v.freq * 9, 0.8);
  v.setPan(v.c);
}
function renderTom(v: Voice, from: i32, to: i32): void {
  const dt = v.freq * isr;
  const gain: f32 = v.vel * 0.38;
  const fadeLen = <i32>(0.05 * sr);
  for (let i = from; i < to; i++) {
    if (!v.tick()) return;
    const d = dt * (1 + 0.7 * v.e2);
    v.ph[0] = frac(v.ph[0] + d);
    v.ph[1] = frac(v.ph[1] + d * 1.59);
    let x = sinc(v.ph[0]) * v.e1 + sinc(v.ph[1]) * 0.3 * v.e3;
    if (v.t < 1200) { v.fa.run(noise()); x += v.fa.lp * v.e2 * v.e2 * (0.2 + v.a * 0.5); }
    if (v.t < 48) x *= <f32>v.t / 48.0;
    const left = v.durS - v.t;
    if (left < fadeLen) x *= <f32>left / <f32>fadeLen;
    v.e1 *= v.m1; v.e2 = flush(v.e2 * v.m2); v.e3 = flush(v.e3 * v.m3);
    x = tanhf(x * 1.3) * gain * v.kill;
    mixOut(i, x * v.panL * 1.41, x * v.panR * 1.41, 0.22, 0.05);
    if (++v.t >= v.durS) { v.active = false; return; }
  }
}

// ---------------------------------------------------------------- 19 shimmer (bell dust)
// a sparkle, b ring, c pan
function startShimmer(v: Voice): void {
  v.ph[0] = 0; v.ph[1] = urand(); v.ph[2] = urand(); v.ph[3] = 0;
  v.e1 = 1; v.m1 = decay(0.09 + v.b * 0.45);
  v.e2 = 1; v.m2 = decay(0.05 + v.b * 0.1);
  v.setPan(v.c);
}
function renderShimmer(v: Voice, from: i32, to: i32): void {
  const dt = v.freq * isr;
  const hi: f32 = v.freq * 3.01 < 7000 ? v.a * 0.25 : <f32>0;
  const oct: f32 = v.freq * 2 < 8000 ? 0.16 + v.a * 0.2 : <f32>0;
  const gain: f32 = v.vel * 0.11;
  const atk: f32 = 1 / (0.004 * sr);
  for (let i = from; i < to; i++) {
    if (!v.tick()) return;
    v.ph[0] = frac(v.ph[0] + dt);
    v.ph[1] = frac(v.ph[1] + dt * 2.003);
    v.ph[2] = frac(v.ph[2] + dt * 1.004);
    v.ph[3] = frac(v.ph[3] + dt * 3.01);
    const x = sinc(v.ph[1]) * oct * v.e2 + sinc(v.ph[3]) * hi * v.e2;
    const env = v.e1 * f32.min(<f32>v.t * atk, 1);
    v.e1 *= v.m1; v.e2 = flush(v.e2 * v.m2);
    const g = env * gain * v.kill;
    const l = (sinc(v.ph[0]) + x) * g * v.panL * 1.41;
    const r = (sinc(v.ph[2]) + x) * g * v.panR * 1.41;
    unchecked(dryL[i] += l * 0.55); unchecked(dryR[i] += r * 0.55);
    unchecked(revL[i] += l * 0.9); unchecked(revR[i] += r * 0.9);
    unchecked(dlyL[i] += l * 0.45); unchecked(dlyR[i] += r * 0.45);
    v.t++;
    if (v.e1 < 0.004) { v.active = false; return; }
  }
}

// ---------------------------------------------------------------- choir formants + ensemble chorus
const f1L = new SVF(), f2L = new SVF(), f3L = new SVF(), f1R = new SVF(), f2R = new SVF(), f3R = new SVF();
const CMAX: i32 = 1 << 13;
const choL = new StaticArray<f32>(CMAX);
const choR = new StaticArray<f32>(CMAX);
let cPos: i32 = 0;
let cl1: f32 = 0, cl2: f32 = 0.33;

function setFormants(): void {
  vowel += (vowelTarget - vowel) * 0.02;
  const x = vowel;
  f1L.set(360 + 390 * x, 5); f2L.set(760 + 420 * x, 6); f3L.set(2450 + 300 * x, 7);
  f1R.set(372 + 400 * x, 5); f2R.set(790 + 430 * x, 6); f3R.set(2550 + 320 * x, 7);
}
@inline function formants(x: f32, a: SVF, b: SVF, c: SVF): f32 {
  a.run(x); b.run(x); c.run(x);
  return a.bp * a.k * 2.4 + b.bp * b.k * 1.7 + c.bp * c.k * 0.8 + x * 0.12;
}
@inline function ctap(buf: StaticArray<f32>, delayS: f32): f32 {
  const i = <i32>delayS;
  const f = delayS - <f32>i;
  const a = unchecked(buf[(cPos - i) & (CMAX - 1)]);
  const b = unchecked(buf[(cPos - i - 1) & (CMAX - 1)]);
  return a + (b - a) * f;
}

// ---------------------------------------------------------------- event queue (binary heap)
const qFrame = new StaticArray<f64>(MAXQ);
const qSeq = new StaticArray<u32>(MAXQ);
const qSlot = new StaticArray<i32>(MAXQ);
const freeSlots = new StaticArray<i32>(MAXQ);
const ePar = new StaticArray<f32>(MAXQ * 7); // inst freq dur vel a b c
let qCount: i32 = 0;
let freeCount: i32 = MAXQ;
let seqCounter: u32 = 0;
for (let i = 0; i < MAXQ; i++) freeSlots[i] = i;

@inline function before(i: i32, j: i32): bool {
  const a = unchecked(qFrame[i]), b = unchecked(qFrame[j]);
  return a < b || (a == b && unchecked(qSeq[i]) < unchecked(qSeq[j]));
}
function swap(i: i32, j: i32): void {
  const f = qFrame[i]; qFrame[i] = qFrame[j]; qFrame[j] = f;
  const s = qSeq[i]; qSeq[i] = qSeq[j]; qSeq[j] = s;
  const k = qSlot[i]; qSlot[i] = qSlot[j]; qSlot[j] = k;
}
function popHead(): i32 {
  const slot = qSlot[0];
  qCount--;
  if (qCount > 0) {
    swap(0, qCount);
    let i = 0;
    while (true) {
      let c = 2 * i + 1;
      if (c >= qCount) break;
      if (c + 1 < qCount && before(c + 1, c)) c++;
      if (!before(c, i)) break;
      swap(i, c);
      i = c;
    }
  }
  freeSlots[freeCount++] = slot;
  return slot;
}

export function schedule(frame: f64, inst: i32, freq: f32, dur: f32, vel: f32, a: f32, b: f32, c: f32): void {
  if (qCount >= MAXQ || inst < 0 || inst >= NUM_INST || frame != frame) return;
  if (!(vel > 0)) return;
  const slot = freeSlots[--freeCount];
  const o = slot * 7;
  ePar[o] = <f32>inst;
  ePar[o + 1] = (freq == freq) ? clampf(freq, 0, 16000) : <f32>0;
  ePar[o + 2] = (dur == dur) ? clampf(dur, 0.002, 180) : <f32>0.1;
  ePar[o + 3] = f32.min(vel, 1);
  ePar[o + 4] = unit(a, 0.5);
  ePar[o + 5] = unit(b, 0.5);
  ePar[o + 6] = unit(c, 0.5);
  let i = qCount++;
  qFrame[i] = frame;
  qSeq[i] = ++seqCounter;
  qSlot[i] = slot;
  while (i > 0) {
    const p = (i - 1) >> 1;
    if (!before(i, p)) break;
    swap(i, p);
    i = p;
  }
}

export function clear(): void {
  qCount = 0;
  freeCount = MAXQ;
  for (let i = 0; i < MAXQ; i++) freeSlots[i] = i;
}

function fire(slot: i32): void {
  const o = slot * 7;
  const inst = <i32>ePar[o];
  let freq = ePar[o + 1];
  const durS = <i32>f32.max(ePar[o + 2] * sr, 1);
  const vel = ePar[o + 3];
  const a = ePar[o + 4], b = ePar[o + 5], c = ePar[o + 6];
  // pitched instruments need a sane frequency
  if (inst == 3 || inst == 4 || inst == 10) freq = clampf(freq > 0 ? freq : 55, 15, sr * 0.2);
  else if (inst == 18) freq = clampf(freq > 0 ? freq : 110, 40, 800);
  else if (inst >= 5 && inst != 8 && inst != 9 && inst != 16) freq = clampf(freq > 0 ? freq : 220, 20, sr * 0.22);
  if (inst == 3) { scheduleAcid(freq, durS, vel, a, b, c); return; }
  const v = allocVoice(inst);
  v.freq = freq; v.target = freq;
  v.durS = durS;
  v.vel = vel;
  v.a = a; v.b = b; v.c = c;
  switch (inst) {
    case 0: startKick(v); break;
    case 1: startSnare(v); break;
    case 2: startHat(v); break;
    case 4: startSub(v); break;
    case 5: startPad(v); break;
    case 6: startPluck(v); break;
    case 7: startBell(v); break;
    case 8: startRiser(v); break;
    case 9: startImpact(v); break;
    case 10: startDrone(v); break;
    case 12: startSuper(v); break;
    case 13: startChoir(v); break;
    case 14: startEpiano(v); break;
    case 15: startStrings(v); break;
    case 16: startClap(v); break;
    case 17: startMarimba(v); break;
    case 18: startTom(v); break;
    case 19: startShimmer(v); break;
    default: startPerc(v); break;
  }
}

function renderVoices(from: i32, to: i32): void {
  renderDuck(from, to);
  const droneStart = unchecked(poolStart[10]);
  for (let n = 0; n < totalVoices; n++) {
    const v = unchecked(voices[n]);
    if (!v.active) continue;
    switch (v.inst) {
      case 0: renderKick(v, from, to); break;
      case 1: renderSnare(v, from, to); break;
      case 2: renderHat(v, from, to); break;
      case 3: renderAcid(v, from, to); break;
      case 4: renderSub(v, from, to); break;
      case 5: renderPad(v, from, to); break;
      case 6: renderPluck(v, from, to); break;
      case 7: renderBell(v, from, to); break;
      case 8: renderRiser(v, from, to); break;
      case 9: renderImpact(v, from, to); break;
      case 10: renderDrone(v, from, to, n - droneStart); break;
      case 12: renderSuper(v, from, to); break;
      case 13: renderChoir(v, from, to); break;
      case 14: renderEpiano(v, from, to); break;
      case 15: renderStrings(v, from, to); break;
      case 16: renderClap(v, from, to); break;
      case 17: renderMarimba(v, from, to); break;
      case 18: renderTom(v, from, to); break;
      case 19: renderShimmer(v, from, to); break;
      default: renderPerc(v, from, to); break;
    }
  }
}

// ---------------------------------------------------------------- ping-pong delay
const DMAX: i32 = 1 << 19; // > 2.7 s at 192 kHz
const DMASK: i32 = DMAX - 1;
const delL = new StaticArray<f32>(DMAX);
const delR = new StaticArray<f32>(DMAX);
let dPos: i32 = 0;
let dTimeL: f32 = 1, dTimeR: f32 = 1;
let dTargetL: f32 = 1, dTargetR: f32 = 1;
let dLpL: f32 = 0, dLpR: f32 = 0, dHpL: f32 = 0, dHpR: f32 = 0;
let dGlide: f32 = 0, dLpK: f32 = 0, dHpK: f32 = 0;

@inline function dread(buf: StaticArray<f32>, delayS: f32): f32 {
  const i = <i32>delayS;
  const f = delayS - <f32>i;
  const a = unchecked(buf[(dPos - i) & DMASK]);
  const b = unchecked(buf[(dPos - i - 1) & DMASK]);
  return a + (b - a) * f;
}

// ---------------------------------------------------------------- reverb (8-line FDN)
const RMAX: i32 = 1 << 14;
const RMASK: i32 = RMAX - 1;
const fdn = new StaticArray<f32>(RMAX * 8);
const LENS: StaticArray<i32> = [1433, 1601, 1867, 2053, 2251, 2399, 2617, 2797];
const rLen = new StaticArray<f32>(8);
const rGain = new StaticArray<f32>(8);
const rLp = new StaticArray<f32>(8);
let rPos: i32 = 0;
let rDampK: f32 = 0;
let lfo1: f32 = 0, lfo2: f32 = 0.25;
let mod1: f32 = 0, mod2: f32 = 0;

// input diffusion: two all-passes per channel, plus pre-delay
const APN: i32 = 2048;
const apBuf = new StaticArray<f32>(APN * 4);
const APL: StaticArray<i32> = [229, 173, 263, 197];
const apLen = new StaticArray<i32>(4);
let apPos: i32 = 0;
const PREN: i32 = 1 << 13;
const preL = new StaticArray<f32>(PREN);
const preR = new StaticArray<f32>(PREN);
let preLen: i32 = 800;
let rhpL: f32 = 0, rhpR: f32 = 0, rhpK: f32 = 0;

@inline function allpass(n: i32, x: f32): f32 {
  const base = n * APN;
  const d = unchecked(apBuf[base + ((apPos - apLen[n]) & (APN - 1))]);
  const w = flush(x + d * 0.62);
  unchecked(apBuf[base + apPos] = w);
  return d - w * 0.62;
}
@inline function rread(n: i32, delayS: f32): f32 {
  const i = <i32>delayS;
  const f = delayS - <f32>i;
  const base = n * RMAX;
  const a = unchecked(fdn[base + ((rPos - i) & RMASK)]);
  const b = unchecked(fdn[base + ((rPos - i - 1) & RMASK)]);
  return a + (b - a) * f;
}

// ---------------------------------------------------------------- master
let master: f32 = 0.8, masterTarget: f32 = 0.8;
let masterK: f32 = 0;
const HEADROOM: f32 = 0.9;
let glueEnv: f32 = 0, glueAtk: f32 = 0, glueRel: f32 = 0;
let dcXL: f32 = 0, dcYL: f32 = 0, dcXR: f32 = 0, dcYR: f32 = 0;
let dcR: f32 = 0.999;
let limEnv: f32 = 0;
let limAtk: f32 = 0, limRel: f32 = 0;

@inline function softclip(x: f32): f32 {
  const T: f32 = 0.7;
  const K: f32 = 0.208; // ceiling = T + K = 0.908 (-0.84 dBFS)
  const a = f32.abs(x);
  if (a <= T) return x;
  const y = T + K * tanhf((a - T) / K);
  return x > 0 ? y : -y;
}

function effects(n: i32): void {
  // block-rate modulation
  lfo1 = frac(lfo1 + 0.47 * <f32>n * isr);
  lfo2 = frac(lfo2 + 0.31 * <f32>n * isr);
  const m1t: f32 = sinc(lfo1) * 7;
  const m2t: f32 = sinc(lfo2) * 9;
  const m1s: f32 = (m1t - mod1) / <f32>n;
  const m2s: f32 = (m2t - mod2) / <f32>n;

  setFormants();
  cl1 = frac(cl1 + 0.63 * <f32>n * isr);
  cl2 = frac(cl2 + 0.81 * <f32>n * isr);
  const cBase: f32 = 0.0115 * sr, cDepth: f32 = 0.0028 * sr;
  const c1: f32 = cBase + cDepth * sinc(cl1), c2: f32 = cBase + cDepth * sinc(cl2);
  const c3: f32 = cBase * 1.35 - cDepth * sinc(cl1 + 0.25), c4: f32 = cBase * 1.35 - cDepth * sinc(cl2 + 0.25);
  tremPh = frac(tremPh + 4.6 * <f32>n * isr);

  for (let i = 0; i < n; i++) {
    // ---- choir formants into the ensemble bus, then chorus
    let el = unchecked(enL[i]) + formants(unchecked(chL[i]), f1L, f2L, f3L);
    let er = unchecked(enR[i]) + formants(unchecked(chR[i]), f1R, f2R, f3R);
    unchecked(choL[cPos] = flush(el));
    unchecked(choR[cPos] = flush(er));
    const duck = unchecked(duckBuf[i]);
    el = (el * 0.72 + (ctap(choL, c1) + ctap(choR, c3) * 0.5) * 0.42) * duck;
    er = (er * 0.72 + (ctap(choR, c2) + ctap(choL, c4) * 0.5) * 0.42) * duck;
    cPos = (cPos + 1) & (CMAX - 1);

    // ---- delay
    dTimeL += (dTargetL - dTimeL) * dGlide;
    dTimeR += (dTargetR - dTimeR) * dGlide;
    const tapL = dread(delL, dTimeL);
    const tapR = dread(delR, dTimeR);
    dLpL = flush(dLpL + (tapL - dLpL) * dLpK);
    dLpR = flush(dLpR + (tapR - dLpR) * dLpK);
    dHpL = flush(dHpL + (dLpL - dHpL) * dHpK);
    dHpR = flush(dHpR + (dLpR - dHpR) * dHpK);
    const fl = dLpL - dHpL;
    const fr = dLpR - dHpR;
    // mono-weighted input into the left line so the echoes really ping-pong
    const inL = unchecked(dlyL[i]);
    const inR = unchecked(dlyR[i]);
    unchecked(delL[dPos] = flush(inL * 0.85 + inR * 0.15 + fr * 0.5));
    unchecked(delR[dPos] = flush(inR * 0.45 + fl * 0.5));
    dPos = (dPos + 1) & DMASK;
    const echoL = fl * 0.75;
    const echoR = fr * 0.75;

    // ---- reverb input: high-pass, pre-delay, diffusion
    let xl = unchecked(revL[i]) + echoL * 0.18 + el * 0.45;
    let xr = unchecked(revR[i]) + echoR * 0.18 + er * 0.45;
    rhpL = flush(rhpL + (xl - rhpL) * rhpK);
    rhpR = flush(rhpR + (xr - rhpR) * rhpK);
    xl -= rhpL; xr -= rhpR;
    const pw = rPos & (PREN - 1);
    unchecked(preL[pw] = xl);
    unchecked(preR[pw] = xr);
    xl = unchecked(preL[(pw - preLen) & (PREN - 1)]);
    xr = unchecked(preR[(pw - preLen) & (PREN - 1)]);
    xl = allpass(1, allpass(0, xl));
    xr = allpass(3, allpass(2, xr));
    apPos = (apPos + 1) & (APN - 1);

    // ---- FDN
    mod1 += m1s; mod2 += m2s;
    let s0 = rread(0, unchecked(rLen[0]) + mod1);
    let s1 = rread(1, unchecked(rLen[1]));
    let s2 = rread(2, unchecked(rLen[2]) + mod2);
    let s3 = rread(3, unchecked(rLen[3]));
    let s4 = rread(4, unchecked(rLen[4]) - mod1);
    let s5 = rread(5, unchecked(rLen[5]));
    let s6 = rread(6, unchecked(rLen[6]) - mod2);
    let s7 = rread(7, unchecked(rLen[7]));
    const wetL = s0 - s2 + s4 - s6 + (s1 - s5) * 0.5;
    const wetR = s1 - s3 + s5 - s7 + (s2 - s6) * 0.5;
    // damping and decay
    let d0 = flush(unchecked(rLp[0]) + (s0 - unchecked(rLp[0])) * rDampK); unchecked(rLp[0] = d0); d0 *= unchecked(rGain[0]);
    let d1 = flush(unchecked(rLp[1]) + (s1 - unchecked(rLp[1])) * rDampK); unchecked(rLp[1] = d1); d1 *= unchecked(rGain[1]);
    let d2 = flush(unchecked(rLp[2]) + (s2 - unchecked(rLp[2])) * rDampK); unchecked(rLp[2] = d2); d2 *= unchecked(rGain[2]);
    let d3 = flush(unchecked(rLp[3]) + (s3 - unchecked(rLp[3])) * rDampK); unchecked(rLp[3] = d3); d3 *= unchecked(rGain[3]);
    let d4 = flush(unchecked(rLp[4]) + (s4 - unchecked(rLp[4])) * rDampK); unchecked(rLp[4] = d4); d4 *= unchecked(rGain[4]);
    let d5 = flush(unchecked(rLp[5]) + (s5 - unchecked(rLp[5])) * rDampK); unchecked(rLp[5] = d5); d5 *= unchecked(rGain[5]);
    let d6 = flush(unchecked(rLp[6]) + (s6 - unchecked(rLp[6])) * rDampK); unchecked(rLp[6] = d6); d6 *= unchecked(rGain[6]);
    let d7 = flush(unchecked(rLp[7]) + (s7 - unchecked(rLp[7])) * rDampK); unchecked(rLp[7] = d7); d7 *= unchecked(rGain[7]);
    // Hadamard
    const a0 = d0 + d1, a1 = d0 - d1, a2 = d2 + d3, a3 = d2 - d3;
    const a4 = d4 + d5, a5 = d4 - d5, a6 = d6 + d7, a7 = d6 - d7;
    const b0 = a0 + a2, b1 = a1 + a3, b2 = a0 - a2, b3 = a1 - a3;
    const b4 = a4 + a6, b5 = a5 + a7, b6 = a4 - a6, b7 = a5 - a7;
    const H: f32 = 0.35355339;
    unchecked(fdn[0 * RMAX + rPos] = (b0 + b4) * H + xl * 0.5);
    unchecked(fdn[1 * RMAX + rPos] = (b1 + b5) * H + xr * 0.5);
    unchecked(fdn[2 * RMAX + rPos] = (b2 + b6) * H - xl * 0.5);
    unchecked(fdn[3 * RMAX + rPos] = (b3 + b7) * H - xr * 0.5);
    unchecked(fdn[4 * RMAX + rPos] = (b0 - b4) * H + xl * 0.5);
    unchecked(fdn[5 * RMAX + rPos] = (b1 - b5) * H + xr * 0.5);
    unchecked(fdn[6 * RMAX + rPos] = (b2 - b6) * H - xl * 0.5);
    unchecked(fdn[7 * RMAX + rPos] = (b3 - b7) * H - xr * 0.5);
    rPos = (rPos + 1) & RMASK;

    // ---- master
    const pump: f32 = 0.65 + 0.35 * unchecked(duckBuf[i]);
    let l = unchecked(dryL[i]) + el + echoL + wetL * 0.36 * pump;
    let r = unchecked(dryR[i]) + er + echoR + wetR * 0.36 * pump;
    // DC block
    let y = l - dcXL + dcR * dcYL; dcXL = l; dcYL = flush(y); l = y;
    y = r - dcXR + dcR * dcYR; dcXR = r; dcYR = flush(y); r = y;
    master += (masterTarget - master) * masterK;
    l *= master * HEADROOM; r *= master * HEADROOM;
    // glue: slow 2:1 above -14 dB, then a touch of saturation
    const sq: f32 = (l * l + r * r) * 0.5;
    glueEnv = flush(glueEnv + (sq - glueEnv) * (sq > glueEnv ? glueAtk : glueRel));
    const gg: f32 = glueEnv > 0.04 ? Mathf.sqrt(Mathf.sqrt(0.04 / glueEnv)) * 1.12 : <f32>1.12;
    l *= gg; r *= gg;
    l += (tanhf(l) - l) * 0.45; r += (tanhf(r) - r) * 0.45;
    // limiter + soft knee
    const pk = f32.max(f32.abs(l), f32.abs(r));
    limEnv = flush(limEnv + (pk - limEnv) * (pk > limEnv ? limAtk : limRel));
    if (limEnv > 0.78) {
      const g: f32 = (0.78 + (limEnv - 0.78) * 0.2) / limEnv;
      l *= g; r *= g;
    }
    l = softclip(l); r = softclip(r);
    if (l != l || r != r) { resetFx(); l = 0; r = 0; }
    store<f32>(outL + (<usize>i << 2), l);
    store<f32>(outR + (<usize>i << 2), r);
  }
  mod1 = m1t; mod2 = m2t;
}

function resetFx(): void {
  delL.fill(0); delR.fill(0); fdn.fill(0); apBuf.fill(0); preL.fill(0); preR.fill(0); rLp.fill(0);
  dLpL = 0; dLpR = 0; dHpL = 0; dHpR = 0; rhpL = 0; rhpR = 0;
  dcXL = 0; dcYL = 0; dcXR = 0; dcYR = 0; limEnv = 0; glueEnv = 0;
  choL.fill(0); choR.fill(0); chL.fill(0); chR.fill(0); enL.fill(0); enR.fill(0);
  f1L.reset(); f2L.reset(); f3L.reset(); f1R.reset(); f2R.reset(); f3R.reset();
}

// ---------------------------------------------------------------- public API
function updateDelayTimes(): void {
  const beat: f32 = 60.0 / bpm * sr;
  dTargetL = f32.min(beat * 0.75, <f32>(DMAX - 4));
  dTargetR = f32.min(beat, <f32>(DMAX - 4));
}

export function setTempo(t: f32): void {
  if (!(t > 0)) return;
  bpm = clampf(t, 40, 300);
  updateDelayTimes();
}

export function setMaster(g: f32): void {
  if (g == g) masterTarget = clampf(g, 0, 2);
}

export function init(sampleRate: f32): void {
  sr = sampleRate > 8000 ? f32.min(sampleRate, 192000) : <f32>48000;
  isr = 1 / sr;
  clear();
  for (let i = 0; i < totalVoices; i++) voices[i].active = false;
  resetFx();
  updateDelayTimes();
  dTimeL = dTargetL; dTimeR = dTargetR;
  dGlide = 1 - decay(0.25);
  dLpK = 1 - Mathf.exp(-TAU * 3800 * isr);
  dHpK = 1 - Mathf.exp(-TAU * 280 * isr);

  const scale: f32 = sr / 48000.0;
  const t60: f32 = 4.0;
  for (let i = 0; i < 8; i++) {
    const len = f32.min(<f32>LENS[i] * scale, <f32>(RMAX - 16));
    rLen[i] = len;
    rGain[i] = Mathf.pow(10, -3 * len * isr / t60);
  }
  for (let i = 0; i < 4; i++) apLen[i] = min(<i32>(<f32>APL[i] * scale), APN - 1);
  preLen = min(<i32>(0.018 * sr), PREN - 1);
  rDampK = 1 - Mathf.exp(-TAU * 5200 * isr);
  rhpK = 1 - Mathf.exp(-TAU * 190 * isr);

  master = masterTarget;
  masterK = 1 - decay(0.02);
  dcR = 1 - TAU * 14 * isr;
  limAtk = 1 - decay(0.0008);
  limRel = 1 - decay(0.13);
  glueAtk = 1 - decay(0.012);
  glueRel = 1 - decay(0.2);
  duckT = 1 << 30; duckEnv = 0; duckDepth = 0;
}

export function render(frame: f64, n: i32): void {
  if (n <= 0) return;
  if (n > BLOCK) n = BLOCK;
  dryL.fill(0); dryR.fill(0);
  revL.fill(0); revR.fill(0);
  dlyL.fill(0); dlyR.fill(0);
  chL.fill(0); chR.fill(0);
  enL.fill(0); enR.fill(0);
  let pos = 0;
  while (pos < n) {
    while (qCount > 0 && unchecked(qFrame[0]) < frame + <f64>pos + 1.0) fire(popHead());
    let next = n;
    if (qCount > 0) {
      const d = unchecked(qFrame[0]) - frame;
      if (d < <f64>n) next = max(<i32>d, pos + 1);
    }
    renderVoices(pos, next);
    pos = next;
  }
  effects(n);
}

export function leftPtr(): usize { return outL; }
export function rightPtr(): usize { return outR; }

init(48000);
