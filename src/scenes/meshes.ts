import { MsaaTarget, PingPong, type G, type Program, type Target, type TexVal, type Uniforms } from '../core/gl';
import type { Ctx, Frame, SceneInst } from '../core/types';
import type { Rng } from '../core/rng';
import { eyeAt, look, POINT, rot4, type V3 } from '../core/camera';
import { polytope, solid, POLYTOPES, type Polytope } from './geometry';
import { textPoints } from '../core/text';
import { WORDS } from '../words';

const msaa: MsaaTarget[] = [];
/** One multisampled framebuffer to share for plain pictures, and one for pictures with depth beside them. */
export function msaaFor(g: G, dst: Target) { const n = dst.texs.length; let m = msaa[n]; if (!m || m.w !== dst.w || m.h !== dst.h) { m?.dispose(); m = msaa[n] = new MsaaTarget(g, dst.w, dst.h, n); } return m; }
const orbit = (t: number, d: number, el: number, ph: number): V3 => [d * Math.sin(ph) * Math.cos(el), d * Math.sin(el), -d * Math.cos(ph) * Math.cos(el) + 0 * t];

export const MODES = { lorenz: 0, aizawa: 1, thomas: 2, halvorsen: 3, dadras: 4, chenlee: 5, orbital: 6, chladni: 7, knot: 8, supershape: 9, klein: 10, dna: 11, galaxy: 12, flow: 13, text: 14, shells: 15, heart: 16, flower: 17 } as const;
type Mode = keyof typeof MODES;

