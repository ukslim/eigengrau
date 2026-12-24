import type { Program, Target, TexVal, Uniforms } from '../core/gl';
import type { Ctx, Frame, SceneDef, SceneInst } from '../core/types';
import type { Rng } from '../core/rng';
import { scrollerTexture, type TitleTex } from '../core/text';
import { scrollText } from '../words';
import { Butterflies, Fireworks, Lanterns, Meadow, Ride, Shoal, Tree } from './gardens';
import { Gem, Snow } from './wonders';
import { Particles, Polytopes, Swarm, Voxels } from './meshes';

/** Any scene that is just one fragment shader. */
class Frag implements SceneInst {
  protected p: Program;
  constructor(protected ctx: Ctx, name: string, protected extra: Uniforms = {}) { this.p = ctx.g.program(name); }
  ready() { return this.p.ready(); }
  render(dst: Target, _f: Frame, base: Uniforms) { this.ctx.g.pass(this.p, dst, { ...base, ...this.extra, uRes: [dst.w, dst.h] }); }
}

class Mandelbrot extends Frag {
  /** width of the view, for anyone who wants to boast about it */ view = 1;
  private orbit: TexVal | null = null; private len = 1; private s1 = 1e-3; private spin: number; private w: Worker; private dir: number;
  constructor(ctx: Ctx, r: Rng) {
    super(ctx, 'mandel'); this.spin = r.range(-0.05, 0.05); this.dir = r.chance(0.8) ? 1 : -1;
    this.w = new Worker(new URL('./mandel.worker.ts', import.meta.url), { type: 'module' });
    this.w.onmessage = (e) => {
      const { gl } = ctx.g; this.orbit = { tex: ctx.g.texture2D(1024, 8, gl.RG32F, gl.RG, gl.FLOAT, e.data.orbit, false, false) };
      this.len = e.data.len; this.s1 = Math.max(e.data.size * 2.2, 1e-30); this.w.terminate();
    };
    this.w.postMessage({ seed: r.next(), depth: 10 ** -r.range(8, 13) });
  }
  ready() { return super.ready() && !!this.orbit; }
  render(dst: Target, f: Frame, base: Uniforms) {
    if (!this.orbit) return;
    const p = this.dir > 0 ? f.prog : 1 - f.prog, e = 1 - (1 - Math.min(1, Math.max(0, p))) ** 1.15; // ease into the minibrot
    const s = Math.exp(Math.log(0.35) + (Math.log(this.s1) - Math.log(0.35)) * e), a = f.t * this.spin * 2; this.view = s;
    this.extra = { uOrbit: this.orbit, uLen: this.len, uScale: s, uRot: [Math.cos(a), Math.sin(a)], uIter: Math.min(1500, 220 + 100 * Math.log10(1 / s)), uBase: 0 };
    super.render(dst, f, base);
  }
  dispose() { this.w.terminate(); if (this.orbit) this.ctx.g.gl.deleteTexture(this.orbit.tex); }
}

class Retro extends Frag {
  private t: TitleTex;
  constructor(ctx: Ctx, r: Rng) { super(ctx, 'retro'); this.t = scrollerTexture(ctx.g, scrollText(r)); this.extra = { uText: this.t.tex, uTextW: 0.125 * this.t.aspect }; }
  dispose() { this.ctx.g.gl.deleteTexture(this.t.tex.tex); }
}

const frag = (id: string, d: Omit<SceneDef, 'id' | 'make'>): SceneDef => ({ id, ...d, make: (ctx) => new Frag(ctx, id) });
/** `?scene=particles:orbital` style variants arrive through uniforms.variant (dev only). */
const variant = (u: Uniforms) => (u as { variant?: string }).variant;

