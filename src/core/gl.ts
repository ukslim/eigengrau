/** Thin WebGL2 layer: async programs with reflected uniforms, render targets, a target pool. */
import { buildSource } from './shaders';

export type TexVal = { tex: WebGLTexture; target?: number };
export type UVal = number | readonly number[] | Float32Array | TexVal | null | undefined;
export type Uniforms = Record<string, UVal>;

export type Fmt = 'rgba16f' | 'rgba32f' | 'rg32f' | 'r32f' | 'rg16f' | 'r16f' | 'rgba8' | 'r8ui' | 'rgb10';
export interface TargetOpts {
  fmt?: Fmt; count?: number; filter?: 'linear' | 'nearest'; wrap?: 'repeat' | 'clamp' | 'mirror'; mips?: boolean;
}

/** Resolution scaling cannot thin out particles or grass, so weaker GPUs start with fewer. iPads hide behind the same renderer name as a Mac: ask about touch too. */
export function strongGpu(gl: WebGL2RenderingContext) {
  const card = String(gl.getExtension('WEBGL_debug_renderer_info') ? gl.getParameter(0x9246) : '');
  return !/Intel|Mali|Adreno|PowerVR|SwiftShader/i.test(card) && !matchMedia('(pointer: coarse)').matches;
}

export class G {
  readonly gl: WebGL2RenderingContext;
  parallel: { COMPLETION_STATUS_KHR: number } | null;
  readonly timer: any;
  readonly vao: WebGLVertexArrayObject;
  readonly noise3: TexVal;
  readonly black: TexVal;
  readonly blue: TexVal;
  readonly floatLinear: boolean;
  /** compiled into every program: STEREO when there are two eyes */ defines: Record<string, number> = {}; private room = 14;
  private programs = new Map<string, Program>();
  private pool: Target[] = [];

