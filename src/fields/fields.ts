/** GPU simulations. Each one is a dish of something alive that any scene can wear as skin, light or landscape. */
import { PingPong, type G, type Program, type Target, type TexVal, type Uniforms } from '../core/gl';
import type { Ctx, FieldInst, Frame } from '../core/types';
import type { Rng } from '../core/rng';

abstract class Base implements FieldInst {
  protected out: Target; protected frame = 0; private booted = false; private warm: number;
  constructor(protected g: G, readonly id: string, protected progs: Program[], outSize: number, warm: number) {
    this.out = g.target(outSize, outSize, { wrap: 'repeat', mips: true });
    this.warm = warm;
  }
  get tex(): TexVal { return this.out.tex; }
  private compiled() { return this.progs.every((p) => p.ready()); }
  ready() { return this.compiled() && this.booted && this.warm <= 0; }
  step(f: Frame, base: Uniforms) {
    if (!this.compiled()) return;
    if (!this.booted) { this.init(f, base); this.booted = true; }
    if (this.warm > 0) { for (let i = 0; i < this.burst && this.warm > 0; i++, this.warm--) { this.frame++; this.tick(f, base); } }
    else for (let i = 0; i < Math.min(f.steps, 3); i++) { this.frame++; this.tick(f, base); }
    this.publish(f, base);
    this.out.genMips();
  }
  /** warm-up ticks per frame, scaled so preparing a shot never steals a frame from the one on stage */
  private get burst() { return ({ physarum: 2, fluid: 4, smoothlife: 3, rd: 6 } as Record<string, number>)[this.id] ?? 10; }
  protected abstract init(f: Frame, base: Uniforms): void;
  protected abstract tick(f: Frame, base: Uniforms): void;
  protected abstract publish(f: Frame, base: Uniforms): void;
  dispose() { this.out.dispose(); }
}

interface SimpleSpec {
  size: number; step: string; out: string; outSize?: number; warm: number; substeps?: number; every?: number;
  fmt: 'rgba32f' | 'rgba16f' | 'rg32f'; filter: 'linear' | 'nearest'; mips?: boolean; k: number[]; k2: number[];
}
/** Single-state simulations: one step shader, one publish shader. */
class Simple extends Base {
  private s: PingPong; private pStep: Program; private pOut: Program;
  constructor(g: G, id: string, private spec: SimpleSpec) {
    const byHand = spec.filter === 'linear' && spec.fmt.endsWith('32f') && !g.floatLinear, defs: Record<string, number> = byHand ? { NO_FLOAT_LINEAR: 1 } : {};
    const a = g.program(spec.step, 'quad', defs), b = g.program(spec.out, 'quad', defs);
    super(g, id, [a, b], spec.outSize ?? 1024, spec.warm);
    this.pStep = a; this.pOut = b;
    this.s = new PingPong(g, spec.size, spec.size, { fmt: spec.fmt, filter: byHand ? 'nearest' : spec.filter, wrap: 'repeat', mips: spec.mips });
  }
  private run(base: Uniforms, init: number, gate: number) {
    this.g.pass(this.pStep, this.s.write, { ...base, uState: this.s.read.tex, uFrame: this.frame, uInit: init, uK: this.spec.k, uK2: this.spec.every ? [gate, ...this.spec.k2.slice(1)] : this.spec.k2 });
    this.s.swap();
    if (this.spec.mips) this.s.read.genMips();
  }
  protected init(_f: Frame, base: Uniforms) { this.run(base, 1, 0); }
  protected tick(_f: Frame, base: Uniforms) {
    const n = this.spec.substeps ?? 1;
    for (let i = 0; i < n; i++) this.run(base, 0, this.spec.every ? +(this.frame % this.spec.every === 0) : 1);
  }
  protected publish(_f: Frame, base: Uniforms) { this.g.pass(this.pOut, this.out, { ...base, uState: this.s.read.tex, uFrame: this.frame, uInit: 0 }); }
  dispose() { super.dispose(); this.s.dispose(); }
}