/** A million GPU particles whose governing law is swapped mid-flight. */
export class Particles implements SceneInst {
  /** hold this entry of `modes` instead of changing on the beat */ law?: number;
  private s: PingPong; private sim: Program; private draw: Program; private back: Program; private n: number; private booted = false; private warm = 240;
  private modes: Mode[]; private q: number[][]; private pts: TexVal | null = null; private cur = -1; private jolt = 0; private ph: number; private el: number; private hue: number; private hold: number;
  constructor(private ctx: Ctx, r: Rng, only?: string) {
    const g = ctx.g; this.n = ctx.quality.particles;
    this.sim = g.program('part_sim'); this.draw = g.program('part_f', 'part_v'); this.back = g.program('backdrop');
    this.s = new PingPong(g, this.n, this.n, { fmt: 'rgba32f', filter: 'nearest', count: 2 });
    const groups: Mode[][] = [['lorenz', 'aizawa', 'thomas', 'halvorsen', 'dadras', 'chenlee'], ['orbital'], ['chladni'], ['knot', 'supershape', 'klein', 'shells'], ['dna'], ['galaxy'], ['flow'], ['text'], ['heart', 'flower']];
    const any = () => r.pick(r.weighted(groups, (x) => ({ 6: 3, 4: 2.2 } as Record<number, number>)[x.length] ?? (x[0] === 'orbital' ? 1.6 : 1)));
    const word = only?.match(/text~([^+ ]+)/)?.[1]; if (word) only = only!.replace(`~${word}`, ''); // `text~HELLO` chooses the word
    this.modes = only ? (only.split(/[+ ]/) as Mode[]) : [any(), any(), any(), any()];
    if (!only) for (let i = 1; i < 4; i++) while (this.modes[i] === this.modes[i - 1]) this.modes[i] = any();
    this.q = this.modes.map(() => [r.next(), r.next(), r.next(), r.next()]);
    if (this.modes.includes('text')) this.pts = textPoints(g, word ?? r.pick(WORDS));
    this.ph = r.range(0, 6); this.el = r.range(-0.2, 0.5); this.hue = r.next(); this.hold = r.pick([8, 8, 16]);
  }
  ready() { return [this.sim, this.draw, this.back].every((p) => p.ready()) && this.booted && this.warm <= 0; }
  update(f: Frame, base: Uniforms) {
    if (![this.sim, this.draw, this.back].every((p) => p.ready())) return;
    const k = this.law ?? Math.floor(Math.max(0, f.t > 0 ? f.beat - this.beat0(f) : 0) / this.hold) % this.modes.length;
    if (k !== this.cur) { if (this.cur >= 0) this.jolt = 1; this.cur = k; }
    const run = (init: number, tick: number) => {
      const g = this.ctx.g, { gl } = g; void gl;
      g.pass(this.sim, this.s.write, { ...base, uPosT: this.s.read.at(0), uVelT: this.s.read.at(1), uTextPts: this.pts ?? g.black, uMode: MODES[this.modes[this.cur]], uInit: init, uTick: tick % 65536, uAttr: this.hand, uQ: this.q[this.cur], uJolt: this.jolt }); this.s.swap();
    };
    if (!this.booted) { run(1, 0); this.booted = true; }
    if (this.warm > 0) for (let i = 0; i < 6; i++, this.warm--) run(0, this.warm);
    else for (let i = 0; i < Math.min(f.steps, 3); i++) run(0, f.tick + i);
    this.jolt *= Math.exp(-f.dt * 3.5);
  }
  private hand = [0, 0, 0, 0]; private b0 = -1; private beat0(f: Frame) { if (this.b0 < 0) this.b0 = Math.floor(f.beat); return this.b0; }
  render(dst: Target, f: Frame, base: Uniforms) {
    const g = this.ctx.g, { gl } = g, m = this.modes[this.cur];
    g.pass(this.back, dst, { ...base, uRes: [dst.w, dst.h], uGlow: 1.3 });
    const text = m === 'text', face = text || m === 'heart'; const d = (text ? 2.9 : 2.25) + (text ? 0.3 : 0.5) * Math.sin(f.t * 0.21 + this.ph) - (text ? 0 : 0.2), ph = face ? 0.4 * Math.sin(f.t * 0.3) : this.ph + f.t * 0.16;
    const el = text ? 0.1 : this.el + 0.35 * Math.sin(f.t * 0.13); const ro = orbit(f.t, d, m === 'galaxy' || m === 'flower' ? 0.55 + 0.3 * Math.sin(f.t * 0.2) : el, ph);
    const C = look(ro, [0, 0, 0], text ? 0 : 0.2 * Math.sin(f.t * 0.11)), hx = (POINT.x * dst.w) / dst.h / 1.75, hy = POINT.y / 1.75; for (let i = 0; i < 3; i++) this.hand[i] = ro[i] + (C[i] * hx + C[3 + i] * hy + C[6 + i]) * d; this.hand[3] = POINT.live * (POINT.down ? 2.6 : 1);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); g.bindTarget(dst);
    this.draw.use({ ...base, uRes: [dst.w, dst.h], uPosT: this.s.read.at(0), uVelT: this.s.read.at(1), uCam: C, uCamPos: eyeAt(ro, C, base.uEye as number, 1.75, d * 0.85), uD: d * 0.85, uFov: 1.75, uFocus: d + (text ? 0 : 0.55 * Math.sin(f.t * 0.37)), uAperture: text ? 0.012 : 0.034, uSize: 1.15, uHue: text ? 0.42 : this.hue, uGain: (({ klein: 2.6, shells: 2.4, flow: 1.6, heart: 0.9, flower: 0.8, chenlee: 1.7, supershape: 1.3, knot: 0.6, text: 3.4, orbital: 0.55, lorenz: 0.7 } as Record<string, number>)[m] ?? 1) * (0.9 * (1048576 / (this.n * this.n)) * (Math.min(dst.w * dst.h, 2560 * 1440) / (1920 * 1080)) ** 0.35) });
    gl.drawArrays(gl.POINTS, 0, this.n * this.n); gl.disable(gl.BLEND);
  }
  dispose() { this.s.dispose(); if (this.pts) this.ctx.g.gl.deleteTexture(this.pts.tex); }
}

export function instancedVao(g: G, attribs: { data: Float32Array; stride: number; parts: number[]; divisor: number }[]) {
  const { gl } = g, vao = gl.createVertexArray()!, bufs: WebGLBuffer[] = []; gl.bindVertexArray(vao); let loc = 0;
  for (const a of attribs) { const b = gl.createBuffer()!; bufs.push(b); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, a.data, gl.STATIC_DRAW); let off = 0; for (const n of a.parts) { gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, n, gl.FLOAT, false, a.stride * 4, off * 4); gl.vertexAttribDivisor(loc, a.divisor); loc++; off += n; } }
  gl.bindVertexArray(g.vao);
  return { vao, dispose: () => { gl.deleteVertexArray(vao); bufs.forEach((b) => gl.deleteBuffer(b)); } };
}

