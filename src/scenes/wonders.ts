import { PingPong, type Program, type Target } from '../core/gl';
import type { Ctx, Frame, SceneInst } from '../core/types';
import type { Rng } from '../core/rng';

/** Cut stones: a convex solid is just a list of planes, so a ray can bounce around inside one for free. */
export class Gem implements SceneInst {
  private p: Program; private planes = new Float32Array(64 * 4); private n = 0;
  constructor(private ctx: Ctx, r: Rng, only?: string) {
    this.p = ctx.g.program('gem'); const add = (x: number, y: number, z: number, d: number) => { const l = Math.hypot(x, y, z); this.planes.set([x / l, y / l, z / l, d / (l === 0 ? 1 : 1)], this.n++ * 4); };
    const ring = (k: number, el: number, d: number, off = 0) => { for (let i = 0; i < k; i++) { const a = ((i + off) / k) * Math.PI * 2; add(Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el), d); } };
    const any = r.int(0, 4), cut = only === 'emerald' ? 2 : any, D = Math.PI / 180;
    if (cut <= 1) { const N = r.pick([8, 8, 6, 9]); add(0, 1, 0, 0.36); ring(N, 34.5 * D, 0.72); ring(N, 21 * D, 0.525, 0.5); ring(N, 42 * D, 0.795, 0.5); ring(N, -40.8 * D, 0.74); ring(N, -43.5 * D, 0.775, 0.5); } // brilliant
    else if (cut === 2) { add(0, 1, 0, 0.42); for (const [e, d] of [[25, 0.66], [45, 0.83], [62, 0.93], [-30, 0.72], [-46, 0.8], [-62, 0.88]]) { ring(4, e * D, d); ring(4, e * D, d * 1.18, 0.5); } } // emerald
    else if (cut === 3) for (let i = 0; i < 34; i++) { const y = 1 - (2 * (i + 0.5)) / 34, a = i * 2.39996, q = Math.sqrt(1 - y * y); add(q * Math.cos(a), y, q * Math.sin(a), 0.8 + 0.04 * r.next()); } // fibonacci
    else { const k = r.pick([5, 6]); ring(k, 0, 0.45); ring(k, 52 * D, 0.82); ring(k, -52 * D, 0.82); ring(k, 68 * D, 0.98, 0.5); ring(k, -68 * D, 0.98, 0.5); } // quartz point
  }
  ready() { return this.p.ready(); }
  render(dst: Target, _f: Frame, base: Record<string, any>) { this.ctx.g.pass(this.p, dst, { ...base, uRes: [dst.w, dst.h], uPl: this.planes, uPn: this.n }); }
}

/** Reiter's cellular snow: vapour diffuses, ice accretes, and the weather changes as each crystal falls. */
export class Snow implements SceneInst {
  private s: PingPong; private step: Program; private view: Program; private age = 0; private booted = false; private w: number[];
  constructor(private ctx: Ctx, r: Rng) { const g = ctx.g; this.step = g.program('snow_step'); this.view = g.program('snow'); this.s = new PingPong(g, 512, 512, { fmt: 'rg16f', wrap: 'repeat' }); this.w = [r.next(), r.next(), r.next(), r.next()]; }
  ready() { return this.step.ready() && this.view.ready() && this.booted && this.age >= 480; }
  update(f: Frame, base: Record<string, any>) {
    if (!this.step.ready() || !this.view.ready()) return;
    const run = (init: number) => { this.ctx.g.pass(this.step, this.s.write, { ...base, uRes: [512, 512], uState: this.s.read.tex, uInit: init, uAge: this.age, uW: this.w }); this.s.swap(); };
    if (!this.booted) { run(1); this.booted = true; }
    const k = this.age < 480 ? 24 : Math.min(f.steps, 2) * 2; if (this.age < 4000) for (let i = 0; i < k; i++) { this.age++; run(0); }
  }
  render(dst: Target, _f: Frame, base: Record<string, any>) { this.ctx.g.pass(this.view, dst, { ...base, uRes: [dst.w, dst.h], uIce: this.s.read.tex }); }
  dispose() { this.s.dispose(); }
}
