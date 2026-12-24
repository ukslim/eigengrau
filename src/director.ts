/** Keeps shots alive: compiles and warms the future off-stage, cuts on the beat, and renders what is showing. */
import type { G, Target, TexVal, Uniforms } from './core/gl';
import { LEAN } from './core/camera';
import { PaletteTex } from './core/palette';
import { Rng } from './core/rng';
import type { Ctx, FieldInst, Frame, SceneInst } from './core/types';
import { FIELD_COST, makeField } from './fields/fields';
import { sceneById } from './scenes';
import { FORCE, type Movement, type Phase, type Score, type ShotSpec } from './score';

export class Shot {
  readonly field: FieldInst; readonly layers: { inst: SceneInst; scale: number; base: Uniforms; cost: number }[] = []; readonly pal: PaletteTex; private hist: [Target, Target] | null = null;
  private primed = false; t = 0; flow = 0; readonly cost: number; private phase0: number; private last: Phase | null = null; pulse = 0; private g: G;
  constructor(ctx: Ctx, readonly spec: ShotSpec, readonly m: Movement | null) {
    this.g = ctx.g; const r = new Rng(spec.seed); this.phase0 = new Rng(spec.seed + 'phase').range(0, 300); // every shot enters its oscillators somewhere new
    this.pal = new PaletteTex(ctx.g, spec.palette); this.field = makeField(spec.field, ctx, r.fork());
    for (const [i, id] of [spec.a, spec.b].entries()) {
      if (!id) continue; const def = sceneById(id)!; const u = (): number[] => [r.next(), r.next(), r.next(), r.next()];
      const base: Uniforms = { uA: u(), uB: u(), uSeed: r.next(), uFieldAmt: spec.fieldAmt, uPal: this.pal.tex, uKeys: this.pal.keys, uNoise: ctx.g.noise3, uBlue: ctx.g.blue };
      this.layers.push({ inst: def.make(ctx, r.fork(), { ...base, ...(i === 0 && spec.variant ? ({ variant: spec.variant } as unknown as Uniforms) : {}) }), scale: def.scale, base, cost: def.cost });
    }
    this.cost = this.layers.reduce((s, l) => s + l.cost, 0) + FIELD_COST[spec.field];
    ctx.g.program('layer'); ctx.g.program('feedback'); ctx.g.program('transition'); ctx.g.program('style');
  }
  /** One slice of off-stage preparation. True once it can go live. */
  prepare(f: Frame): boolean {
    if (this.primed) return true; const u = this.live(f);
    if (!this.field.ready()) this.field.step(f, { ...u, ...this.layers[0].base }); let ok = this.field.ready();
    for (const l of this.layers) if (!l.inst.ready()) { l.inst.update?.(f, { ...u, ...l.base, uField: this.field.tex }); ok = false; }
    if (ok) { const t = this.g.acquire(64, 36); for (const l of this.layers) l.inst.render(t, f, { ...u, ...l.base, uField: this.field.tex }); this.g.release(t); this.primed = true; } // forces driver pipeline creation off-stage
    return this.primed;
  }
  private live(f: Frame): Uniforms { return { uTime: f.t + this.phase0, uFlow: f.flow, uBeat: f.beat, uProg: f.prog, uKick: f.kick, uSnare: f.snare, uHat: f.hat, uBass: f.bass, uMid: f.mid, uHigh: f.high, uEnergy: f.energy, uSpec: f.spec, uPtr: LEAN }; }