/** Four-dimensional solids and fibrations, seen through stereographic projection. */
export class Polytopes implements SceneInst {
  private p: Program; private back: Program; private v: { vao: WebGLVertexArrayObject; dispose(): void }; private n: number; private segs: number; private w: number[]; private ph: number; private pole: number; private width: number; private glass: number;
  readonly kind: Polytope;
  constructor(private ctx: Ctx, r: Rng, only?: string) {
    const g = ctx.g; this.p = g.program('poly_f', 'poly_v'); this.back = g.program('backdrop');
    this.kind = (only as Polytope) ?? r.weighted(POLYTOPES, (k) => ({ '120-cell': 3, '600-cell': 1.6, hopf: 2.6, 'hopf-rings': 2, '24-cell': 1.4, duoprism: 1.3 } as Record<string, number>)[k] ?? 0.7);
    const d = polytope(this.kind, r.int(0, 9)); this.n = d.length / 10; const hopf = this.kind.startsWith('hopf'); this.segs = hopf ? 160 : 18;
    this.v = instancedVao(g, [{ data: d, stride: 10, parts: [4, 4, 2], divisor: 1 }]);
    this.w = [r.range(0.1, 0.3), r.range(0.05, 0.22), r.range(0.08, 0.2) * r.sign(), r.range(0.03, 0.12)]; this.ph = r.range(0, 6); this.pole = hopf ? r.range(1.02, 1.15) : r.range(1.06, 1.35);
    this.width = { tesseract: 0.034, '16-cell': 0.04, '24-cell': 0.028, '600-cell': 0.011, '120-cell': 0.0125, hopf: 0.0135, 'hopf-rings': 0.013, duoprism: 0.018 }[this.kind]; this.glass = r.range(0.4, 1.6);
  }
  ready() { return this.p.ready() && this.back.ready(); }
  render(dst: Target, f: Frame, base: Uniforms) {
    const g = this.ctx.g, { gl } = g, t = f.t * 0.6 + f.flow * 0.5, [a, b, c, d] = this.w, m = msaaFor(g, dst), ro = orbit(t, (this.kind === 'hopf' ? 3.6 : 2.5) + 0.9 * Math.sin(f.t * 0.19 + this.ph), 0.35 * Math.sin(f.t * 0.17), this.ph + f.t * 0.1), C = look(ro, [0, 0, 0], 0.3 * Math.sin(f.t * 0.13)), D = Math.hypot(...ro) * 0.7;
    m.begin();
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.bindVertexArray(g.vao); this.back.use({ ...base, uRes: [dst.w, dst.h], uGlow: 1.3 }); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.DEPTH_TEST); gl.bindVertexArray(this.v.vao);
    this.p.use({ ...base, uRes: [dst.w, dst.h], uR4: rot4([[0, 3, t * a * 1.4 + this.ph], [1, 2, t * b], [2, 3, t * c * 1.2], [0, 1, t * d]]), uCam: C, uCamPos: eyeAt(ro, C, base.uEye as number, 1.6, D), uD: D, uFov: 1.6, uSegs: this.segs, uWidth: this.width, uPole: this.pole, uGlass: this.glass });
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (this.segs + 1) * 2, this.n);
    gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(g.vao); m.resolve(dst);
  }
  dispose() { this.v.dispose(); }
}

