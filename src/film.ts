/**
 * Films the demo and the making-of one exact frame at a time. Only in `vite build --mode film`; see tools/film/film.mjs.
 * Time is counted in frames, so it does not matter how long each one takes: sound, simulation and picture advance together.
 */
import { G, Program, type Target, type TexVal } from './core/gl';
import { buildSource } from './core/shaders';
import { Rng } from './core/rng';
import type { Frame } from './core/types';
import type { Tape, Transport } from './audio/transport';
import type { Director } from './director';
import type { Renderer } from './renderer';
import { FORCE } from './score';
import wasmUrl from './audio/synth.wasm?url';

const q = new URLSearchParams(location.search), num = (k: string, d: number) => +(q.get(k) ?? d);
const W = num('w', 3840), H = num('h', 2160), FPS = num('fps', 60), SS = num('ss', 2), SR = 48000, LEAD = 4;
/** what to keep, in seconds: `ranges=0-30,95-96`. Everything before a range is played through at thumbnail size, so simulations arrive in the right state. */
const ranges = (q.get('ranges') ?? '0-1').split(',').map((r) => r.split('-').map((x) => Math.round(+x * FPS)));
const send = async (path: string, body: BodyInit) => { const r = await fetch(path, { method: 'POST', body }); if (!r.ok) throw new Error(`${path}: ${r.status}`); };
const say = (s: string) => void send('/log', s), breathe = () => new Promise<void>((r) => { const c = new MessageChannel(); c.port1.onmessage = () => r(); c.port2.postMessage(0); });
addEventListener('error', (e) => say(`ERROR ${e.message}`)); addEventListener('unhandledrejection', (e) => { void send('/fail', String(e.reason?.stack ?? e.reason)); });
for (const k of ['error', 'warn'] as const) { const was = console[k]; console[k] = (...a) => { was(...a); say(`${k}: ${a.join(' ')}`); }; }
{ const r = new Rng('film'); Math.random = () => r.next(); } // the same film every time

/** What an AnalyserNode (fftSize 2048, smoothing 0.72) would report, for sound that is not being played. */
class Ears {
  private win = Float32Array.from({ length: 2048 }, (_, i) => 0.42 - 0.5 * Math.cos((2 * Math.PI * i) / 2048) + 0.08 * Math.cos((4 * Math.PI * i) / 2048)); private was = new Float32Array(1024); private re = new Float64Array(2048); private im = new Float64Array(2048);
  /** at(i) = mono sample i of the latest 2048 */
  hear(at: (i: number) => number, out: Uint8Array) {
    const { re, im, was } = this, N = 2048; for (let i = 0; i < N; i++) { let j = 0; for (let b = 0; b < 11; b++) j |= ((i >> b) & 1) << (10 - b); re[j] = at(i) * this.win[i]; im[j] = 0; }
    for (let n = 2; n <= N; n *= 2) for (let k = 0; k < n / 2; k++) { const a = (-2 * Math.PI * k) / n, c = Math.cos(a), s = Math.sin(a); for (let i = k; i < N; i += n) { const j = i + n / 2, x = re[j] * c - im[j] * s, y = re[j] * s + im[j] * c; re[j] = re[i] - x; im[j] = im[i] - y; re[i] += x; im[i] += y; } }
    for (let i = 0; i < 1024; i++) { was[i] = 0.72 * was[i] + (0.28 * Math.hypot(re[i], im[i])) / N; out[i] = Math.max(0, Math.min(255, Math.floor((255 / 70) * (20 * Math.log10(was[i] || 1e-12) + 100)))); }
  }
}

/** The synth, played by the frame clock instead of the sound card. */
class Synth implements Tape {
  private pos = 0; private ring = new Float32Array(4096); private ears = new Ears(); private pcm: Float32Array[] = []; private end = 0;
  private constructor(private x: any) { x.init(SR); x.setMaster(0.8); }
  static async load() { return new Synth((await WebAssembly.instantiate(await (await fetch(wasmUrl)).arrayBuffer(), { env: { abort() {} } })).instance.exports); }
  note(t: number, n: { inst: number; freq: number; dur: number; vel: number; a: number; b: number; c: number }, spb: number) { this.x.schedule(Math.round(t * SR), n.inst, n.freq, n.dur * spb, n.vel, n.a, n.b, n.c); }
  tempo(bpm: number) { this.x.setTempo(bpm); }
  advance(t: number) {
    this.end = Math.round(t * SR); while (this.pos < this.end) { this.x.render(this.pos, 128); const L = new Float32Array(this.x.memory.buffer, this.x.leftPtr(), 128), R = new Float32Array(this.x.memory.buffer, this.x.rightPtr(), 128), o = new Float32Array(256); for (let i = 0; i < 128; i++) { o[i * 2] = L[i]; o[i * 2 + 1] = R[i]; this.ring[(this.pos + i) & 4095] = (L[i] + R[i]) / 2; } this.pcm.push(o); this.pos += 128; } }
  hear(out: Uint8Array) { this.ears.hear((i) => (this.end - 2048 + i < 0 ? 0 : this.ring[(this.end - 2048 + i) & 4095]), out); }
  async flush(force = false) { if (this.pcm.length < 3750 && !force) return; const b = new Blob(this.pcm as BlobPart[]); this.pcm = []; await send('/sound', b); }
}