class Physarum extends Base {
  private ag: PingPong; private tr: PingPong; private p: Record<'agent' | 'dep' | 'trail' | 'out', Program>;
  private k: number[]; private k2: number[]; private n: number;
  constructor(g: G, r: Rng, n: number) {
    const p = { agent: g.program('phys_agent'), dep: g.program('phys_dep_f', 'phys_dep_v'), trail: g.program('phys_trail'), out: g.program('phys_out') };
    super(g, 'physarum', Object.values(p), 1024, 160);
    this.p = p; this.n = n;
    this.ag = new PingPong(g, n, n, { fmt: 'rgba32f', filter: 'nearest' });
    this.tr = new PingPong(g, 1024, 1024, { fmt: 'rgba16f', wrap: 'repeat' });
    const presets = [[0.4, 0.012, 0.35, 0.0011], [0.8, 0.02, 0.6, 0.0013], [0.35, 0.035, 0.25, 0.0014], [1.3, 0.018, 0.9, 0.0012], [0.55, 0.008, 0.8, 0.0009]];
    this.k = r.pick(presets).map((x) => x * r.range(0.85, 1.2));
    this.k2 = [r.range(-0.6, 1.4), r.range(-0.5, 2), r.range(-0.4, 1), 0];
  }
  private agents(f: Frame, base: Uniforms, init: number) {
    this.g.pass(this.p.agent, this.ag.write, { ...base, uState: this.ag.read.tex, uTrail: this.tr.read.tex, uFrame: this.frame, uInit: init, uK: this.k, uK2: this.k2, uKick: f.kick });
    this.ag.swap();
  }
  protected init(f: Frame, base: Uniforms) { this.agents(f, base, 1); }
  protected tick(f: Frame, base: Uniforms) {
    const { gl } = this.g;
    this.agents(f, base, 0);
    this.g.bindTarget(this.tr.read);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    this.p.dep.use({ uState: this.ag.read.tex, uDep: 0.35 * (1048576 / (this.n * this.n)) });
    gl.drawArrays(gl.POINTS, 0, this.n * this.n);
    gl.disable(gl.BLEND);
    this.g.pass(this.p.trail, this.tr.write, { ...base, uState: this.tr.read.tex, uInit: 0, uK: [0.9, 0, 0, 0] });
    this.tr.swap();
  }
  protected publish(_f: Frame, base: Uniforms) { this.g.pass(this.p.out, this.out, { ...base, uState: this.tr.read.tex, uInit: 0, uK: [0, 0.11, 0, 0] }); }
  dispose() { super.dispose(); this.ag.dispose(); this.tr.dispose(); }
}

class Fluid extends Base {
  private v: PingPong; private pr: PingPong; private dye: PingPong; private div: Target;
  private p: Record<'vel' | 'div' | 'jac' | 'grad' | 'dye' | 'out', Program>; private k: number[];
  constructor(g: G, r: Rng) {
    const p = { vel: g.program('fluid_vel'), div: g.program('fluid_div'), jac: g.program('fluid_jac'), grad: g.program('fluid_grad'), dye: g.program('fluid_dye'), out: g.program('fluid_out') };
    super(g, 'fluid', Object.values(p), 1024, 120);
    this.p = p;
    const o = { fmt: 'rgba16f', wrap: 'repeat' } as const;
    this.v = new PingPong(g, 384, 384, o); this.pr = new PingPong(g, 384, 384, { fmt: 'r16f', wrap: 'repeat' });
    this.div = g.target(384, 384, { fmt: 'r16f', wrap: 'repeat' }); this.dye = new PingPong(g, 1024, 1024, o);
    this.k = [r.range(1, 3.5), r.range(0.7, 1.4), r.range(-0.03, 0.09), 0];
  }
  protected init(_f: Frame, base: Uniforms) {
    this.g.pass(this.p.dye, this.dye.write, { ...base, uInit: 1, uState: this.dye.read.tex, uVel: this.v.read.tex, uDt: 0 }); this.dye.swap();
  }
  protected tick(_f: Frame, base: Uniforms) {
    const g = this.g, uDt = 1 / 60, c = { ...base, uInit: 0, uFrame: this.frame, uDt, uK: this.k };
    g.pass(this.p.vel, this.v.write, { ...c, uState: this.v.read.tex, uDye: this.dye.read.tex }); this.v.swap();
    g.pass(this.p.div, this.div, { uState: this.v.read.tex });
    for (let i = 0; i < 18; i++) { g.pass(this.p.jac, this.pr.write, { uState: this.pr.read.tex, uDiv: this.div.tex }); this.pr.swap(); }
    g.pass(this.p.grad, this.v.write, { uState: this.v.read.tex, uPrs: this.pr.read.tex }); this.v.swap();
    g.pass(this.p.dye, this.dye.write, { ...c, uState: this.dye.read.tex, uVel: this.v.read.tex }); this.dye.swap();
  }
  protected publish(_f: Frame, base: Uniforms) { this.g.pass(this.p.out, this.out, { ...base, uState: this.dye.read.tex, uInit: 0 }); }
  dispose() { super.dispose(); this.v.dispose(); this.pr.dispose(); this.dye.dispose(); this.div.dispose(); }
}

