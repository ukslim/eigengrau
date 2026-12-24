/** Keeps shots alive: compiles and warms the future off-stage, cuts on the beat, and renders what is showing. */
import type { G, Target, TexVal, Uniforms } from './core/gl';
import { LEAN } from './core/camera';
import { PaletteTex } from './core/palette';
import { Rng } from './core/rng';
import type { Ctx, FieldInst, Frame, SceneInst } from './core/types';
import { FIELD_COST, makeField } from './fields/fields';
import { sceneById } from './scenes';
import { FORCE, type Movement, type Phase, type Score, type ShotSpec } from './score';

/** Transitions that turn, stretch or drag the pictures about: done to each eye's view, that would wreck the depth. */
const TWIST = new Set([4, 5, 6, 7, 9]);

export class Shot {
  readonly field: FieldInst; readonly layers: { inst: SceneInst; scale: number; base: Uniforms; cost: number; relief: boolean }[] = []; readonly pal: PaletteTex; /** what feedback feeds back, for each eye */ private hist: [Target, Target][] = [];
  private primed = false; t = 0; flow = 0; readonly cost: number; private phase0: number; private last: Phase | null = null; pulse = 0; private g: G;
  constructor(ctx: Ctx, readonly spec: ShotSpec, readonly m: Movement | null) {
    this.g = ctx.g; const r = new Rng(spec.seed); this.phase0 = new Rng(spec.seed + 'phase').range(0, 300); // every shot enters its oscillators somewhere new
    this.pal = new PaletteTex(ctx.g, spec.palette); this.field = makeField(spec.field, ctx, r.fork());
    for (const [i, id] of [spec.a, spec.b].entries()) {
      if (!id) continue; const def = sceneById(id)!; const u = (): number[] => [r.next(), r.next(), r.next(), r.next()];
      const base: Uniforms = { uA: u(), uB: u(), uSeed: r.next(), uFieldAmt: spec.fieldAmt, uPal: this.pal.tex, uKeys: this.pal.keys, uNoise: ctx.g.noise3, uBlue: ctx.g.blue };
      this.layers.push({ inst: def.make(ctx, r.fork(), { ...base, ...(i === 0 && spec.variant ? ({ variant: spec.variant } as unknown as Uniforms) : {}) }), scale: def.scale, base, cost: def.cost, relief: !!def.relief });
    }
    this.cost = this.layers.reduce((s, l) => s + l.cost, 0) + FIELD_COST[spec.field];
    ctx.g.program('layer'); ctx.g.program('feedback'); ctx.g.program('transition'); ctx.g.program('style'); if (ctx.g.defines.STEREO) ctx.g.program('relief');
  }
  /** One slice of off-stage preparation. True once it can go live. */
  prepare(f: Frame): boolean {
    if (this.primed) return true; const u = this.live(f);
    if (!this.field.ready()) this.field.step(f, { ...u, ...this.layers[0].base }); let ok = this.field.ready();
    for (const l of this.layers) if (!l.inst.ready()) { l.inst.update?.(f, { ...u, ...l.base, uField: this.field.tex }); ok = false; }
    if (ok) { const t = this.g.acquire(64, 36); for (const l of this.layers) l.inst.render(t, f, { ...u, ...l.base, uField: this.field.tex }); this.g.release(t);
      if (this.g.defines.STEREO) { const d = this.g.acquire(64, 36, 2); for (const l of this.layers) l.inst.render(d, f, { ...u, ...l.base, uField: this.field.tex }); this.g.release(d); } this.primed = true; } // forces driver pipeline creation off-stage
    return this.primed;
  }
  private live(f: Frame): Uniforms { return { uTime: f.t + this.phase0, uFlow: f.flow, uBeat: f.beat, uProg: f.prog, uKick: f.kick, uSnare: f.snare, uHat: f.hat, uBass: f.bass, uMid: f.mid, uHigh: f.high, uEnergy: f.energy, uSpec: f.spec, uPtr: LEAN, uEye: 0 }; }