  constructor(readonly canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl2', {
      alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false,
    });
    if (!gl) throw new Error('This demo needs WebGL2.');
    this.gl = gl;
    if ('drawingBufferColorSpace' in gl && matchMedia('(color-gamut: p3)').matches) gl.drawingBufferColorSpace = 'display-p3'; // same numbers, wider primaries
    if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('This demo needs float render targets (EXT_color_buffer_float).');
    this.floatLinear = !!gl.getExtension('OES_texture_float_linear');
    gl.getExtension('EXT_float_blend');
    this.parallel = gl.getExtension('KHR_parallel_shader_compile');
    this.timer = gl.getExtension('EXT_disjoint_timer_query_webgl2');
    this.vao = gl.createVertexArray()!;
    gl.bindVertexArray(this.vao);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    this.noise3 = this.makeNoise3(64);
    this.blue = this.makeBlueNoise(64);
    this.black = { tex: this.texture2D(1, 1, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)) };
  }

  texture2D(w: number, h: number, internal: number, format: number, type: number, data: ArrayBufferView | null, linear = true, repeat = true) {
    const { gl } = this;
    const tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, internal, w, h, 0, format, type, data);
    const f = linear ? gl.LINEAR : gl.NEAREST, r = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, f);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, r);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, r);
    return tex;
  }

  private makeNoise3(n: number): TexVal {
    const { gl } = this;
    const d = new Uint8Array(n * n * n * 4);
    let s = 0x12345678;
    for (let i = 0; i < d.length; i++) { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; d[i] = s & 255; }
    const tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_3D, tex);
    gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA8, n, n, n, 0, gl.RGBA, gl.UNSIGNED_BYTE, d);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    for (const w of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_3D, w, gl.REPEAT);
    return { tex, target: gl.TEXTURE_3D };
  }

  /** Approximate blue noise: high-pass filter white noise and re-rank, three times over. */
  private makeBlueNoise(n: number): TexVal {
    const N = n * n;
    let v = new Float32Array(N);
    let s = 0x9e3779b9;
    for (let i = 0; i < N; i++) { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; v[i] = (s >>> 0) / 4294967296; }
    for (let pass = 0; pass < 4; pass++) {
      const o = new Float32Array(N);
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        let a = 0, w = 0;
        for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) {
          const g = Math.exp(-(i * i + j * j) / 2.5);
          a += g * v[((y + j + n) % n) * n + ((x + i + n) % n)]; w += g;
        }
        o[y * n + x] = v[y * n + x] - a / w;
      }
      const idx = Array.from(o.keys()).sort((p, q) => o[p] - o[q]);
      idx.forEach((id, r) => { v[id] = r / N; });
    }
    const d = new Uint8Array(N * 4);
    for (let i = 0; i < N; i++) for (let c = 0; c < 4; c++) d[i * 4 + c] = v[(i + c * 1237) % N] * 256;
    const { gl } = this;
    return { tex: this.texture2D(n, n, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, d, false, true) };
  }

  /** Programs are cached by name+defines; compilation is kicked off immediately and polled later. */
  program(frag: string, vert = 'quad', defines: Record<string, string | number> = {}): Program {
    defines = { ...this.defines, ...defines }; const key = `${vert}|${frag}|${JSON.stringify(defines)}`;
    let p = this.programs.get(key);
    if (!p) { p = new Program(this, key, buildSource(vert, defines), buildSource(frag, defines)); this.programs.set(key, p); }
    return p;
  }

  target(w: number, h: number, opts: TargetOpts = {}) { return new Target(this, w, h, opts); }

  /** Two eyes, set before any program is asked for. */
  stereo() { this.defines = { STEREO: 1 }; this.room = 24; }
  /** Borrow a transient rgba16f screen target. With count 2, depth goes in the second texture. */
  acquire(w: number, h: number, count = 1): Target {
    const i = this.pool.findIndex((t) => t.w === w && t.h === h && t.texs.length === count);
    if (i >= 0) return this.pool.splice(i, 1)[0];
    return new Target(this, w, h, { count });
  }
  release(t: Target) {
    this.pool.push(t);
    while (this.pool.length > this.room) this.pool.shift()!.dispose();
  }

  bindTarget(t: Target | null) {
    const { gl } = this;
    gl.bindFramebuffer(gl.FRAMEBUFFER, t ? t.fbo : null);
    if (t) gl.viewport(0, 0, t.w, t.h); else gl.viewport(0, 0, this.canvas.width, this.canvas.height);
  }

  /** Fullscreen pass. */
  pass(p: Program, dst: Target | null, u: Uniforms) {
    const { gl } = this;
    this.bindTarget(dst);
    gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
    gl.bindVertexArray(this.vao);
    p.use(u);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}

export class Program {
  readonly prog: WebGLProgram;
  private vs: WebGLShader; private fs: WebGLShader;
  private linked = false; failed = false;
  private uni = new Map<string, { loc: WebGLUniformLocation; type: number; size: number; unit: number }>();