const bits = (s: string) => [...s].reduce((m, c) => m | (1 << +c), 0);
const GS: Record<string, [number, number]> = {
  coral: [0.0545, 0.062], mitosis: [0.0367, 0.0649], maze: [0.029, 0.057], holes: [0.039, 0.058],
  chaos: [0.026, 0.051], worms: [0.058, 0.065], uskate: [0.062, 0.0609], pulses: [0.025, 0.06], waves: [0.014, 0.045],
};

export const FIELD_IDS = ['rd', 'cyclic', 'life', 'wolfram', 'smoothlife', 'turing', 'wave', 'physarum', 'fluid'] as const;
export type FieldId = (typeof FIELD_IDS)[number];
/** gpu cost class */
export const FIELD_COST: Record<FieldId, number> = { rd: 1, cyclic: 1, life: 0.3, wolfram: 0.3, smoothlife: 1.5, turing: 0.7, wave: 0.4, physarum: 1.2, fluid: 0.8 };

export function makeField(id: FieldId, ctx: Ctx, r: Rng): FieldInst {
  const g = ctx.g;
  switch (id) {
    case 'rd': {
      const a = GS[r.pick(Object.keys(GS))], b = GS[r.pick(Object.keys(GS))];
      return new Simple(g, id, { size: 512, step: 'rd_step', out: 'rd_out', warm: 230, substeps: 8, fmt: 'rg32f', filter: 'linear', k: [...a, ...b], k2: [r.chance(0.5) ? r.range(0.02, 0.12) : 0, 1, 0, 0] });
    }
    case 'cyclic': {
      const [k, every] = r.pick([[[3, 5, 8, 0], 2], [[1, 1, 14, 1], 1], [[1, 3, 4, 0], 5], [[2, 5, 8, 0], 2], [[2, 2, 6, 1], 4], [[3, 4, 5, 0], 6], [[1, 1, 15, 1], 1]] as [number[], number][]);
      return new Simple(g, id, { size: 512, step: 'cca_step', out: 'cca_out', warm: 200, every, fmt: 'rgba16f', filter: 'linear', k, k2: [1, 0, 0, 0] });
    }
    case 'life': {
      // B/S/generations
      const [b, s, n, dens, every] = r.pick([
        ['3', '23', 2, 0.35, 3], ['36', '23', 2, 0.35, 3], ['2', '', 3, 0.1, 3], ['2', '345', 4, 0.2, 3],
        ['3', '012345678', 2, 0.03, 4], ['3678', '34678', 2, 0.5, 3], ['34', '12', 3, 0.25, 4], ['35678', '5678', 2, 0.55, 3], ['1357', '1357', 2, 0.02, 6], ['368', '245', 2, 0.35, 3],
      ] as [string, string, number, number, number][]);
      return new Simple(g, id, { size: r.pick([128, 192, 256]), step: 'life_step', out: 'life_out', outSize: 1024, warm: 90, every, fmt: 'rgba16f', filter: 'nearest', k: [bits(b), bits(s), n, -1], k2: [1, dens, 0.955, 0] });
    }
    case 'wolfram':
      return new Simple(g, id, { size: 256, step: 'life_step', out: 'life_out', outSize: 1024, warm: 270, every: 1, fmt: 'rgba16f', filter: 'nearest', k: [0, 0, 2, r.pick([30, 110, 90, 45, 73, 105, 150, 54, 106, 60])], k2: [1, 0.5, 1, 0] });
    case 'smoothlife':
      return new Simple(g, id, { size: 320, step: 'smooth_step', out: 'smooth_out', warm: 70, fmt: 'rgba16f', filter: 'linear', k: r.pick([[0.278, 0.365, 0.267, 0.445], [0.257, 0.336, 0.365, 0.549], [0.278, 0.365, 0.267, 0.445]]), k2: [1, r.range(0.1, 0.2), 11, 0] });
    case 'turing':
      return new Simple(g, id, { size: 512, step: 'turing_step', out: 'turing_out', warm: 120, fmt: 'rgba16f', filter: 'linear', mips: true, k: [r.range(0, 0.6), r.range(0.8, 1.3), 0, r.range(0, 0.8)], k2: [r.range(-1.5, 1.5), r.range(0.3, 1.6), 0, 0] });
    case 'wave':
      return new Simple(g, id, { size: 512, step: 'wave_step', out: 'wave_out', warm: 200, substeps: 3, fmt: 'rgba32f', filter: 'linear', k: [0.45, r.range(0.9965, 0.9985), r.range(0.5, 2), r.pick([1, 2, 3])], k2: [0, 0, 0, 0] });
    case 'physarum': return new Physarum(g, r, ctx.quality.heavy ? 1024 : 512);
    case 'fluid': return new Fluid(g, r);
  }
}