  /** Stereo: why this phase is drawn once and shared between the eyes, if it is. A fold would turn each eye's view a different way, and paint laid on twice would not match. */
  shared(ph: Phase): string { const warp = FORCE.warp ?? ph.warp, style = FORCE.style ?? ph.style; return [warp && warp !== 4 ? 'folded' : '', style && style !== 8 ? 'painted' : ''].filter(Boolean).join(', '); }
  /** Moves the shot on by one frame, then draws it for each eye (0 = not stereo). `whole` asks for one picture with its depth instead, for a transition to work on. */
  render(global: Frame, start: number, w: number, h: number, rs: number, eyes: readonly number[] = [0], whole = false): Target[] {
    const { g } = this, s = this.spec; this.t += global.dt; this.flow += global.dt * (0.72 + 0.55 * global.energy + 1.5 * global.kick * global.energy);
    const f: Frame = { ...global, t: this.t, flow: this.flow, prog: (global.beat - start + s.transBeats / 2) / (s.beats + s.transBeats) };
    const u = this.live(f), rel = global.beat - start; let ph = s.phases[0]; for (const p of s.phases) if (p.at <= rel) ph = p; if (this.last && ph !== this.last) this.pulse = 1; this.last = ph; this.pulse *= Math.exp(-global.dt * 5);
    this.field.step(f, { ...u, ...this.layers[0].base });
    const share = eyes.length > 1 && (whole || !!this.shared(ph)), seen = share ? [0] : eyes; // shared: one picture with its depth, all the way through, and the eyes part at the very end
    const drawn = this.layers.map((l, i) => {
      const k = l.cost >= 1.2 ? rs : Math.min(1, rs * 1.35), q = (x: number) => FORCE.ss ? Math.round((x * FORCE.ss) / 8) * 8 : Math.max(16, Math.round((x * l.scale * k) / 8) * 8), b = { ...u, ...l.base, uField: this.field.tex };
      const draw = (uEye: number, count: number) => { const t = g.acquire(q(w), q(h), count); l.inst.render(t, f, { ...b, uEye }); return t; };
      l.inst.update?.(f, b); if (share) return [draw(0, 2)]; if (eyes.length < 2 || !l.relief) return seen.map((e) => draw(e, 1));
      const t = draw(0, 2), pair = part(g, t, seen, i ? this.behind : [1, 0]); g.release(t); return pair; });
    const outs = seen.map((_, i) => this.finish(global, ph, u, drawn.map((d) => d[i]), w, h, i, share, seen[i])); drawn.flat().forEach((t) => g.release(t));
    if (seen.length < 2) this.hist.splice(1).forEach((p) => p.forEach((t) => t.dispose()));
    const style = FORCE.style ?? ph.style; if (style !== this.styled) { this.styled = style; this.since = this.t < 0.1 ? 1 : 0; } this.since = Math.min(1, this.since + global.dt * 1.6);
    const done = style ? outs.map((out) => { const t = g.acquire(w, h, out.texs.length); g.pass(g.program('style'), t, { ...u, ...this.layers[0].base, uField: this.field.tex, uRes: [w, h], uX: out.tex, uS: share ? out.at(1) : g.black, uStyle: style, uReveal: this.since }); g.release(out); return t; }) : outs;
    if (!share || whole) return done; const pair = part(g, done[0], eyes, [1, 0]); g.release(done[0]); return pair;
  }
  /** Stereo: a surface behind another scene (the depth key) is pressed back towards the horizon. */
  private get behind(): [number, number] { return this.spec.mix === 1 && this.layers[1]?.relief ? [0.3, 0.75] : [1, 0]; }
  /** Combines the layers, bends them and feeds the last frame back in, for one eye, or for both if they are to share it. */
  private finish(global: Frame, ph: Phase, u: Uniforms, ts: Target[], w: number, h: number, i: number, share: boolean, eye: number): Target {
    const { g } = this, s = this.spec, n = share ? 2 : 1, X = ts[0], Y = ts[1] ?? X, deep = share ? { uXs: X.at(1), uYs: Y.at(1), uYk: this.behind } : { uXs: g.black, uYs: g.black };
    const c = { ...u, ...this.layers[0].base, uField: this.field.tex, uRes: [w, h] }; const out = g.acquire(w, h, n); const big = (FORCE.ss ?? 1) > 1 ? g.acquire(Math.round((w * FORCE.ss!) / 8) * 8, Math.round((h * FORCE.ss!) / 8) * 8, n) : null;
    g.pass(g.program('layer'), big ?? out, { ...c, ...deep, uX: X.tex, uY: Y.tex, uMix: ts[1] ? s.mix : 0, uMixAmt: s.mixAmt, uWarp: FORCE.warp ?? ph.warp, uWarpAmt: ph.warpAmt, uW: ph.warpP, uExpo: 1 });
    if (big) { big.shrink(out); g.release(big); }
    if (s.phases.some((p) => p.fb > 0)) {
      if (this.hist[i]?.[0].w !== w || this.hist[i][0].h !== h) { this.hist[i]?.forEach((t) => t.dispose()); const o = { count: g.defines.STEREO ? 2 : 1 }; this.hist[i] = [g.target(w, h, o), g.target(w, h, o)]; if (i) this.hist[0][0].shrink(this.hist[i][0]); } // an eye that opens late remembers what the other saw
      const [r, wr] = this.hist[i], dtk = Math.min(2, global.dt * 60); g.pass(g.program('feedback'), wr, { ...c, uX: out.tex, uPrev: r.tex, ...(share ? { uXs: out.at(1), uPs: r.at(1) } : { uXs: g.black, uPs: g.black }), uF: [ph.fbP[0] * dtk, ph.fbP[1] * dtk, ph.fbP[2] * dtk, ph.fbP[3]], uFb: ph.fb ** dtk, uFc: [0.12 * Math.sin(this.t * 0.31) + eye, 0.09 * Math.cos(this.t * 0.27)] }); // each eye's echoes grow from its own horizon, and so really do come nearer
      this.hist[i] = [wr, r]; wr.shrink(out);
    }
    return out;
  }
  private styled = 0; private since = 1;
  uniforms(f: Frame): Uniforms { return { ...this.live({ ...f, t: this.t, flow: this.flow }), ...this.layers[0].base, uField: this.field.tex }; }
  describe() { return this.spec; }
  dispose() { this.field.dispose(); this.layers.forEach((l) => l.inst.dispose?.()); this.pal.dispose(); this.hist.flat().forEach((t) => t.dispose()); }
}