  constructor(private g: G, readonly name: string, vsrc: string, fsrc: string) {
    const { gl } = g;
    const mk = (type: number, src: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); return s; };
    this.vs = mk(gl.VERTEX_SHADER, vsrc); this.fs = mk(gl.FRAGMENT_SHADER, fsrc);
    this.prog = gl.createProgram()!;
    gl.attachShader(this.prog, this.vs); gl.attachShader(this.prog, this.fs);
    gl.linkProgram(this.prog);
  }

  /** Non-blocking readiness poll. */
  ready(): boolean {
    if (this.linked || this.failed) return true;
    const { gl, parallel } = this.g;
    if (parallel && !gl.getProgramParameter(this.prog, parallel.COMPLETION_STATUS_KHR)) return false;
    this.finish();
    return true;
  }

  private finish() {
    const { gl } = this.g;
    if (!gl.getProgramParameter(this.prog, gl.LINK_STATUS)) {
      this.failed = true;
      for (const s of [this.vs, this.fs]) {
        const log = gl.getShaderInfoLog(s);
        if (log) {
          const lines = gl.getShaderSource(s)!.split('\n');
          const ctx = [...log.matchAll(/ERROR: \d+:(\d+)/g)].slice(0, 6).map((m) => `${m[1]}: ${lines[+m[1] - 1]}`).join('\n');
          console.error(`[shader ${this.name}]\n${log}\n${ctx}`);
        }
      }
      console.error(`[link ${this.name}] ${gl.getProgramInfoLog(this.prog)}`);
      return;
    }
    const n = gl.getProgramParameter(this.prog, gl.ACTIVE_UNIFORMS);
    let unit = 0;
    for (let i = 0; i < n; i++) {
      const a = gl.getActiveUniform(this.prog, i)!;
      const loc = gl.getUniformLocation(this.prog, a.name);
      if (!loc) continue;
      const isTex = [gl.SAMPLER_2D, gl.SAMPLER_3D, gl.UNSIGNED_INT_SAMPLER_2D, gl.INT_SAMPLER_2D].includes(a.type as 35678);
      this.uni.set(a.name.replace(/\[0\]$/, ''), { loc, type: a.type, size: a.size, unit: isTex ? unit++ : -1 });
    }
    this.linked = true;
  }

  use(u: Uniforms = {}) {
    if (!this.linked && !this.failed) this.finish();
    const { gl } = this.g;
    gl.useProgram(this.prog);
    this.set(u);
  }

  set(u: Uniforms) {
    const { gl } = this.g;
    for (const k in u) {
      const e = this.uni.get(k); const v = u[k];
      if (!e || v == null) continue;
      if (e.unit >= 0) {
        const t = v as TexVal;
        gl.activeTexture(gl.TEXTURE0 + e.unit);
        gl.bindTexture(t.target ?? gl.TEXTURE_2D, t.tex);
        gl.uniform1i(e.loc, e.unit);
        continue;
      }
      switch (e.type) {
        case gl.FLOAT: if (typeof v === 'number') gl.uniform1f(e.loc, v); else gl.uniform1fv(e.loc, v as number[]); break;
        case gl.INT: case gl.BOOL: gl.uniform1i(e.loc, v as number); break;
        case gl.UNSIGNED_INT: gl.uniform1ui(e.loc, v as number); break;
        case gl.FLOAT_VEC2: gl.uniform2fv(e.loc, v as number[]); break;
        case gl.FLOAT_VEC3: gl.uniform3fv(e.loc, v as number[]); break;
        case gl.FLOAT_VEC4: gl.uniform4fv(e.loc, v as number[]); break;
        case gl.INT_VEC2: gl.uniform2iv(e.loc, v as number[]); break;
        case gl.FLOAT_MAT3: gl.uniformMatrix3fv(e.loc, false, v as number[]); break;
        case gl.FLOAT_MAT4: gl.uniformMatrix4fv(e.loc, false, v as number[]); break;
        default: console.warn('uniform type?', k, e.type);
      }
    }
  }
}

export class Target {
  readonly fbo: WebGLFramebuffer; readonly texs: WebGLTexture[] = [];
  constructor(private g: G, readonly w: number, readonly h: number, readonly opts: TargetOpts = {}) {
    const { gl } = g;
    const F: Record<Fmt, [number, number, number]> = {
      rgba16f: [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT], rgba32f: [gl.RGBA32F, gl.RGBA, gl.FLOAT],
      rg32f: [gl.RG32F, gl.RG, gl.FLOAT], r32f: [gl.R32F, gl.RED, gl.FLOAT],
      rg16f: [gl.RG16F, gl.RG, gl.HALF_FLOAT], r16f: [gl.R16F, gl.RED, gl.HALF_FLOAT],
      rgba8: [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE], r8ui: [gl.R8UI, gl.RED_INTEGER, gl.UNSIGNED_BYTE],
      rgb10: [gl.R11F_G11F_B10F, gl.RGB, gl.HALF_FLOAT],
    };
    const [i, f, t] = F[opts.fmt ?? 'rgba16f'];
    this.fbo = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    const n = opts.count ?? 1, linear = (opts.filter ?? 'linear') === 'linear';
    for (let k = 0; k < n; k++) {
      const tex = g.texture2D(w, h, i, f, t, null, linear, (opts.wrap ?? 'clamp') === 'repeat');
      if (opts.wrap === 'mirror') {
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT);
      }
      if (opts.mips) { gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); }
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + k, gl.TEXTURE_2D, tex, 0);
      this.texs.push(tex);
    }
    if (n > 1) gl.drawBuffers(this.texs.map((_, k) => gl.COLOR_ATTACHMENT0 + k));
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
  }
  get tex(): TexVal { return { tex: this.texs[0] }; }
  at(i: number): TexVal { return { tex: this.texs[i] }; }
  genMips() { const { gl } = this.g; gl.bindTexture(gl.TEXTURE_2D, this.texs[0]); gl.generateMipmap(gl.TEXTURE_2D); }
  clear(r = 0, g = 0, b = 0, a = 0) {
    const { gl } = this.g;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo); gl.clearColor(r, g, b, a); gl.clear(gl.COLOR_BUFFER_BIT);
  }
  /** Average down into a smaller target. */
  shrink(dst: Target) { blit(this.g.gl, this.fbo, this.w, this.h, dst, Math.min(this.texs.length, dst.texs.length), this.g.gl.LINEAR); }
  dispose() { const { gl } = this.g; gl.deleteFramebuffer(this.fbo); this.texs.forEach((t) => gl.deleteTexture(t)); }
}