export const SCENES: SceneDef[] = [
  frag('petri', { relief: true, cost: 0.5, back: true, front: true, field: [1, 1], scale: 1, tags: ['life', 'chemistry', 'flesh'] }),
  frag('planet', { cost: 1.4, front: true, field: [0.6, 1], scale: 0.9, tags: ['life', 'cosmos', 'chemistry'], fields: ['rd', 'cyclic', 'turing', 'physarum', 'smoothlife', 'fluid', 'life'] }),
  frag('kifs', { cost: 2.4, front: true, field: [0.2, 1], scale: 0.75, tags: ['crystal', 'machine', 'mind'] }),
  frag('apollo', { cost: 1.8, front: true, field: [0, 1], scale: 0.8, tags: ['crystal', 'math', 'cosmos'] }),
  frag('bulb', { cost: 1.8, front: true, field: [0, 0.8], scale: 0.85, tags: ['math', 'flesh', 'crystal'] }),
  frag('klein', { cost: 2.2, front: true, field: [0, 1], scale: 0.75, tags: ['math', 'life', 'mind'] }),
  frag('gyroid', { cost: 2, front: true, field: [0.5, 1], scale: 0.8, tags: ['flesh', 'life', 'chemistry'] }),
  frag('blackhole', { cost: 1.9, back: true, field: [0, 0.8], scale: 0.8, tags: ['cosmos'], fields: ['turing', 'fluid', 'rd', 'wave'] }),
  frag('nebula', { cost: 2.3, back: true, field: [0, 0], scale: 0.5, tags: ['cosmos', 'mind'] }),
  frag('city', { cost: 1.8, front: true, field: [0.7, 1], scale: 0.9, tags: ['machine', 'culture'], fields: ['life', 'wolfram', 'life', 'cyclic'], noWarp: false }),
  frag('chrome', { cost: 1.7, front: true, field: [0, 1], scale: 0.85, tags: ['chemistry', 'machine', 'culture'], fields: ['wave', 'turing', 'rd', 'fluid'] }),
  frag('hyper', { relief: true, cost: 0.8, back: true, front: true, field: [0.2, 1], scale: 1, tags: ['math', 'culture', 'crystal'] }),
  { id: 'mandel', relief: true, cost: 2.2, field: [0, 0.6], scale: 0.75, tags: ['math', 'mind'], noWarp: true, make: (ctx, r) => new Mandelbrot(ctx, r) },
  frag('quasi', { relief: true, cost: 0.6, back: true, front: true, field: [0, 1], scale: 1, tags: ['crystal', 'mind', 'chemistry'] }),
  frag('tunnel', { cost: 1.3, front: true, field: [0.5, 1], scale: 0.85, tags: ['machine', 'mind', 'culture'] }),
  frag('rose', { relief: true, cost: 0.7, back: true, front: true, field: [0, 1], scale: 1, tags: ['culture', 'crystal', 'mind'], noWarp: false }),
  frag('terrain', { cost: 1.8, front: true, field: [0.3, 1], scale: 0.8, tags: ['cosmos', 'culture', 'life'] }),
  frag('pulsar', { cost: 0.8, front: true, field: [0, 1], scale: 1, tags: ['cosmos', 'culture', 'machine'], noWarp: false }),
  { id: 'retro', cost: 0.4, field: [1, 1], scale: 1, tags: ['culture', 'machine'], noWarp: true, make: (ctx, r) => new Retro(ctx, r) },
  frag('clouds', { cost: 2.6, front: true, field: [0.3, 1], scale: 0.7, tags: ['joy', 'sky', 'culture'] }),
  frag('ocean', { cost: 2.4, front: true, field: [0, 0.8], scale: 0.8, tags: ['joy', 'sea', 'life'] }),
  frag('jelly', { cost: 2.4, back: true, field: [0, 0.4], scale: 0.7, tags: ['sea', 'life', 'flesh', 'joy'] }),
  frag('bubbles', { cost: 1.8, front: true, field: [0.2, 1], scale: 0.9, tags: ['joy', 'chemistry', 'sky', 'light'] }),
  { id: 'gem', cost: 2.2, front: true, field: [0, 0.8], scale: 0.9, tags: ['crystal', 'light', 'joy', 'chemistry'], make: (ctx, r, u) => new Gem(ctx, r, variant(u)) },
  frag('nave', { cost: 2.4, front: false, field: [0, 1], scale: 0.8, tags: ['culture', 'light', 'mind'], fields: ['life', 'rd', 'turing', 'cyclic', 'fluid', 'smoothlife'] }),
  frag('dancers', { cost: 2.6, front: true, field: [0.2, 1], scale: 0.85, tags: ['joy', 'culture', 'machine', 'flesh'], fields: ['life', 'cyclic', 'wolfram', 'fluid', 'wave'] }),
  frag('neko', { cost: 2.6, front: true, field: [0, 0.6], scale: 0.85, tags: ['joy', 'culture'] }),
  frag('aurora', { cost: 1.9, back: true, field: [0, 0], scale: 0.85, tags: ['sky', 'light', 'winter', 'cosmos'] }),
  frag('koi', { cost: 1.6, back: true, field: [0.4, 1], scale: 1, tags: ['garden', 'life', 'joy', 'sea'], fields: ['wave', 'wave', 'fluid'] }),
  frag('marble', { relief: true, cost: 1.9, back: true, field: [0, 0], scale: 1, tags: ['joy', 'culture', 'chemistry', 'garden'] }),
  { id: 'snow', cost: 1.2, back: true, field: [0, 0], scale: 1, tags: ['winter', 'crystal', 'light', 'joy'], make: (ctx, r) => new Snow(ctx, r) },
  { id: 'meadow', cost: 2.6, front: true, field: [0.3, 1], scale: 1, tags: ['joy', 'garden', 'life', 'sky'], make: (ctx, r) => new Meadow(ctx, r) },
  { id: 'tree', cost: 2.6, front: true, field: [0.3, 1], scale: 1, tags: ['joy', 'garden', 'life', 'math'], make: (ctx, r) => new Tree(ctx, r) },
  { id: 'butterflies', cost: 0.8, front: true, field: [0.6, 1], scale: 1, tags: ['joy', 'garden', 'life', 'chemistry'], make: (ctx, r, u) => new Butterflies(ctx, r, variant(u)) },
  { id: 'fireworks', cost: 1.6, field: [0, 0], scale: 1, tags: ['joy', 'light', 'culture', 'sky'], make: (ctx, r) => new Fireworks(ctx, r) },
  { id: 'lanterns', cost: 1.4, field: [0, 0], scale: 1, tags: ['joy', 'light', 'culture', 'sky', 'winter'], make: (ctx, r) => new Lanterns(ctx, r) },
  { id: 'ride', cost: 1.5, front: true, field: [0.3, 1], scale: 1, tags: ['joy', 'cosmos', 'machine', 'culture'], make: (ctx, r) => new Ride(ctx, r) },
  frag('peacock', { relief: true, cost: 1.4, back: true, front: true, field: [0, 1], scale: 1, tags: ['joy', 'life', 'garden', 'light'] }),
  frag('library', { cost: 2.6, field: [0, 1], scale: 0.75, tags: ['culture', 'mind', 'math', 'light'] }),
  frag('candy', { cost: 2.6, front: true, field: [0.2, 1], scale: 0.85, tags: ['joy', 'culture', 'chemistry', 'flesh'] }),
  { id: 'shoal', cost: 1.2, front: true, field: [0.5, 1], scale: 1, tags: ['sea', 'joy', 'life'], make: (ctx, r, u) => new Shoal(ctx, r, variant(u)) },
  { id: 'voxel', cost: 1.5, front: true, field: [0, 1], scale: 0.9, tags: ['life', 'machine', 'crystal'], make: (ctx, r) => new Voxels(ctx, r) },
  { id: 'particles', cost: 1.5, front: true, field: [0, 0], scale: 1, tags: ['cosmos', 'chemistry', 'math', 'mind'], make: (ctx, r, u) => new Particles(ctx, r, variant(u)) },
  { id: 'polytope', cost: 0.7, front: true, field: [0, 0], scale: 1, tags: ['math', 'crystal', 'mind'], make: (ctx, r, u) => new Polytopes(ctx, r, variant(u)) },
  { id: 'swarm', cost: 0.8, front: true, field: [0.4, 1], scale: 1, tags: ['life', 'machine', 'math'], make: (ctx, r, u) => new Swarm(ctx, r, variant(u)) },
];
export const sceneById = (id: string) => SCENES.find((s) => s.id === id);