export interface Slot { spec: ShotSpec; m: Movement; start: number; shot: Shot | null }

type OnStage = Pick<Slot, 'spec' | 'start' | 'shot'>;
/** What the renderer needs to know about the running order. */
export interface Stageable { readonly cur: OnStage | null; readonly next: OnStage | null; mix(f: Frame): number }

export class Director implements Stageable {
  cur: Slot | null = null; next: Slot | null = null; private later: Slot | null = null; private cm = 0; private ci = 0; onMovement?: (m: Movement) => void; private shown = -1;
  constructor(private ctx: Ctx, private score: Score, private solo?: ShotSpec) {}
  private pull(): Slot {
    if (this.solo) return { spec: this.solo, m: this.score.movements[0], start: this.cur ? 1e12 : 0, shot: null };
    let m = this.score.movements.find((x) => x.index === this.cm)!; if (!m) { const l = this.score.movements[this.score.movements.length - 1]; this.score.at(l.start + l.beats + 1); m = this.score.movements.find((x) => x.index === this.cm)!; }
    const spec = m.shots[this.ci++], slot = { spec, m, start: m.start + spec.at, shot: null }; if (this.ci >= m.shots.length) { this.ci = 0; this.cm++; const l = this.score.movements[this.score.movements.length - 1]; if (l.index < this.cm) this.score.at(l.start + l.beats + 1); } return slot;
  }
  /** True when something is on stage. */
  update(f: Frame): boolean {
    if (!this.cur) do this.cur = this.pull(); while (!this.solo && this.cur.start + this.cur.spec.beats <= f.beat); if (!this.solo) { this.next ??= this.pull(); this.later ??= this.pull(); }
    // one unit of preparation per frame, nearest first
    for (const s of [this.cur, this.next, this.later]) { if (!s) continue; if (s === this.later && this.next!.start - f.beat > 24 && !this.next!.shot) break; if (s !== this.cur && s.start - f.beat > (s === this.next ? 40 : 26)) break; if (!s.shot) { s.shot = new Shot(this.ctx, s.spec, s.m); break; } if (!s.shot.prepare(f)) break; }
    if (!this.cur.shot?.prepare(f)) return false;
    if (this.next) {
      const half = this.next.spec.transBeats / 2; if (f.beat >= this.next.start - half && !this.next.shot?.prepare(f)) this.next.start = Math.ceil(f.beat) + half + 1; // not ready: hold the shot
      if (f.beat >= this.next.start + half) { this.cur.shot!.dispose(); this.cur = this.next; FORCE.style = FORCE.warp = undefined; this.next = this.later; this.later = null; this.score.prune(f.beat); }
    }
    const lead = this.mix(f) > 0.4 ? this.next! : this.cur; if (lead.m.index !== this.shown && !this.solo) { this.shown = lead.m.index; this.onMovement?.(lead.m); }
    return true;
  }
  mix(f: Frame) { const n = this.next; if (!n?.shot || !n.shot.prepare(f)) return 0; const T = n.spec.transBeats; return Math.max(0, Math.min(1, (f.beat - n.start + T / 2) / T)); }
  /** Jump ahead, dragging the rest of the score with us so music and picture stay in step. */
  skip(beat: number) {
    const n = this.next; if (!n) return; const want = beat + n.spec.transBeats / 2 + 0.25; if (n.start <= want) return; const delta = Math.floor((n.start - want) / 4) * 4;
    if (delta > 0) { this.score.shift(this.cur!.m, delta); if (this.later) this.later.start -= delta; } n.start = want;
  }
}

