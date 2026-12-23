import './style.css';
import { G, type Program, type Target, type TexVal } from './core/gl';
import { titleTexture, type TitleTex } from './core/text';
import type { Ctx, Frame } from './core/types';
import { customShot, FORCE, MIXES, Score, STYLES, TRANSITIONS, WARPS, type Movement } from './score';
import { Transport } from './audio/transport';
import { Director, stage } from './director';
import { LEAN, POINT } from './core/camera';

const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!;
const q = new URLSearchParams(location.search), manual = q.has('manual');
const seed = q.get('seed') ?? (decodeURIComponent(location.hash.slice(1)) || Math.random().toString(36).slice(2, 8)); if (!q.has('seed')) history.replaceState(null, '', `#${encodeURIComponent(seed)}`);
if (q.has('ft')) FORCE.trans = +q.get('ft')!;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches || q.has('calm'); FORCE.calm = calm;

class Renderer {
  private bloom: Target[] = []; private streak: [Target, Target] | null = null; private p: Record<'down' | 'up' | 'streak' | 'final', Program>; readonly spec: TexVal;
  rs = 1; gpuMs = 0; private queries: WebGLQuery[] = []; private slow = 0; private fast = 0; private wait = 2; private raised = 0; readonly rip = new Float32Array(32).fill(9); private rn = 0; private title: (TitleTex & { t: number; seed: number }) | null = null;
  constructor(readonly g: G) { this.p = { down: g.program('down'), up: g.program('up'), streak: g.program('streak'), final: g.program('final') }; this.spec = { tex: g.texture2D(256, 1, g.gl.R32F, g.gl.RED, g.gl.FLOAT, new Float32Array(256), g.floatLinear, false) }; }
  showTitle(a: string, b: string) { if (this.title) this.g.gl.deleteTexture(this.title.tex.tex); this.title = { ...titleTexture(this.g, a, b), t: 0, seed: Math.random() * 50 }; }
  ripple(x: number, y: number, hue: number) { this.rip.set([x, y, 0, hue], (this.rn++ % 8) * 4); }
  uploadSpectrum(s: Float32Array) { const { gl } = this.g; gl.bindTexture(gl.TEXTURE_2D, this.spec.tex); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 256, 1, gl.RED, gl.FLOAT, s); }
  private size(w: number, h: number) {
    if (this.bloom[0]?.w === w >> 1 && this.bloom[0]?.h === h >> 1) return; this.bloom.forEach((t) => t.dispose()); this.streak?.forEach((t) => t.dispose()); this.bloom = [];
    for (let i = 1; i <= 7 && h >> i > 4; i++) this.bloom.push(this.g.target(w >> i, h >> i, { fmt: 'rgb10' }), this.g.target(w >> i, h >> i, { fmt: 'rgb10' })); this.streak = [this.g.target(w >> 3, h >> 3, { fmt: 'rgb10' }), this.g.target(w >> 3, h >> 3, { fmt: 'rgb10' })];
  }
  frame(d: Director, f: Frame) {
    const { g } = this, { gl, canvas } = g, w = canvas.width, h = canvas.height; this.size(w, h); this.poll(f.dt); const T = g.timer, qy = T && !manual && this.queries.length < 4 ? gl.createQuery() : null; if (qy) gl.beginQuery(T.TIME_ELAPSED_EXT, qy);
    const { out, lead, pulse } = stage(g, d, f, w, h, this.rs), u = { ...lead.uniforms(f), uRes: [w, h] }, n = this.bloom.length / 2;
    for (let i = 0; i < n; i++) g.pass(this.p.down, this.bloom[i * 2], { uX: i ? this.bloom[i * 2 - 2].tex : out.tex, uThr: i ? 0 : 0.75 });
    let prev = this.bloom[(n - 1) * 2]; for (let i = n - 2; i >= 0; i--) { g.pass(this.p.up, this.bloom[i * 2 + 1], { uX: prev.tex, uY: this.bloom[i * 2].tex, uR: 1.1, uSpread: 0.95 }); prev = this.bloom[i * 2 + 1]; }
    const [s0, s1] = this.streak!; g.pass(this.p.streak, s0, { uX: this.bloom[4].tex, uStep: 1.5 }); g.pass(this.p.streak, s1, { uX: s0.tex, uStep: 7 }); g.pass(this.p.streak, s0, { uX: s1.tex, uStep: 22 });
    const ti = this.title; let ta = 0; if (ti) { ti.t += f.dt; ta = Math.min(1, Math.max(0, (ti.t - 0.6) / 2.2)) * Math.min(1, Math.max(0, (10.5 - ti.t) / 2.5)); } const tw = Math.min(0.72, (h * 1.25) / w), th = ti ? (tw * w) / h / ti.aspect : 0;
    g.pass(this.p.final, null, { ...u, uX: out.tex, uBloom: prev.tex, uLow: this.bloom[(n - 1) * 2].tex, uStreak: s0.tex, uStreakAmt: 0.05, uBloomAmt: 1, uCa: 0.006 + (calm ? 0 : 0.012 * pulse), uGrain: 0.022, uSharp: 0.55, uCrt: lead.spec.crt, uFade: Math.min(1, fade), uFlash: calm ? 0 : pulse * 0.1, uTitle: ti?.tex ?? g.black, uTitleAmt: ta, uTitleSeed: ti?.seed ?? 0, uTitleBox: [0.5 - tw / 2, 0.1, tw, th], uRip: this.rip }); for (let i = 2; i < 32; i += 4) this.rip[i] += f.dt;
    g.release(out); if (qy) { gl.endQuery(T.TIME_ELAPSED_EXT); this.queries.push(qy); }
  }
  /** Resolution scaling: back off when frames are missed, creep up again when they are not. */
  private poll(dt: number) {
    if (manual) return; const { gl } = this.g, T = this.g.timer; let ms = 0;
    while (this.queries.length && gl.getQueryParameter(this.queries[0], gl.QUERY_RESULT_AVAILABLE)) { const x = this.queries.shift()!; if (!gl.getParameter(T.GPU_DISJOINT_EXT)) ms = gl.getQueryParameter(x, gl.QUERY_RESULT) / 1e6; gl.deleteQuery(x); }
    if (ms) this.gpuMs += (ms - this.gpuMs) * 0.2;
    // Frames actually missed are the signal; GPU time alone misleads because idle GPUs clock down.
    const miss = dt > 0.0205 && dt < 0.2; this.slow = Math.max(0, this.slow + (miss ? 1 : -0.12)); this.fast = miss ? 0 : this.fast + dt;
    if (this.slow > 7 && this.rs > 0.4) { this.rs = Math.max(0.4, this.rs * 0.82); this.slow = 0; this.fast = 0; if (performance.now() - this.raised < 4000) this.wait = Math.min(40, this.wait * 2); }
    else if (this.fast > this.wait && this.rs < 1) { this.rs = Math.min(1, this.rs * 1.15); this.fast = 0; this.raised = performance.now(); if (this.rs === 1) this.wait = 2; }
  }
}

