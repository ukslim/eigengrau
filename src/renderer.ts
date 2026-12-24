import type { G, Program, Target, TexVal, Uniforms } from './core/gl';
import type { Stereo } from './core/stereo';
import { titleTexture, type TitleTex } from './core/text';
import type { Frame } from './core/types';
import { stage, type Stageable } from './director';

/** One HDR stage in, one finished picture out: bloom, streaks, grading, title card, ripples, and resolution scaling. */
export class Renderer {
  fade = 0; /** where the finished picture goes: the canvas unless filming */ sink: Target | null = null; private calm: boolean; readonly stereo?: Stereo; private manual: boolean;
  private bloom: Target[] = []; private streak: [Target, Target] | null = null; private p: Record<'down' | 'up' | 'streak' | 'final', Program> & { stereo?: Program }; readonly spec: TexVal;
  rs = 1; gpuMs = 0; private queries: WebGLQuery[] = []; private slow = 0; private fast = 0; private wait = 2; private raised = 0; readonly rip = new Float32Array(32).fill(9); private rn = 0; private title: (TitleTex & { t: number; seed: number }) | null = null;
  constructor(readonly g: G, o: { calm?: boolean; manual?: boolean; stereo?: Stereo } = {}) { this.stereo = o.stereo; this.calm = !!o.calm; this.manual = !!o.manual; this.p = { down: g.program('down'), up: g.program('up'), streak: g.program('streak'), final: g.program('final'), ...(o.stereo ? { stereo: g.program('stereo') } : {}) }; this.spec = { tex: g.texture2D(256, 1, g.gl.R32F, g.gl.RED, g.gl.FLOAT, new Float32Array(256), g.floatLinear, false) }; }
  showTitle(a: string, b: string) { if (this.title) this.g.gl.deleteTexture(this.title.tex.tex); this.title = { ...titleTexture(this.g, a, b), t: 0, seed: Math.random() * 50 }; }
  ripple(x: number, y: number, hue: number) { this.rip.set([x, y, 0, hue], (this.rn++ % 8) * 4); }
  uploadSpectrum(s: Float32Array) { const { gl } = this.g; gl.bindTexture(gl.TEXTURE_2D, this.spec.tex); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 256, 1, gl.RED, gl.FLOAT, s); }
  private size(w: number, h: number) {
    const k = Math.max(1, h / 1440); w = Math.round(w / k); h = Math.round(h / k); // glow is as wide on film as on screen
    if (this.bloom[0]?.w === w >> 1 && this.bloom[0]?.h === h >> 1) return; this.bloom.forEach((t) => t.dispose()); this.streak?.forEach((t) => t.dispose()); this.bloom = [];
    for (let i = 1; i <= 7 && h >> i > 4; i++) this.bloom.push(this.g.target(w >> i, h >> i, { fmt: 'rgb10' }), this.g.target(w >> i, h >> i, { fmt: 'rgb10' })); this.streak = [this.g.target(w >> 3, h >> 3, { fmt: 'rgb10' }), this.g.target(w >> 3, h >> 3, { fmt: 'rgb10' })];
  }
  frame(d: Stageable, f: Frame) {
    const { g, stereo } = this, { gl, canvas } = g, W = canvas.width, H = canvas.height, [w, h] = stereo ? stereo.size(W, H) : [W, H]; this.size(w, h); this.poll(f.dt); const T = g.timer, qy = T && !this.manual && this.queries.length < 4 ? gl.createQuery() : null; if (qy) gl.beginQuery(T.TIME_ELAPSED_EXT, qy);
    const eyes = stereo?.eyes(w, h) ?? [0], { outs, lead, pulse } = stage(g, d, f, w, h, this.rs, eyes), u = { ...lead.uniforms(f), uRes: [w, h] };
    const ti = this.title; let ta = 0; if (ti) { ti.t += f.dt; ta = Math.min(1, Math.max(0, (ti.t - 0.6) / 2.2)) * Math.min(1, Math.max(0, (10.5 - ti.t) / 2.5)); } const tw = Math.min(0.72, (h * 1.25) / w), th = ti ? (tw * w) / h / ti.aspect : 0, tz = 0.3 - 0.8 * ta * ta * (3 - 2 * ta);
    const done = eyes.map((e, i) => { const dst = stereo ? g.acquire(w, h) : this.sink; this.finish(outs[i], dst, { ...u, uEye: e, uCrt: lead.spec.crt, uFlash: this.calm ? 0 : pulse * 0.1, uCa: 0.006 + (this.calm ? 0 : 0.012 * pulse), uTitle: ti?.tex ?? g.black, uTitleAmt: ta, uTitleSeed: ti?.seed ?? 0, uTitleBox: [0.5 - tw / 2 + (e * tz * h) / w / 2, 0.1, tw, th] }); return dst; }); // the title comes forward as it forms, to float a little in front of the screen
    for (let i = 2; i < 32; i += 4) this.rip[i] += f.dt; outs.forEach((t) => g.release(t));
    if (stereo) { g.pass(this.p.stereo!, this.sink, { uX: done[0]!.tex, uY: done[1]!.tex, uMode: stereo.mode, uGap: stereo.gap }); done.forEach((t) => g.release(t!)); }
    if (qy) { gl.endQuery(T.TIME_ELAPSED_EXT); this.queries.push(qy); }
  }
  /** Bloom, streaks and grading for one picture. */
  private finish(out: Target, dst: Target | null, u: Uniforms) {
    const { g } = this, n = this.bloom.length / 2;
    for (let i = 0; i < n; i++) g.pass(this.p.down, this.bloom[i * 2], { uX: i ? this.bloom[i * 2 - 2].tex : out.tex, uThr: i ? 0 : 0.75 });
    let prev = this.bloom[(n - 1) * 2]; for (let i = n - 2; i >= 0; i--) { g.pass(this.p.up, this.bloom[i * 2 + 1], { uX: prev.tex, uY: this.bloom[i * 2].tex, uR: 1.1, uSpread: 0.95 }); prev = this.bloom[i * 2 + 1]; }
    const [s0, s1] = this.streak!; g.pass(this.p.streak, s0, { uX: this.bloom[4].tex, uStep: 1.5 }); g.pass(this.p.streak, s1, { uX: s0.tex, uStep: 7 }); g.pass(this.p.streak, s0, { uX: s1.tex, uStep: 22 });
    g.pass(this.p.final, dst, { ...u, uX: out.tex, uBloom: prev.tex, uLow: this.bloom[(n - 1) * 2].tex, uStreak: s0.tex, uStreakAmt: 0.05, uBloomAmt: 1, uGrain: 0.022, uSharp: 0.55, uFade: Math.min(1, this.fade), uRip: this.rip });
  }
  /** Resolution scaling: back off when frames are missed, creep up again when they are not. */
  private poll(dt: number) {
    if (this.manual) return; const { gl } = this.g, T = this.g.timer; let ms = 0;
    while (this.queries.length && gl.getQueryParameter(this.queries[0], gl.QUERY_RESULT_AVAILABLE)) { const x = this.queries.shift()!; if (!gl.getParameter(T.GPU_DISJOINT_EXT)) ms = gl.getQueryParameter(x, gl.QUERY_RESULT) / 1e6; gl.deleteQuery(x); }
    if (ms) this.gpuMs += (ms - this.gpuMs) * 0.2;
    // Frames actually missed are the signal; GPU time alone misleads because idle GPUs clock down.
    const miss = dt > 0.0205 && dt < 0.2; this.slow = Math.max(0, this.slow + (miss ? 1 : -0.12)); this.fast = miss ? 0 : this.fast + dt;
    if (this.slow > 7 && this.rs > 0.4) { this.rs = Math.max(0.4, this.rs * 0.82); this.slow = 0; this.fast = 0; if (performance.now() - this.raised < 4000) this.wait = Math.min(40, this.wait * 2); }
    else if (this.fast > this.wait && this.rs < 1) { this.rs = Math.min(1, this.rs * 1.15); this.fast = 0; this.raised = performance.now(); if (this.rs === 1) this.wait = 2; }
  }
}
