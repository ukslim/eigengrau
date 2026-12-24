/**
 * Master clock. Bars are composed a few seconds ahead whether or not sound is on; the same notes drive the
 * synth and the visual envelopes, so picture and music cannot drift apart.
 */
import type { Score } from '../score';
import { composeBar, I, touchNote, type Note } from './composer';
import workletSrc from './worklet.js?raw';
import wasmUrl from './synth.wasm?url';

const AHEAD = 3.2;
interface Bar { beat: number; time: number; bpm: number }
/** Stands in for the sound card when filming. */
export interface Tape { note(t: number, n: Note, spb: number): void; tempo(bpm: number): void; advance(t: number): void; hear(out: Uint8Array): void }
interface Hit { t: number; v: number }

export class Transport {
  private bars: Bar[] = []; private T = 0; private last = performance.now(); private hits: Record<'kick' | 'snare' | 'hat', Hit[]> = { kick: [], snare: [], hat: [] };
  private pending: { t: number; n: Note; spb: number }[] = [];
  private ac: AudioContext | null = null; private node: AudioWorkletNode | null = null; private base = 0; private an: AnalyserNode | null = null; private fft = new Uint8Array(1024); private tempo = 0;
  readonly spectrum = new Float32Array(256); muted = false; readonly bands = { bass: 0, mid: 0, high: 0 };
  constructor(private score: Score, readonly manual: boolean, startBeat = 0) {
    while (startBeat > 0 && this.beatAt2() < startBeat) { this.T += 0.5; this.pump(); } this.pump(); if (!manual) setInterval(() => this.pump(), 400); }

  get time() { return this.T; }
  get beat() { return this.beatAt(this.T); }
  get playing() { return !!this.node && this.ac?.state === 'running'; }
  beatAt(t: number) { let b = this.bars[0]; for (const x of this.bars) if (x.time <= t) b = x; return b.beat + ((t - b.time) * b.bpm) / 60; }
  private beatAt2() { return this.bars.length ? this.beatAt(this.T) : 0; }
  bpmNow() { let b = this.bars[0]; for (const x of this.bars) if (x.time <= this.T) b = x; return b.bpm; }

  private tape: Tape | null = null;
  record(tape: Tape) { this.tape = tape; const p = this.pending; this.pending = []; this.send(p); }
  /** Start sound; must be called from a user gesture. */
  async start() {
    if (this.ac) { await this.ac.resume(); return; }
    const ac = (this.ac = new AudioContext({ latencyHint: 'playback' })); await ac.resume();
    const url = URL.createObjectURL(new Blob([workletSrc], { type: 'text/javascript' }));
    const [wasm] = await Promise.all([fetch(wasmUrl).then((r) => r.arrayBuffer()), ac.audioWorklet.addModule(url)]); URL.revokeObjectURL(url);
    const node = new AudioWorkletNode(ac, 'demo-synth', { numberOfInputs: 0, outputChannelCount: [2], processorOptions: { wasm } });
    this.an = ac.createAnalyser(); this.an.fftSize = 2048; this.an.smoothingTimeConstant = 0.72; node.connect(this.an); this.an.connect(ac.destination);
    this.base = ac.currentTime - this.latency() - this.T; this.node = node; this.tempo = 0; this.setMute(this.muted);
    const p = this.pending; this.pending = []; this.send(p.filter((e) => e.t > this.T + 0.02)); node.port.postMessage({ type: 'tempo', bpm: this.bpmNow() });
  }
  /** A note from the viewer: always in key, so there are no wrong places to touch. */
  touch(x: number, y: number) { if (!this.playing || this.muted) return; const { m, s, rel } = this.score.at(this.beat); this.send(touchNote(m, s, rel, x, y).map((n) => ({ t: this.T + this.latency() + 0.03 + n.beat * (60 / m.bpm), n, spb: 60 / m.bpm }))); }
  setMute(m: boolean) { this.muted = m; this.node?.port.postMessage({ type: 'master', gain: m ? 0 : 0.8 }); }
  private latency() { const a = this.ac!; return Math.min(0.3, (a.outputLatency || 0) + (a.baseLatency || 0)); }

  private send(ev: { t: number; n: Note; spb: number }[]) {
    if (this.tape) { for (const { t, n, spb } of ev) this.tape.note(t, n, spb); return; }
    if (!this.node || !ev.length) return; const d = new Float64Array(ev.length * 8);
    ev.forEach(({ t, n, spb }, i) => d.set([t + this.base, n.inst, n.freq, n.dur * spb, n.vel, n.a, n.b, n.c], i * 8)); this.node.port.postMessage({ type: 'events', data: d }, [d.buffer]);
  }