  render(global: Frame, start: number, w: number, h: number, rs: number): Target {
    const { g } = this, s = this.spec; this.t += global.dt; this.flow += global.dt * (0.72 + 0.55 * global.energy + 1.5 * global.kick * global.energy);
    const f: Frame = { ...global, t: this.t, flow: this.flow, prog: (global.beat - start + s.transBeats / 2) / (s.beats + s.transBeats) };
    const u = this.live(f), rel = global.beat - start; let ph = s.phases[0]; for (const p of s.phases) if (p.at <= rel) ph = p; if (this.last && ph !== this.last) this.pulse = 1; this.last = ph; this.pulse *= Math.exp(-global.dt * 5);
    this.field.step(f, { ...u, ...this.layers[0].base });
    const ts = this.layers.map((l) => {
      const k = l.cost >= 1.2 ? rs : Math.min(1, rs * 1.35), q = (x: number) => FORCE.ss ? Math.round((x * FORCE.ss) / 8) * 8 : Math.max(16, Math.round((x * l.scale * k) / 8) * 8), t = g.acquire(q(w), q(h)), b = { ...u, ...l.base, uField: this.field.tex };
      l.inst.update?.(f, b); l.inst.render(t, f, b); return t; });
    const c = { ...u, ...this.layers[0].base, uField: this.field.tex, uRes: [w, h] }; let out = g.acquire(w, h); const big = (FORCE.ss ?? 1) > 1 ? g.acquire(Math.round((w * FORCE.ss!) / 8) * 8, Math.round((h * FORCE.ss!) / 8) * 8) : null;
    g.pass(g.program('layer'), big ?? out, { ...c, uX: ts[0].tex, uY: (ts[1] ?? ts[0]).tex, uMix: ts[1] ? s.mix : 0, uMixAmt: s.mixAmt, uWarp: FORCE.warp ?? ph.warp, uWarpAmt: ph.warpAmt, uW: ph.warpP, uExpo: 1 }); ts.forEach((t) => g.release(t));
    if (big) { big.shrink(out); g.release(big); }
    if (s.phases.some((p) => p.fb > 0)) {
      if (!this.hist || this.hist[0].w !== w || this.hist[0].h !== h) { this.hist?.forEach((t) => t.dispose()); this.hist = [g.target(w, h), g.target(w, h)]; }
      const [r, wr] = this.hist, dtk = Math.min(2, global.dt * 60); g.pass(g.program('feedback'), wr, { ...c, uX: out.tex, uPrev: r.tex, uF: [ph.fbP[0] * dtk, ph.fbP[1] * dtk, ph.fbP[2] * dtk, ph.fbP[3]], uFb: ph.fb ** dtk, uFc: [0.12 * Math.sin(this.t * 0.31), 0.09 * Math.cos(this.t * 0.27)] });
      this.hist = [wr, r]; g.gl.bindFramebuffer(g.gl.READ_FRAMEBUFFER, wr.fbo); g.gl.bindFramebuffer(g.gl.DRAW_FRAMEBUFFER, out.fbo); g.gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, g.gl.COLOR_BUFFER_BIT, g.gl.NEAREST);
    }
    const style = FORCE.style ?? ph.style; if (style !== this.styled) { this.styled = style; this.since = this.t < 0.1 ? 1 : 0; } this.since = Math.min(1, this.since + global.dt * 1.6);
    if (style) { const t = g.acquire(w, h); g.pass(g.program('style'), t, { ...c, uX: out.tex, uStyle: style, uReveal: this.since }); g.release(out); out = t; }
    return out;
  }
  private styled = 0; private since = 1;
  uniforms(f: Frame): Uniforms { return { ...this.live({ ...f, t: this.t, flow: this.flow }), ...this.layers[0].base, uField: this.field.tex }; }
  describe() { return this.spec; }
  dispose() { this.field.dispose(); this.layers.forEach((l) => l.inst.dispose?.()); this.pal.dispose(); this.hist?.forEach((t) => t.dispose()); }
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

/** Render current (and incoming) shot into one HDR target. */
export function stage(g: G, d: Stageable, f: Frame, w: number, h: number, rs: number): { out: Target; lead: Shot; m: number; pulse: number } {
  const A = d.cur!, m = d.mix(f), a = A.shot!; if (m <= 0) return { out: a.render(f, A.start, w, h, rs), lead: a, m, pulse: a.pulse };
  const B = d.next!, b = B.shot!, ta = a.render(f, A.start, w, h, rs), tb = b.render(f, B.start, w, h, rs), out = g.acquire(w, h); const lead = m > 0.5 ? b : a;
  g.pass(g.program('transition'), out, { ...a.uniforms(f), uPal: b.pal.tex, uKeys: b.pal.keys, uRes: [w, h], uX: ta.tex, uY: tb.tex, uM: m, uTs: new Rng(B.spec.seed + 't').next(), uType: B.spec.trans }); g.release(ta); g.release(tb);
  return { out, lead, m, pulse: Math.max(a.pulse, b.pulse) };
}
export type { TexVal };