/** Turns the finished picture into 10-bit BT.709 4:2:0 on the GPU and posts it. */
class Camera {
  readonly sink: Target; private p: Program; private out: Target; private over: WebGLTexture; private slots: { buf: WebGLBuffer; data: Uint8Array<ArrayBuffer>; sync: WebGLSync | null }[]; private queue: { slot: Camera['slots'][0]; sent: Promise<void> | null }[] = []; private n = 0; private posted = 0; private chain: Promise<void> = Promise.resolve();
  constructor(private g: G) {
    const { gl } = g; this.sink = g.target(W, H); this.out = g.target(W / 2, H * 1.5, { fmt: 'rgba8', filter: 'nearest' }); this.over = gl.createTexture()!;
    this.p = new Program(g, 'film', buildSource('quad', {}), `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform sampler2D uX,uOver; uniform float uOp,uHasOver; uniform ivec2 uSize; out vec4 o;
vec3 px(int x,int y){ ivec2 p=clamp(ivec2(x,y),ivec2(0),uSize-1); vec3 c=clamp(texelFetch(uX,ivec2(p.x,uSize.y-1-p.y),0).rgb,0.,1.);
  if(uHasOver>.5){ c=mix(vec3(22.,22.,29.)/255.,c,uOp); vec4 k=texelFetch(uOver,p,0); c=c*(1.-k.a)+k.rgb; } return c; }
float Y(vec3 c){ return dot(c,vec3(.2126,.7152,.0722)); }
vec2 le(float v){ uint k=uint(clamp(floor(v+.5),4.,1019.))<<6; return vec2(float(k&255u),float(k>>8))/255.; }
void main(){ ivec2 f=ivec2(gl_FragCoord.xy); int x=f.x*2;
  if(f.y<uSize.y) o=vec4(le(64.+876.*Y(px(x,f.y))),le(64.+876.*Y(px(x+1,f.y))));
  else { int y=(f.y-uSize.y)*2; vec3 c=(px(x-1,y)+px(x+1,y)+px(x-1,y+1)+px(x+1,y+1)+2.*(px(x,y)+px(x,y+1)))/8.; float l=Y(c); o=vec4(le(512.+896.*(c.b-l)/1.8556),le(512.+896.*(c.r-l)/1.5748)); } }`);
    this.slots = Array.from({ length: 3 }, () => { const buf = gl.createBuffer()!, data = new Uint8Array(W * H * 3); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buf); gl.bufferData(gl.PIXEL_PACK_BUFFER, data.length, gl.STREAM_READ); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); return { buf, data, sync: null }; });
  }
  async shoot(opacity = 1, over?: HTMLCanvasElement) {
    const { gl } = this.g; if (this.queue.length === this.slots.length) await this.post();
    if (over) { gl.bindTexture(gl.TEXTURE_2D, this.over); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, over); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); }
    this.p.use(); gl.uniform2i(gl.getUniformLocation(this.p.prog, 'uSize'), W, H); this.g.pass(this.p, this.out, { uX: this.sink.tex, uOver: over ? ({ tex: this.over } as TexVal) : this.g.black, uOp: opacity, uHasOver: over ? 1 : 0 });
    const slot = this.slots[this.n++ % this.slots.length]; gl.bindBuffer(gl.PIXEL_PACK_BUFFER, slot.buf); gl.readPixels(0, 0, W / 2, H * 1.5, gl.RGBA, gl.UNSIGNED_BYTE, 0); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); slot.sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); this.queue.push({ slot, sent: null });
  }
  /** wait for the oldest frame, then hand it over; the next may be read while this one travels */
  private async post() {
    const { gl } = this.g, { slot } = this.queue[0]; for (;;) { const s = gl.clientWaitSync(slot.sync!, 0, 0); if (s === gl.ALREADY_SIGNALED || s === gl.CONDITION_SATISFIED) break; if (s === gl.WAIT_FAILED || gl.isContextLost()) throw new Error('the GPU gave up'); await breathe(); }
    gl.deleteSync(slot.sync!); await this.chain; gl.bindBuffer(gl.PIXEL_PACK_BUFFER, slot.buf); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, slot.data); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); this.queue.shift(); this.chain = send('/frame', slot.data); this.chain.catch(() => {});
    if (++this.posted % 8 === 0) (globalThis as { gc?: () => void }).gc?.(); // the browser keeps a 25 MB copy of every frame sent until it next collects garbage, and may not get round to it before memory runs out
  }
  async done() { while (this.queue.length) await this.post(); await this.chain; const e = this.g.gl.getError(); if (e) say(`error: GL ${e}`); }
}

