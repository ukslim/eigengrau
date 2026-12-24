import type { Program, Target, Uniforms } from '../core/gl';
import { eyeAt, LEAN, look, type V3 } from '../core/camera';
import type { Rng } from '../core/rng';
import type { Ctx, Frame, SceneInst } from '../core/types';
import { instancedVao, msaaFor } from './meshes';

type Vao = ReturnType<typeof instancedVao>;
const hill = (x: number, z: number) => 0.42 * Math.sin(x * 0.31 + 1) * Math.cos(z * 0.27) + 0.25 * Math.sin(x * 0.13 - z * 0.21 + 2) + 0.05 * Math.sin(x * 0.9) * Math.sin(z * 0.8);
const unit = (v: V3): V3 => { const l = Math.hypot(...v); return [v[0] / l, v[1] / l, v[2] / l]; };

/** Shared plumbing: a sky pass, then instanced geometry with depth and MSAA. */
abstract class Outdoor implements SceneInst {
  protected ps: Record<string, Program> = {}; protected sun: V3; protected ph: number;
  constructor(protected ctx: Ctx, r: Rng, protected sky: string, geo: string[]) { this.ps.sky = ctx.g.program(sky); for (const n of geo) this.ps[n] = ctx.g.program(`${n}_f`, `${n}_v`); this.sun = unit([r.range(-0.6, 0.6), r.range(0.14, 0.42), 1]); this.ph = r.range(0, 6); }
  ready() { return Object.values(this.ps).every((p) => p.ready()); }
  /** `near` is how far ahead the screen seems to be, in stereo. */
  abstract scene(f: Frame, u: Uniforms, cam: (ro: V3, ta: V3, roll: number, fov: number, near: number, extra?: Uniforms) => Uniforms): void;
  render(dst: Target, f: Frame, base: Uniforms) {
    const { g } = this.ctx, { gl } = g, m = msaaFor(g, dst); m.begin(); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.bindVertexArray(g.vao);
    const u: Uniforms = { ...base, uRes: [dst.w, dst.h], uSun: this.sun };
    this.scene(f, u, (ro, ta, roll, fov, near, extra = {}) => { const C = look(ro, ta, roll), d = Math.hypot(C[6], C[8]) || 1; Object.assign(u, { uCam: C, uCamPos: ro, uFov: fov, uCtr: [ro[0], ro[2], C[6] / d, C[8] / d], uD: near, ...extra }); u.uCamPos = eyeAt(ro, u.uCam as number[], base.uEye as number, fov, near); this.ps.sky.use(u); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.enable(gl.DEPTH_TEST); return u; });
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.depthMask(true); gl.bindVertexArray(g.vao); m.resolve(dst);
  }
  protected inst(p: string, u: Uniforms, mode: number, verts: number, n: number, vao?: Vao) { const { gl } = this.ctx.g; gl.bindVertexArray(vao ? vao.vao : this.ctx.g.vao); this.ps[p].use({ ...u, uCount: n }); gl.drawArraysInstanced(mode, 0, verts, n); }
  protected meadow(u: Uniforms, grass: number, flowers: number) { const { gl } = this.ctx.g, k = this.ctx.quality.heavy ? 1 : 0.4; this.inst('grass', u, gl.TRIANGLE_STRIP, 10, Math.floor(grass * k)); if (flowers) this.inst('flower', u, gl.TRIANGLES, 12, Math.floor(flowers * k)); }
}

/** A quarter of a million blades of grass and the flowers between them. */
export class Meadow extends Outdoor {
  private dir: number; private bow: number;
  constructor(ctx: Ctx, r: Rng) { super(ctx, r, 'msky', ['grass', 'flower', 'fly']); this.dir = r.range(-0.4, 0.4); this.bow = r.chance(0.55) ? 1 : 0; }
  scene(f: Frame, u: Uniforms, cam: any) {
    const t = f.t, s = f.flow * 0.42 + this.ph * 20, x = Math.sin(s * 0.13) * 3 + this.dir * s * 0.3, z = s, a = 0.35 * Math.sin(t * 0.09 + this.ph), ro: V3 = [x, hill(x, z) + 0.55 + 0.24 * Math.sin(t * 0.13 + this.ph), z], b = this.dir * 0.3 + a, X = x + Math.sin(b), Z = z + Math.cos(b);
    cam(ro, [X, ro[1] - 0.09 + 0.07 * Math.sin(t * 0.11), Z], 0.06 * Math.sin(t * 0.17), 1.25, 0.65, { uBow: this.bow }); this.meadow(u, 240000, 42000); this.inst('fly', { ...u, uMode: 0 }, this.ctx.g.gl.TRIANGLES, 12, 260);
  }
}