/** Instanced societies of simple solids. */
export class Swarm implements SceneInst {
  private p: Program; private back: Program; private v: { vao: WebGLVertexArrayObject; dispose(): void }; private n: number; private verts: number; private ph: number; private mode: number;
  constructor(private ctx: Ctx, r: Rng, only?: string) {
    const g = ctx.g; this.p = g.program('swarm_f', 'swarm_v'); this.back = g.program('backdrop'); this.mode = only ? +only : r.weighted([0, 1, 2, 3, 4, 5], (m) => [2.4, 1.2, 1, 1.2, 1.2, 1.8][m]);
    const geo = solid(this.mode === 0 ? r.pick(['sphere', 'cube', 'gem']) : this.mode === 3 ? 'gem' : this.mode === 2 ? 'sphere' : 'cube'); this.verts = geo.length / 6;
    this.n = [2600, 9216, 2600, 9000, 729, 5200][this.mode]; this.v = instancedVao(g, [{ data: geo, stride: 6, parts: [3, 3], divisor: 0 }]); this.ph = r.range(0, 6);
  }
  ready() { return this.p.ready() && this.back.ready(); }
  render(dst: Target, f: Frame, base: Uniforms) {
    const g = this.ctx.g, { gl } = g, m = msaaFor(g, dst); const el = [0.75, 0.5, 0.1, 0.45, 0.35, 0.15][this.mode] + 0.3 * Math.sin(f.t * 0.16 + this.ph), d = [2.5, 2.5, 2.1, 2.5, 2.9, 2.5][this.mode] + 0.6 * Math.sin(f.t * 0.23 + this.ph), ro = orbit(0, d, el, this.ph + f.t * 0.12), C = look(ro, [0, this.mode < 2 ? -0.15 : 0, 0], 0.2 * Math.sin(f.t * 0.13));
    m.begin(); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.bindVertexArray(g.vao); this.back.use({ ...base, uRes: [dst.w, dst.h], uGlow: 1 }); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.bindVertexArray(this.v.vao);
    this.p.use({ ...base, uRes: [dst.w, dst.h], uCam: C, uCamPos: eyeAt(ro, C, base.uEye as number, 1.6, d * 0.75), uD: d * 0.75, uFov: 1.6, uCount: this.n, uMode: this.mode });
    gl.drawArraysInstanced(gl.TRIANGLES, 0, this.verts, this.n);
    gl.disable(gl.CULL_FACE); gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(g.vao); m.resolve(dst);
  }
  dispose() { this.v.dispose(); }
}

/** 96^3 cellular automaton, ray-walked. */
export class Voxels implements SceneInst {
  private s: PingPong; private step: Program; private view: Program; private n = 96; private tile = 10; private k: number[]; private k2: number[]; private k3: number[]; private every: number; private frame = 0; private booted = false; private warm = 80; private lastSeed = 0;
  constructor(private ctx: Ctx, r: Rng) {
    const g = ctx.g; this.step = g.program('vox_step'); this.view = g.program('voxel'); this.s = new PingPong(g, 960, 960, { fmt: 'rgba16f', filter: 'nearest' });
    const set = (s: string) => { let m = 0; for (const p of s.split(',').filter(Boolean)) { const [a, b = a] = p.split('-').map(Number); for (let i = a; i <= b; i++) m |= 1 << i; } return [m & 0xffff, m >>> 16]; };
    // survive / birth / states / vonNeumann / seed radius / density / ticks per step
    const [sv, bi, st, vn, R, den, ev] = r.pick([['4', '4', 5, 0, 0.05, 0.5, 4], ['4-7', '6-8', 10, 0, 0.09, 0.6, 3], ['0-6', '1,3', 2, 1, 0.012, 1, 7], ['4-6', '3', 2, 0, 0.03, 0.5, 5], ['2,6,9', '4,6,8-9', 10, 0, 0.07, 0.5, 4], ['5-8', '6-7,9,12', 4, 0, 0.1, 0.6, 4], ['6-8', '6-8', 3, 0, 0.1, 0.7, 4], ['1-2', '1,3', 5, 1, 0.012, 1, 6]] as [string, string, number, number, number, number, number][]);
    const s = set(sv), b = set(bi); this.k = [s[0], b[0], st - 1, vn]; this.k2 = [s[1], b[1], 0, 0]; this.k3 = [R, den, 0, 0]; this.every = ev;
  }
  ready() { return this.step.ready() && this.view.ready() && this.booted && this.warm <= 0; }
  update(f: Frame, base: Uniforms) {
    if (!this.step.ready() || !this.view.ready()) return;
    const run = (init: number, seed: number) => { this.ctx.g.pass(this.step, this.s.write, { ...base, uState: this.s.read.tex, uN: this.n, uTile: this.tile, uK: this.k, uK2: this.k2, uK3: this.k3, uInit: init, uReseed: seed }); this.s.swap(); };
    if (!this.booted) { run(1, 0); this.booted = true; this.lastSeed = Math.floor(f.beat / 16); return; }
    if (this.warm > 0) { run(0, 0); this.warm--; return; }
    for (let i = 0; i < Math.min(f.steps, 2); i++) if (++this.frame % this.every === 0) { const s = Math.floor(f.beat / 16); run(0, s !== this.lastSeed ? 1 : 0); this.lastSeed = s; }
  }
  render(dst: Target, _f: Frame, base: Uniforms) { this.ctx.g.pass(this.view, dst, { ...base, uRes: [dst.w, dst.h], uVox: this.s.read.tex, uN: this.n, uTile: this.tile }); }
  dispose() { this.s.dispose(); }
}