/** Plays from the start to the end of the last range, calling step for every frame and keeping the ones asked for. */
async function roll(g: G, R: Renderer, cam: Camera, step: (n: number, kept: boolean) => Promise<void> | void, keep: () => Promise<void>, label: () => string) {
  const last = Math.max(...ranges.map((r) => r[1])), t0 = performance.now(); let kept = 0, was = '', at = performance.now(), count = 0, alive = 0;
  for (let n = q.has('quick') ? Math.max(0, ranges[0][0] - LEAD * FPS) : 0; n < last; n++) {
    const inside = ranges.some(([a, b]) => n >= a && n < b), full = inside || ranges.some(([a]) => n >= a - LEAD * FPS && n < a), w = full ? W : 128, h = full ? H : 72;
    if (g.canvas.width !== w) { g.canvas.width = w; g.canvas.height = h; R.sink = full ? cam.sink : null; FORCE.ss = full ? SS : 1; }
    if (performance.now() - alive > 5000) { alive = performance.now(); void send('/alive', ''); }
    await step(n, inside); if (inside) { await keep(); kept++; } else if (n % 8 === 0) { g.gl.finish(); await breathe(); }
    const l = label(); if (full) count++; if (l !== was) { if (was && count) say(`${(n / FPS).toFixed(1).padStart(7)}s  ${((performance.now() - at) / count).toFixed(0).padStart(5)} ms/frame  ${was}`); was = l; at = performance.now(); count = 0; }
  }
  await cam.done(); if (count) say(`${(last / FPS).toFixed(1).padStart(7)}s  ${((performance.now() - at) / count).toFixed(0).padStart(5)} ms/frame  ${was}`); say(`${kept} frames kept in ${((performance.now() - t0) / 1000).toFixed(0)} s`);
}

export async function filmDemo(d: { g: G; R: Renderer; D: Director; tr: Transport; frame: (dt: number) => void; settle: () => Promise<void> }) {
  const { g, R, D, tr } = d; g.parallel = null; const cam = new Camera(g), synth = await Synth.load(), dur = num('dur', 0), out = num('fadeout', 0); tr.record(synth); await d.settle();
  const update = D.update.bind(D); let holds = 0; // a live audience waits for a late shot; a film need not
  D.update = (f: Frame) => { const n = D.next, late = !!n && f.beat >= n.start - n.spec.transBeats / 2 - 1 && !n.shot?.prepare(f); if (late) holds++; const s = n?.start; const r = update(f); if (n && D.next === n && n.start !== s) say(`warning: ${n.spec.a} was not ready and came in late`); return r; };
  const near = () => { const n = D.next; return !!n && tr.beat >= n.start - n.spec.transBeats / 2 - 2 && !(n.shot as unknown as { primed: boolean } | null)?.primed; };
  await roll(g, R, cam, async (n) => {
    if (n) { for (let i = 0; near() && i < 2000; i++) { tr.tick(0); d.frame(0); await new Promise((r) => setTimeout(r, 2)); } tr.tick(1 / FPS); }
    if (dur && out) { const left = dur - n / FPS; if (left < out) R.fade = Math.max(0, left / out) ** 1.5 - 1 / FPS / 2.5; } d.frame(n ? 1 / FPS : 0); await synth.flush();
  }, () => cam.shoot(), () => { const c = D.cur!.spec; return `${D.cur!.m.theme.title} · ${c.a}${c.b ? ` + ${c.b}` : ''} · ${c.field} · style ${[...new Set(c.phases.map((p) => p.style))].join('/')}`; });
  tr.tick(0.1); await synth.flush(true); if (holds) say(`${holds} frames needed a hurried shot`); await send('/done', '');
}