/** Kaleidoscopes of butterflies; each pair of wings is a window onto the running simulation. */
export class Butterflies extends Outdoor {
  private mode: number;
  constructor(ctx: Ctx, r: Rng, only?: string) { super(ctx, r, 'backdrop', ['fly']); this.mode = only ? +only : r.weighted([1, 2, 3], (m) => [0, 1.3, 1, 1.1][m]); }
  scene(f: Frame, u: Uniforms, cam: any) { const t = f.t, d = 2.5 + 0.5 * Math.sin(t * 0.21 + this.ph), a = this.mode === 2 ? 0.35 * Math.sin(t * 0.17) : this.ph + t * 0.13, e = this.mode === 3 ? 0.55 : 0.2 * Math.sin(t * 0.14); cam([d * Math.sin(a) * Math.cos(e), d * Math.sin(e), -d * Math.cos(a) * Math.cos(e)], [0, 0, 0], 0.15 * Math.sin(t * 0.12), 1.55, d * 0.75, { uGlow: 1.6, uMode: this.mode }); this.inst('fly', u, this.ctx.g.gl.TRIANGLES, 12, this.mode === 2 ? 3000 : 4200); }
}

/** A tree that grows for as long as you watch, then lets go of its blossom. */
export class Tree extends Outdoor {
  private limbs: Vao; private petals: Vao; private nl: number; private np: number;
  constructor(ctx: Ctx, r: Rng) {
    super(ctx, r, 'msky', ['grass', 'flower', 'limb', 'petal', 'fly']); const L: number[] = [], P: number[] = [], y0 = hill(0, 0) - 0.05; const spread = r.range(0.42, 0.68), depth = 9, lift = r.range(0.02, 0.14); let max = 0;
    const grow = (p: V3, d: V3, len: number, rad: number, lv: number, birth: number) => {
      const steps = lv < 2 ? 4 : 2; let q = p, dd = d; for (let i = 0; i < steps; i++) { dd = unit([dd[0] + r.range(-0.16, 0.16), dd[1] + r.range(-0.1, 0.14) + (lv > 5 ? -lift : lift), dd[2] + r.range(-0.16, 0.16)]); const n: V3 = [q[0] + (dd[0] * len) / steps, q[1] + (dd[1] * len) / steps, q[2] + (dd[2] * len) / steps], r0 = rad * (1 - (0.32 * i) / steps), r1 = rad * (1 - (0.32 * (i + 1)) / steps), b = birth + (i / steps) * 0.085; L.push(...q, r0, ...n, r1, b, lv); q = n; if (lv >= 5) for (let k = lv === depth ? 8 : 3; k > 0; k--) { const o = 0.05 + 0.05 * r.next(); P.push(q[0] + r.range(-o, o), q[1] + r.range(-o, o), q[2] + r.range(-o, o), 0.62 + 0.3 * r.next(), r.next(), r.next(), r.next(), (q[1] - y0) / 3); } }
      max = Math.max(max, birth); if (lv >= depth) return; const n = lv < 1 ? 3 : r.chance(0.28) && lv < 6 ? 3 : 2, tw = r.range(0, 6.28); const s0 = Math.abs(dd[1]) < 0.9 ? unit([-dd[2], 0, dd[0]]) : ([1, 0, 0] as V3), s1: V3 = [dd[1] * s0[2] - dd[2] * s0[1], dd[2] * s0[0] - dd[0] * s0[2], dd[0] * s0[1] - dd[1] * s0[0]];
      for (let k = 0; k < n; k++) { const a = tw + (k / n) * 6.283 + r.range(-0.4, 0.4), sp = spread * r.range(0.7, 1.25), c = Math.cos(a) * Math.sin(sp), s = Math.sin(a) * Math.sin(sp), w = Math.cos(sp); grow(q, unit([dd[0] * w + s0[0] * c + s1[0] * s, dd[1] * w + s0[1] * c + s1[1] * s, dd[2] * w + s0[2] * c + s1[2] * s]), len * r.range(0.72, 0.86), rad * 0.62, lv + 1, birth + 0.066); } };
    grow([0, y0, 0], [0, 1, 0], 0.72, 0.105, 0, 0); this.nl = L.length / 10; this.np = P.length / 8;
    this.limbs = instancedVao(ctx.g, [{ data: new Float32Array(L), stride: 10, parts: [4, 4, 2], divisor: 1 }]); this.petals = instancedVao(ctx.g, [{ data: new Float32Array(P), stride: 8, parts: [4, 4], divisor: 1 }]);
  }
  scene(f: Frame, u: Uniforms, cam: any) {
    const { gl } = this.ctx.g, t = f.t, p = Math.min(1, Math.max(0, f.prog)), g = 0.3 + 0.72 * Math.min(1, p * 2.1), a = 3.1 + 0.55 * Math.sin(this.ph) + t * 0.05, d = 2.15 + 0.75 * Math.min(1, p * 1.8) + 0.4 * Math.sin(t * 0.13), y = hill(0, 0), x = Math.sin(a) * d, z = Math.cos(a) * d; const ro: V3 = [x, Math.max(hill(x, z) + 0.35, y + 0.55 + 0.3 * Math.sin(t * 0.11 + this.ph)), z];
    this.sun = unit([-x * 0.9 + 0.8 * z * 0.4, 0.75 + 0.3 * Math.sin(this.ph), -z * 0.9 - 0.8 * x * 0.4]); u.uSun = this.sun; cam(ro, [0, y + 1.05 + 0.35 * Math.min(1, p * 2), 0], 0.06 * Math.sin(t * 0.15), 1.25, d * 0.38, { uBow: 0, uGrow: g }); this.meadow(u, 190000, 20000);
    this.inst('limb', u, gl.TRIANGLE_STRIP, 16, this.nl, this.limbs); this.inst('petal', { ...u, uFall: 0 }, gl.TRIANGLE_STRIP, 4, this.np, this.petals); if (g > 0.85) this.inst('petal', { ...u, uFall: 1 }, gl.TRIANGLE_STRIP, 4, Math.floor(this.np * 0.3), this.petals); this.inst('fly', { ...u, uMode: 0 }, gl.TRIANGLES, 12, 60);
  }
  dispose() { this.limbs.dispose(); this.petals.dispose(); }
}