/** Save the frame on screen as a PNG, straight after drawing it. */
function postcard(c: HTMLCanvasElement, D: Director) { c.toBlob((b) => { if (!b) return; const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `eigengrau-${seed}-${D.cur!.spec.a}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }); }
let fade = 0;
async function boot() {
  const canvas = $<HTMLCanvasElement>('#c'), g = new G(canvas);
  const fit = () => { const dpr = Math.min(devicePixelRatio || 1, 2), k = Math.min(1, 2560 / (innerWidth * dpr), 1440 / (innerHeight * dpr)); const w = Math.round((innerWidth * dpr * k) / 2) * 2, h = Math.round((innerHeight * dpr * k) / 2) * 2; if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } };
  fit(); addEventListener('resize', fit); canvas.addEventListener('webglcontextlost', () => location.reload());
  const strong = !/Intel|Mali|Adreno|SwiftShader/i.test(String(g.gl.getExtension('WEBGL_debug_renderer_info') ? g.gl.getParameter(0x9246) : '')); const ctx: Ctx = { g, quality: { particles: strong ? 1024 : 512, heavy: strong } };
  const score = new Score(seed), tr = new Transport(score, manual, +(q.get('start') ?? 0)), solo = q.has('scene') ? customShot(q, seed) : undefined, R = new Renderer(g), D = new Director(ctx, score, solo); const title = (m: Movement) => { if (!q.has('notitle')) R.showTitle(m.theme.title, m.theme.sub); }; D.onMovement = (m) => { if (document.body.classList.contains('live')) title(m); };
  let acc = 0, ticks = 0, energy = 0.3, live = false, frames = 0, held = 0, card = false;
  const frame = (dt: number) => {
    acc += dt * 60; const steps = Math.floor(acc + 1e-6); acc -= steps; ticks += steps; const { s } = score.at(tr.beat); energy += (s.energy - energy) * Math.min(1, dt * 1.5); const k = calm ? 0.35 : 1;
    const f: Frame = { dt, steps, tick: ticks, t: 0, flow: 0, beat: tr.beat, prog: 0, kick: tr.kick * k, snare: tr.snare * k, hat: tr.hat * k, ...tr.bands, energy, spec: R.spec }; R.uploadSpectrum(tr.spectrum);
    POINT.live += ((held > 0 ? 1 : 0) - POINT.live) * Math.min(1, dt * 3); held -= dt; for (const [i, v] of [POINT.x, POINT.y].entries()) LEAN[i] += (v * POINT.live - LEAN[i]) * Math.min(1, dt * 2.6);
    if (D.update(f)) { live = true; fade += dt / 2.5; R.frame(D, f); frames++; if (card) { card = false; postcard(canvas, D); } }
  };
  const info = $('#info'), hud = () => { const n = D.cur!, x = n.spec, b = D.next, ph = [...x.phases].reverse().find((p) => p.at <= tr.beat - n.start) ?? x.phases[0]; info.textContent = [`seed      ${seed}`, `movement  ${n.m.theme.title} · ${n.m.bpm} bpm · ${score.at(tr.beat).s.kind}`, `scene     ${x.a}${x.b ? ` + ${x.b} (${MIXES[x.mix]})` : ''}`, `field     ${x.field}`, `warp      ${WARPS[FORCE.warp ?? ph.warp]}${ph.fb ? ' + feedback' : ''}`, `medium    ${STYLES[FORCE.style ?? ph.style]}`, `palette   ${x.palette.name}`, b ? `next      ${b.spec.a} via ${TRANSITIONS[b.spec.trans]} in ${Math.max(0, Math.ceil(b.start - tr.beat))} beats` : '', `gpu       ${R.gpuMs.toFixed(1)} ms @ ${(R.rs * 100).toFixed(0)}%  ${canvas.width}×${canvas.height}`].join('\n'); };

  // --- controls
  const intro = $('#intro'), begin = async () => { if (intro.classList.contains('gone')) return; intro.classList.add('gone'); document.body.classList.add('live'); if (D.cur && !solo) title(D.cur.m); try { await tr.start(); } catch (e) { console.error('audio failed', e); } };
  intro.addEventListener('click', () => void begin()); let idle = 0; const wake = () => { document.body.classList.add('awake'); clearTimeout(idle); idle = window.setTimeout(() => document.body.classList.remove('awake'), 2200); }; addEventListener('pointermove', wake);
  // the picture is an instrument: lean to look, press to ripple, drag to play
  let lx = 0, ly = 0, lt = 0; const touch = (e: PointerEvent, hit: boolean) => {
    POINT.x = (e.clientX / innerWidth) * 2 - 1; POINT.y = 1 - (e.clientY / innerHeight) * 2; held = 3; const now = performance.now(); if (!hit && (!POINT.down || now - lt < 110 || Math.hypot(e.clientX - lx, e.clientY - ly) < 34)) return;
    lx = e.clientX; ly = e.clientY; lt = now; R.ripple(e.clientX / innerWidth, 1 - e.clientY / innerHeight, Math.random() * 0.6 + 0.25); tr.touch(e.clientX / innerWidth, 1 - e.clientY / innerHeight); };
  canvas.addEventListener('pointerdown', (e) => { POINT.down = true; touch(e, true); }); addEventListener('pointermove', (e) => touch(e, false)); for (const n of ['pointerup', 'pointercancel'] as const) addEventListener(n, () => { POINT.down = false; });
  const full = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.())?.catch(() => {}); canvas.addEventListener('dblclick', full);
  addEventListener('keydown', (e) => { if (e.metaKey || e.ctrlKey || e.altKey) return; if (!intro.classList.contains('gone')) { if (e.key === 'f') full(); void begin(); return; }
    const k = e.key.toLowerCase(); if (k === ' ' || k === 'arrowright') { e.preventDefault(); D.skip(tr.beat); } else if (k === 'f') full(); else if (k === 'm') tr.setMute(!tr.muted); else if (k === 'i') document.body.classList.toggle('hud'); else if (k === 's' || k === 'w') { const c = D.cur!, x = c.spec, ph = [...x.phases].reverse().find((p) => p.at <= tr.beat - c.start) ?? x.phases[0]; if (k === 's') FORCE.style = ((FORCE.style ?? ph.style) + 1) % STYLES.length; else FORCE.warp = ((FORCE.warp ?? ph.warp) + 1) % WARPS.length; } else if (k === 'p') card = true; else if (k === 'n') { const u = new URL(location.href); u.searchParams.delete('seed'); u.hash = Math.random().toString(36).slice(2, 8); history.replaceState(null, '', u); location.reload(); } });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) void (navigator as any).wakeLock?.request('screen').catch(() => {}); }); void (navigator as any).wakeLock?.request('screen').catch(() => {});
  if (q.has('nointro') || manual || q.has('scene')) { intro.remove(); document.body.classList.add('live'); addEventListener('pointerdown', () => void begin(), { once: true }); }

  if (!manual) { const loop = () => { requestAnimationFrame(loop); frame(tr.tick()); if (document.body.classList.contains('hud') && live && frames % 10 === 0) hud(); }; requestAnimationFrame(loop); }
  const settle = async () => { for (let i = 0; i < 4000 && !live; i++) { if (manual) frame(0); await new Promise((r) => setTimeout(r, 4)); } if (!live) throw new Error('nothing became ready'); };
  let shotT = 0;
  Object.assign((window as any).__demo, { D, R, tr, score, g,
    async shoot(sec: number) { await settle(); fade = 1; while (shotT < sec) { tr.tick(1 / 60); frame(1 / 60); shotT += 1 / 60; if (Math.round(shotT * 60) % 30 === 0) { g.gl.finish(); await new Promise((r) => setTimeout(r)); } } frame(0); hud(); if (q.has('say')) console.warn(info.textContent!.replace(/\n/g, ' | ').replace(/ +/g, ' ')); return canvas.toDataURL('image/jpeg', 0.92); },
    /** True GPU throughput: unthrottled frames fenced by a readback. */
    async bench(rs: number, n = 60) { await settle(); R.rs = rs; const px = new Uint8Array(4), sync = () => g.gl.readPixels(0, 0, 1, 1, g.gl.RGBA, g.gl.UNSIGNED_BYTE, px); const run = (k: number) => { for (let i = 0; i < k; i++) { tr.tick(1 / 60); frame(1 / 60); if (i % 4 === 3) sync(); } sync(); }; run(20); const t = performance.now(); run(n); return +((performance.now() - t) / n).toFixed(2); },
    /** Fast-forward, flagging black / blown-out frames with the recipe that made them. */
    async soak(sec: number, dt = 1 / 12) { await settle(); fade = 1; const c = document.createElement('canvas'); c.width = 32; c.height = 18; const x = c.getContext('2d', { willReadFrequently: true })!, bad: string[] = [], seen = new Set<string>(), n = Math.round(sec / dt); let dark = 0, lit = 0, shots = 0, last: unknown = null;
      for (let i = 0; i < n; i++) { tr.tick(dt); frame(dt); if (D.cur !== last) { last = D.cur; shots++; dark = lit = 0; } if (i % 4 === 0) { x.drawImage(canvas, 0, 0, 32, 18); const p = x.getImageData(0, 0, 32, 18).data; let s = 0, m = 0; for (let k = 0; k < p.length; k += 4) { const l = (p[k] + p[k + 1] + p[k + 2]) / 765; s += l; m = Math.max(m, l); } s /= 576; dark = s < 0.022 ? dark + 1 : 0; lit = s > 0.86 ? lit + 1 : 0; if (dark === 7 || lit === 5) { hud(); const z = info.textContent!.split('\n').slice(2, 6).join(' ').replace(/ +/g, ' '); if (!seen.has(z)) { seen.add(z); bad.push(`${dark ? 'DARK' : 'BLOWN'} beat ${tr.beat.toFixed(0)} ${z}`); } } await new Promise((r) => setTimeout(r)); } } return { shots, beats: Math.round(tr.beat), bad }; },
    async perf(sec: number) { await settle(); const t0 = performance.now(), ds: number[] = [], gp: number[] = []; let l = t0; await new Promise<void>((done) => { const s = (t: number) => { ds.push(t - l); l = t; gp.push(R.gpuMs); if (t - t0 > sec * 1000) done(); else requestAnimationFrame(s); }; requestAnimationFrame(s); }); ds.shift(); ds.sort((a, b) => a - b); return { fps: +(1000 / (ds.reduce((a, b) => a + b, 0) / ds.length)).toFixed(1), p99ms: +ds[Math.floor(ds.length * 0.99)].toFixed(1), maxms: +ds[ds.length - 1].toFixed(1), gpu: +(gp.reduce((a, b) => a + b, 0) / gp.length).toFixed(2), rs: +R.rs.toFixed(2) }; } });
  await settle();
}
(window as any).__demo = {}; (window as any).__demo.boot = boot();
(window as any).__demo.boot.catch((e: Error) => { console.error(e); const x = $('#err'); if (x) { x.textContent = e.message; x.style.display = 'grid'; } });