interface Making { g: G; R: Renderer; reel: { cur: { spec: { a: string } } | null; waiting: boolean; opacity(t: number): number }; ink: { canvas: HTMLCanvasElement; x: CanvasRenderingContext2D; each(fn: (i: number) => void): void }; stage: HTMLElement; caption: HTMLElement; dur: number; sound: string; sheets: HTMLImageElement[]; render: (t: number, dt: number, slices: number) => boolean; ready: () => boolean; listen: (f: (t: number, out: Uint8Array) => number) => void }
export async function filmMakingOf(m: Making) {
  const { g, R, reel, ink, caption } = m; g.parallel = null; const cam = new Camera(g), ears = new Ears();
  document.body.style.display = 'block'; m.stage.style.width = `${num('css', 1920)}px`; ink.canvas.width = W; ink.canvas.height = H; document.querySelector('#poster')!.remove();
  const pcm = await new OfflineAudioContext(2, SR, SR).decodeAudioData(await (await fetch(m.sound)).arrayBuffer()), L = pcm.getChannelData(0), Q = pcm.getChannelData(1);
  m.listen((t, out) => { const o = Math.round(t * SR) - 2048; ears.hear((i) => ((L[o + i] ?? 0) + (Q[o + i] ?? 0)) / 2, out); return SR / 2048; });
  await Promise.all(m.sheets.map((s) => s.decode())); while (!m.ready()) await new Promise((r) => setTimeout(r, 20));
  let on = false, now = 0; const said = new Map<Element, number>();
  await roll(g, R, cam, async (n) => { const t = (now = n / FPS); for (let i = 0; i < 4000; i++) { on = m.render(t, i ? 0 : n ? 1 / FPS : 0, 6); if (!reel.waiting) break; await new Promise((r) => setTimeout(r, 2)); } if (reel.waiting) throw new Error(`nothing ready at ${t}`); if (!q.has('nocc')) ink.each((i) => subtitle(ink.x, m.stage, caption, said, t, i)); },
    () => cam.shoot(on ? reel.opacity(now) : 0, ink.canvas), () => reel.cur?.spec.a ?? '(ink)');
  await send('/done', '');
}

/** CSS `ease` */
const ease = (x: number) => { if (x >= 1) return 1; let a = 0, b = 1; for (let i = 0; i < 20; i++) { const s = (a + b) / 2, k = 3 * s * (1 - s) ** 2 * 0.25 + 3 * s * s * (1 - s) * 0.25 + s ** 3; if (k < x) a = s; else b = s; } return 3 * a * (1 - a) ** 2 * 0.1 + 3 * a * a * (1 - a) + a ** 3; };
/** Copies the page's caption onto the drawing, word for word, where the browser laid it out. In stereo that is the left eye's, and the right eye's leans the other way. */
function subtitle(x: CanvasRenderingContext2D, stage: HTMLElement, el: HTMLElement, said: Map<Element, number>, t: number, eye: number) {
  if (!el.children.length) { said.clear(); return; } const page = el.closest<HTMLElement>('.eye'), s = (page ?? stage).getBoundingClientRect(), k = 1080 / s.height, wide = page ? 1920 / s.width / k : 1, off = page && eye ? 0.012 * +page.style.getPropertyValue('--e') * s.width : 0, at = (e: Element) => { const r = e.getBoundingClientRect(); return { left: (r.left - s.left + off) * wide, top: r.top - s.top, width: r.width * wide, height: r.height }; }, b = at(el), st = getComputedStyle(el), px = parseFloat(st.fontSize), fresh = !said.has(el); if (fresh || !said.has(el.children[0])) { said.clear(); said.set(el, t); for (const w of el.children) said.set(w, w.classList.contains('said') ? -9 : Infinity); }
  x.save(); x.scale(k, k); x.globalAlpha = 1; x.shadowColor = 'transparent'; x.fillStyle = '#12121ac4'; x.beginPath(); x.roundRect(b.left, b.top, b.width, b.height, px * 0.5); x.fill();
  x.font = `${st.fontWeight} ${px}px ${st.fontFamily}`; x.letterSpacing = '0px'; x.textAlign = 'left'; x.textBaseline = 'alphabetic'; x.fillStyle = st.color;
  for (const w of el.children) { const on = w.classList.contains('said'); if (on && said.get(w) === Infinity) said.set(w, t); const r = at(w), f = x.measureText(w.textContent!); x.globalAlpha = 0.5 + (on ? 0.5 * ease(Math.max(0, t - said.get(w)!) / 0.12) : 0); x.fillText(w.textContent!, r.left, r.top + (r.height - f.fontBoundingBoxAscent - f.fontBoundingBoxDescent) / 2 + f.fontBoundingBoxAscent); }
  x.restore();
}