/** Shells burst on the half-beat; every spark is a closed-form trajectory, so nothing is simulated. */
export class Fireworks extends Outdoor {
  constructor(ctx: Ctx, r: Rng) { super(ctx, r, 'night', ['spark']); }
  private b = 0; private spb = 0.48;
  scene(f: Frame, u: Uniforms, cam: any) {
    const { gl } = this.ctx.g, t = f.t; if (f.dt > 0 && this.b && f.beat > this.b) this.spb += (Math.min(1, Math.max(0.3, f.dt / (f.beat - this.b))) - this.spb) * 0.08; this.b = f.beat; const ro: V3 = [0.7 * Math.sin(t * 0.08 + this.ph), 0.34 + 0.12 * Math.sin(t * 0.13), -1.6 + 0.5 * Math.sin(t * 0.1)];
    cam(ro, [ro[0] * 0.3, 1.02, 3], 0.03 * Math.sin(t * 0.2), 1.3, 3.4, { uKind: 0, uSpb: this.spb }); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); const n = this.ctx.quality.heavy ? 900 : 350; for (const m of [1, 0]) this.inst('spark', { ...u, uMir: m, uPerB: n }, gl.TRIANGLE_STRIP, 20, 22 * n);
  }
}

/** Sky lanterns let go over a lake. */
export class Lanterns extends Outdoor {
  constructor(ctx: Ctx, r: Rng) { super(ctx, r, 'night', ['lantern']); }
  scene(f: Frame, u: Uniforms, cam: any) { const { gl } = this.ctx.g, t = f.t, ro: V3 = [0.8 * Math.sin(t * 0.06), 0.4 + 0.25 * Math.sin(t * 0.09 + this.ph) + 0.25, -0.8 + t * 0.03]; cam(ro, [0.6 * Math.sin(t * 0.07), ro[1] + 0.32 + 0.14 * Math.sin(t * 0.1), 4], 0.05 * Math.sin(t * 0.13), 1.2, 3, { uKind: 1, uSpb: 0.5 }); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); for (const m of [1, 0]) this.inst('lantern', { ...u, uMir: m }, gl.TRIANGLE_STRIP, 4, 3400); }
}