/** Copies `n` textures from a framebuffer, one at a time: a blit reads one but writes to every one that is enabled. */
function blit(gl: WebGL2RenderingContext, src: WebGLFramebuffer, w: number, h: number, dst: Target, n: number, filter: number) {
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, src); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, dst.fbo); const all = dst.texs.map((_, k) => gl.COLOR_ATTACHMENT0 + k), many = all.length > 1;
  for (let i = 0; i < n; i++) { if (many) { gl.readBuffer(all[i]); gl.drawBuffers(all.map((a, k) => (k === i ? a : gl.NONE))); } gl.blitFramebuffer(0, 0, w, h, 0, 0, dst.w, dst.h, gl.COLOR_BUFFER_BIT, filter); }
  if (many) { gl.readBuffer(all[0]); gl.drawBuffers(all); }
}

export class PingPong {
  read: Target; write: Target;
  constructor(g: G, readonly w: number, readonly h: number, opts: TargetOpts = {}) { this.read = g.target(w, h, opts); this.write = g.target(w, h, opts); }
  swap() { [this.read, this.write] = [this.write, this.read]; }
  dispose() { this.read.dispose(); this.write.dispose(); }
}

/** Multisampled HDR framebuffer with depth, for real geometry. Resolves into a Target. */
export class MsaaTarget {
  private fbo: WebGLFramebuffer; private color: WebGLRenderbuffer; private second?: WebGLRenderbuffer; private depth: WebGLRenderbuffer;
  constructor(private g: G, readonly w: number, readonly h: number, readonly count = 1) {
    const { gl } = g;
    const s = Math.min(4, gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES)?.[0] ?? 0);
    this.fbo = gl.createFramebuffer()!; this.color = gl.createRenderbuffer()!; this.depth = gl.createRenderbuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    gl.bindRenderbuffer(gl.RENDERBUFFER, this.color);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, s, gl.RGBA16F, w, h);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, this.color);
    if (count > 1) { this.second = gl.createRenderbuffer()!; gl.bindRenderbuffer(gl.RENDERBUFFER, this.second); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, s, gl.RGBA16F, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.RENDERBUFFER, this.second); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]); }
    gl.bindRenderbuffer(gl.RENDERBUFFER, this.depth);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, s, gl.DEPTH_COMPONENT24, w, h);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.depth);
  }
  begin(r = 0, g = 0, b = 0, a = 0) {
    const { gl } = this.g;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo); gl.viewport(0, 0, this.w, this.h);
    gl.depthMask(true); gl.clearColor(r, g, b, a); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  }
  resolve(dst: Target) {
    const { gl } = this.g;
    blit(gl, this.fbo, this.w, this.h, dst, this.count, gl.NEAREST);
    gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT, ...(this.second ? [gl.COLOR_ATTACHMENT1] : [])]);
  }
  dispose() { const { gl } = this.g; gl.deleteFramebuffer(this.fbo); gl.deleteRenderbuffer(this.color); if (this.second) gl.deleteRenderbuffer(this.second); gl.deleteRenderbuffer(this.depth); }
}