/** Stereo: one picture with depth becomes what each eye would see of it. */
function part(g: G, t: Target, eyes: readonly number[], uBias: [number, number]): Target[] { return eyes.map((uEye) => { const o = g.acquire(t.w, t.h); g.pass(g.program('relief'), o, { uX: t.tex, uS: t.at(1), uRes: [t.w, t.h], uEye, uBias }); return o; }); }

/** Render current (and incoming) shot into HDR targets, one for each eye. */
export function stage(g: G, d: Stageable, f: Frame, w: number, h: number, rs: number, eyes: readonly number[] = [0]): { outs: Target[]; lead: Shot; m: number; pulse: number } {
  const A = d.cur!, m = d.mix(f), a = A.shot!; if (m <= 0) return { outs: a.render(f, A.start, w, h, rs, eyes), lead: a, m, pulse: a.pulse };
  const B = d.next!, b = B.shot!, whole = eyes.length > 1 && TWIST.has(B.spec.trans), ta = a.render(f, A.start, w, h, rs, eyes, whole), tb = b.render(f, B.start, w, h, rs, eyes, whole); const lead = m > 0.5 ? b : a;
  let outs = ta.map((_, i) => { const out = g.acquire(w, h, whole ? 2 : 1); g.pass(g.program('transition'), out, { ...a.uniforms(f), ...(whole ? { uXs: ta[i].at(1), uYs: tb[i].at(1) } : { uXs: g.black, uYs: g.black }), uEye: whole ? 0 : eyes[i], uPal: b.pal.tex, uKeys: b.pal.keys, uRes: [w, h], uX: ta[i].tex, uY: tb[i].tex, uM: m, uTs: new Rng(B.spec.seed + 't').next(), uType: B.spec.trans }); return out; });
  if (whole) { const [t] = outs; outs = part(g, t, eyes, [1, 0]); g.release(t); } [...ta, ...tb].forEach((t) => g.release(t)); return { outs, lead, m, pulse: Math.max(a.pulse, b.pulse) };
}
export type { TexVal };