/** The rainbow road. */
export class Ride extends Outdoor {
  constructor(ctx: Ctx, r: Rng) { super(ctx, r, 'space', ['road']); }
  private track(s: number): V3 { return [2.6 * Math.sin(0.31 * s + 1) + 1.2 * Math.sin(0.73 * s), 1.9 * Math.sin(0.27 * s + 2) + 0.9 * Math.sin(0.61 * s + 0.5), s]; }
  scene(f: Frame, u: Uniforms, cam: any) {
    const { gl } = this.ctx.g, s = f.flow * 3.1 + this.ph * 40, c = this.track(s), a = this.track(s - 0.05), b = this.track(s + 0.05), T = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), cv = (a[0] + b[0] - 2 * c[0]) / 0.0025; const X0 = unit([-T[2], 0, 0].map((_, i) => { const Y = unit([cv * 0.9, 1, 0]); return [T[1] * Y[2] - T[2] * Y[1], T[2] * Y[0] - T[0] * Y[2], T[0] * Y[1] - T[1] * Y[0]][i]; }) as V3), Y0: V3 = [X0[1] * T[2] - X0[2] * T[1], X0[2] * T[0] - X0[0] * T[2], X0[0] * T[1] - X0[1] * T[0]];
    const w = Math.sin(0.13 * s + 0.7), k = Math.min(1, Math.max(0, (w * w - 0.2) / 0.6)), r = 1.9 * w * k * k * (3 - 2 * k), X = [0, 1, 2].map((i) => X0[i] * Math.cos(r) + Y0[i] * Math.sin(r)), Y = [X[1] * T[2] - X[2] * T[1], X[2] * T[0] - X[0] * T[2], X[0] * T[1] - X[1] * T[0]] as V3; const ro = [0, 1, 2].map((i) => c[i] + Y[i] * (0.62 + 0.08 * Math.sin(f.t * 0.4)) + X[i] * 0.16 * Math.sin(f.t * 0.3)) as V3, q = this.track(s + 3.2), ta = [0, 1, 2].map((i) => q[i] + Y[i] * 0.3) as V3;
    const fw = unit([ta[0] - ro[0], ta[1] - ro[1], ta[2] - ro[2]]), rx: V3 = unit([fw[1] * Y[2] - fw[2] * Y[1], fw[2] * Y[0] - fw[0] * Y[2], fw[0] * Y[1] - fw[1] * Y[0]]), up: V3 = [rx[1] * fw[2] - rx[2] * fw[1], rx[2] * fw[0] - rx[0] * fw[2], rx[0] * fw[1] - rx[1] * fw[0]]; const F = unit([0, 1, 2].map((i) => fw[i] + rx[i] * LEAN[0] * 0.38 + up[i] * LEAN[1] * 0.26) as V3);
    const R: V3 = unit([F[1] * up[2] - F[2] * up[1], F[2] * up[0] - F[0] * up[2], F[0] * up[1] - F[1] * up[0]]), U2: V3 = [R[1] * F[2] - R[2] * F[1], R[2] * F[0] - R[0] * F[2], R[0] * F[1] - R[1] * F[0]]; cam(ro, ta, 0, 0.85 - 0.1 * f.kick, 1.2, { uCam: [...R, ...U2, ...F], uS0: s });
    this.inst('road', { ...u, uPart: 0 }, gl.TRIANGLE_STRIP, 900, 1); gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); this.inst('road', { ...u, uPart: 2 }, gl.TRIANGLE_STRIP, 4, 420); this.inst('road', { ...u, uPart: 1 }, gl.TRIANGLE_STRIP, 130, 15); gl.depthMask(true);
  }
}

/** A shoal: bait ball or river, every fish on rails that only look like freedom. */
export class Shoal extends Outdoor {
  private mode: number;
  constructor(ctx: Ctx, r: Rng, only?: string) { super(ctx, r, 'deep', ['fish']); this.mode = only ? +only : r.int(0, 1); }
  scene(f: Frame, u: Uniforms, cam: any) { const { gl } = this.ctx.g, t = f.t, a = this.ph + t * 0.1, d = (this.mode ? 2.7 : 2.8) + 0.55 * Math.sin(t * 0.17 + this.ph), e = -0.12 + 0.35 * Math.sin(t * 0.13); cam([d * Math.sin(a) * Math.cos(e), d * Math.sin(e), -d * Math.cos(a) * Math.cos(e)], [0, 0.05, 0], 0.15 * Math.sin(t * 0.11), 1.4, d * 0.35, { uMode: this.mode }); this.inst('fish', u, gl.TRIANGLE_STRIP, 18, 3600); }
}