  /** Compose until AHEAD seconds beyond now. */
  private pump() {
    for (;;) {
      const l = this.bars[this.bars.length - 1], t = l ? l.time + (4 * 60) / l.bpm : 0, beat = l ? l.beat + 4 : 0; if (t > this.wall() + AHEAD) break;
      const { m, s, rel } = this.score.at(beat), spb = 60 / m.bpm; this.bars.push({ beat, time: t, bpm: m.bpm });
      const ev = composeBar(m, s, Math.round(rel / 4) * 4, beat).map((n) => ({ t: t + (n.beat - beat) * spb, n, spb }));
      for (const e of ev) { const k = e.n.inst === I.KICK ? 'kick' : e.n.inst === I.SNARE || e.n.inst === I.CLAP ? 'snare' : e.n.inst === I.HAT ? 'hat' : null; if (k) this.hits[k].push({ t: e.t, v: e.n.vel }); }
      if (this.node || this.tape) this.send(ev); else this.pending.push(...ev);
      while (this.bars.length > 8) this.bars.shift();
    }
    const cut = this.T - 1; this.pending = this.pending.filter((e) => e.t > cut); for (const h of Object.values(this.hits)) while (h.length > 2 && h[1].t < cut) h.shift();
  }
  private wall() { return this.node && this.ac ? this.ac.currentTime - this.base : this.T + (this.manual ? 0 : (performance.now() - this.last) / 1000); }

  /** Advance and return dt. In manual mode dt is supplied. */
  tick(manualDt?: number): number {
    const now = performance.now(), prev = this.T; let dt = manualDt ?? Math.min(0.25, (now - this.last) / 1000); if (manualDt === undefined && (now - this.last) / 1000 > 0.25 && !this.playing) dt = 0.016; this.last = now; this.T += dt;
    if (this.playing) { const want = this.ac!.currentTime - this.latency() - this.base, e = want - this.T; this.T += Math.abs(e) > 0.12 ? e : e * 0.04; if (this.T < prev) this.T = prev; }
    this.pump(); const bpm = this.bpmNow(); if (this.node && bpm !== this.tempo) { this.tempo = bpm; this.node.port.postMessage({ type: 'tempo', bpm }); }
    if (this.tape) { if (bpm !== this.tempo) this.tape.tempo((this.tempo = bpm)); this.tape.advance(this.T); }
    this.analyse(); return Math.max(0, this.T - prev);
  }
  private env(k: 'kick' | 'snare' | 'hat', decay: number) { let h: Hit | null = null; for (const x of this.hits[k]) { if (x.t > this.T) break; h = x; } return h ? h.v * Math.exp(-(this.T - h.t) * decay) : 0; }
  get kick() { return this.env('kick', 6.5); } get snare() { return this.env('snare', 9); } get hat() { return this.env('hat', 16); }

  private analyse() {
    const s = this.spectrum;
    if (this.tape || (this.playing && this.an && !this.muted)) { if (this.tape) this.tape.hear(this.fft); else this.an!.getByteFrequencyData(this.fft); for (let i = 0; i < 256; i++) { const f = 2 * 380 ** (i / 255); const k = Math.min(1022, Math.floor(f)); const v = (this.fft[k] + (this.fft[k + 1] - this.fft[k]) * (f - k)) / 255; s[i] += (Math.max(0, v - 0.18) * 1.25 * (0.75 + 0.5 * (i / 255)) - s[i]) * 0.45; } }
    else { // silent mode: a plausible ghost of the music
      const k = this.kick, n = this.snare, h = this.hat, t = this.T; for (let i = 0; i < 256; i++) { const x = i / 255; const w = 0.32 * (0.5 + 0.5 * Math.sin(i * 0.33 + t * 2.1)) * (0.5 + 0.5 * Math.sin(i * 0.071 - t * 1.3)) + 0.1; s[i] += (k * Math.exp(-x * 9) * 0.9 + n * 0.35 * Math.exp(-((x - 0.55) ** 2) * 14) + h * 0.35 * Math.exp(-((x - 0.88) ** 2) * 60) + w * (1 - 0.6 * x) - s[i]) * 0.35; } }
    const avg = (a: number, b: number) => { let q = 0; for (let i = a; i < b; i++) q += s[i]; return q / (b - a); }; const e = (o: number, n: number) => o + (n - o) * 0.3; this.bands.bass = e(this.bands.bass, avg(0, 50)); this.bands.mid = e(this.bands.mid, avg(70, 160)); this.bands.high = e(this.bands.high, avg(170, 250));
  }
}
