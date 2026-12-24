/** The film: a soundtrack, a clock, the real engine underneath and a sheet of drawings on top. */
import './making-of.css';
import { countProgress } from '../analytics';
import { G, strongGpu } from '../core/gl';
import { LEAN, POINT } from '../core/camera';
import { Stereo } from '../core/stereo';
import type { Ctx, Frame } from '../core/types';
import { Renderer } from '../renderer';
import { FORCE } from '../score';
import { acts, type Props } from './acts';
import { clamp, Cue, type Film } from './film';
import { Ink } from './ink';
import { Reel } from './reel';
import { shots } from './shots';

const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!, params = new URLSearchParams(location.search), manual = params.has('manual'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches || params.has('calm');
const asset = (f: string) => `${import.meta.env.BASE_URL}making-of/${f}`, mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

async function boot() {
  FORCE.calm = calm; const stage = $('#stage'), live = $<HTMLCanvasElement>('#live'), root = document.documentElement, res = await fetch(asset('film.json')); if (!res.ok) throw new Error('The soundtrack timings are missing: run node tools/making-of/build.mjs');
  const film = (await res.json()) as Film, cue = new Cue(film), g = new G(live), stereo = Stereo.from(params); if (stereo) g.stereo();
  const ink = new Ink($<HTMLCanvasElement>('#ink'), stereo), R = new Renderer(g, { calm, manual, stereo }), shape = stereo?.shape(16 / 9); R.fade = 1;
  if (stereo) { stage.style.setProperty('--shape', String(shape)); const a = $<HTMLAnchorElement>('#done a'); a.href = stereo.carry(a.getAttribute('href')!, params); stereo.twin(['#caption', '#poster', '#done', '#wait'].map((x) => $(x))); }
  const card = String(g.gl.getExtension('WEBGL_debug_renderer_info') ? g.gl.getParameter(0x9246) : ''), strong = strongGpu(g.gl), ctx: Ctx = { g, quality: { particles: strong ? 1024 : 512, heavy: strong } };
  const reel = new Reel(ctx, shots(cue), film.bpm / 60);
  const props: Props = { snow: {}, mandel: new Map(), digits: null, sheets: Array.from({ length: 6 }, (_, i) => Object.assign(new Image(), { decoding: 'async', src: asset(`sheet${i + 1}.jpg`) })), gpu: card.replace(/^ANGLE \([^,]*, (?:ANGLE Metal Renderer: )?/, '').replace(/,.*$|\)$/g, ''), size: () => [live.width, live.height], particles: ctx.quality.particles ** 2, view: () => ((reel.cur?.shot?.layers[0].inst as unknown as { view?: number })?.view ?? 1) };
  const sums = new Worker(new URL('./sums.worker.ts', import.meta.url), { type: 'module' }); let sumsLeft = 31; sums.onmessage = (e) => { const d = e.data; sumsLeft--; if (d.kind === 'snow') props.snow[d.wrong ? 'wrong' : 'right'] = d; else if (d.kind === 'digits') props.digits = d; else { const c = document.createElement('canvas'); c.width = d.W; c.height = d.H; c.getContext('2d')!.putImageData(new ImageData(d.px, d.W, d.H), 0, 0); props.mandel.set(`${d.single ? 's' : 'd'}${d.level}`, c); } }; sums.postMessage(0);
  const draw = acts(cue, props);

  const fit = () => { if (import.meta.env.MODE === 'film') return; const r = stage.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2), w = Math.max(320, Math.round((r.width * dpr) / 2) * 2), k = Math.min(1, 2560 / w); for (const [c, s] of [[live, k], [ink.canvas, 1]] as const) { const cw = Math.round((w * s) / 16) * 16, chh = shape ? Math.round(cw / shape / 2) * 2 : Math.round((cw * 9) / 32) * 2; if (c.width !== cw || c.height !== chh) { c.width = cw; c.height = chh; } } }; fit(); new ResizeObserver(fit).observe(stage); live.addEventListener('webglcontextlost', () => location.reload());

  // --- sound
  const audio = new Audio(), loaded = fetch(asset('film.m4a')).then(async (r) => { if (!r.ok) throw new Error(`film.m4a: ${r.status}`); audio.src = URL.createObjectURL(await r.blob()); await new Promise<void>((ok) => { if (audio.readyState > 0) ok(); else audio.addEventListener('loadedmetadata', () => ok(), { once: true }); }); }); loaded.catch(() => {}); // held whole, so seeking works on any server
  let an: AnalyserNode | null = null; /** when filming: fills fft for a moment and returns hertz per bin */ let ear: ((t: number, out: Uint8Array) => number) | null = null; const fft = new Uint8Array(1024), spec = new Float32Array(256);
  const listen = () => { if (an) return; const ac = new AudioContext(), src = ac.createMediaElementSource(audio); an = ac.createAnalyser(); an.fftSize = 2048; an.smoothingTimeConstant = 0.72; src.connect(an); an.connect(ac.destination); void ac.resume(); };

  // --- clock: the audio is the truth, smoothed
  let T = clamp(+(params.get('t') ?? 0), 0, film.dur), playing = false, tick = 0, acc = 0, energy = 0.3, shownLine = '', shownCh = '';
  const caption = $('#caption'), setCaption = (t: number) => { const l = cue.lineAt(t); if (!l) { if (shownLine) { caption.textContent = ''; shownLine = ''; } return; } const words = l.text.split(/\s+/), parts: [number, number][] = []; let a = 0; words.forEach((w, i) => { const n = i - a + 1; if (i === words.length - 1 || (/[.?!]$/.test(w) && n >= 5) || (/,$/.test(w) && n >= 9) || n >= 15) { parts.push([a, i + 1]); a = i + 1; } });
    const at = l.at.filter((x) => l.t + x <= t + 0.04).length, p = parts.find(([, b]) => at <= b) ?? parts[parts.length - 1], key = `${l.id}:${p[0]}`; if (key !== shownLine) { shownLine = key; caption.replaceChildren(...words.slice(...p).flatMap((w) => { const s = document.createElement('span'); s.textContent = w; return [s, ' ']; })); } [...caption.children].forEach((s, i) => s.classList.toggle('said', p[0] + i < Math.max(1, at))); };
  const seek = $<HTMLInputElement>('#seek'), time = $('#time'), chapter = $('#chapter'); seek.max = String(film.dur); for (const c of film.chapters.slice(1)) { const i = document.createElement('i'); i.style.left = `${(c.t0 / film.dur) * 100}%`; i.title = c.title; $('#ticks').append(i); } let lastSec = -1;
  const bar = (t: number) => { const s = Math.floor(t * 4); if (s === lastSec) return; lastSec = s; seek.value = String(t); seek.style.setProperty('--p', `${(t / film.dur) * 100}%`); seek.setAttribute('aria-valuetext', `${mmss(t)}, ${cue.chapterAt(t).title}`); time.textContent = `${mmss(t)} / ${mmss(film.dur)}`; const c = cue.chapterAt(t); if (c.id !== shownCh) { shownCh = c.id; chapter.textContent = c.title; } };

  let was = -1; const render = (t: number, dt: number, slices: number) => {
    const k = calm ? 0.35 : 1, jump = Math.abs(t - was) > 0.5; was = t; acc += dt * 60; const steps = Math.floor(acc + 1e-6); acc -= steps; tick += steps; const hot = film.swells.some((s) => t >= s.t0 && t < s.t1); energy += ((hot ? 0.95 : 0.4) - energy) * Math.min(1, dt * 2);
    const kick = cue.hit('kick', t, 6.5) * k, snare = cue.hit('snare', t, 9) * k, hat = cue.hit('hat', t, 16) * k; let hz = 0; if (ear) hz = ear(t, fft); else if (an && playing) { an.getByteFrequencyData(fft); hz = an.context.sampleRate / 2048; } if (hz) { for (let i = 0; i < 256; i++) { const b = Math.min(1023, (40 * (14000 / 40) ** (i / 255)) / hz), j = Math.floor(b); spec[i] += ((fft[j] + (fft[Math.min(1023, j + 1)] - fft[j]) * (b - j)) / 255 - spec[i]) * 0.5; } }
    else for (let i = 0; i < 256; i++) { const x = i / 255; spec[i] += (kick * Math.exp(-x * 9) * 0.9 + snare * 0.35 * Math.exp(-((x - 0.55) ** 2) * 14) + 0.2 + 0.2 * Math.sin(i * 0.33 + t * 2.1) * Math.sin(i * 0.07 - t) - spec[i]) * 0.35; } const avg = (a: number, b: number) => { let s = 0; for (let i = a; i < b; i++) s += spec[i]; return s / (b - a); };
    held -= dt; POINT.live += ((held > 0 ? 1 : 0) - POINT.live) * Math.min(1, dt * 3); for (const [i, v] of [POINT.x, POINT.y].entries()) LEAN[i] += (v * POINT.live - LEAN[i]) * Math.min(1, dt * 2.6);
    const f: Frame = { dt, steps, tick, t: 0, flow: 0, beat: (t * film.bpm) / 60, prog: 0, kick, snare, hat, bass: avg(0, 50), mid: avg(70, 160), high: avg(170, 250), energy, spec: R.spec }; R.uploadSpectrum(spec);
    const on = reel.update(f, t, jump ? slices * 6 : slices), o = on ? reel.opacity(t) : 0; if (on && o > 0.002) R.frame(reel, f); live.style.opacity = String(o); stage.classList.toggle('waiting', reel.waiting);
    ink.begin(); ink.each(() => { for (const c of film.chapters) if (t >= c.t0 - 0.1 && t < c.t1 + 0.4) ink.at(1, () => draw[c.id]?.(ink, t)); }); setCaption(t); bar(t); return on;
  };

  // --- controls
  const poster = $('#poster'), done = $('#done'), play = $('#play'); let held = 0, idle = 0;
  const setPlaying = (p: boolean) => { playing = p; root.classList.toggle('playing', p); play.setAttribute('aria-label', p ? 'Pause' : 'Play'); };
  const start = async () => { listen(); stage.classList.add('waiting'); await loaded.catch((e) => { throw e; }); if (T >= film.dur - 0.05) T = 0; poster.classList.add('gone'); done.hidden = true; if (Math.abs(audio.currentTime - T) > 0.05) audio.currentTime = T; try { await (an!.context as AudioContext).resume(); await audio.play(); setPlaying(true); play.focus({ preventScroll: true }); } catch (e) { console.error('the soundtrack would not play', e); } };
  const stop = () => { audio.pause(); setPlaying(false); }, toggle = () => (playing ? stop() : void start()), go = (t: number) => { T = clamp(t, 0, film.dur - 0.01); if (audio.readyState) audio.currentTime = T; poster.classList.add('gone'); done.hidden = true; };
  poster.addEventListener('click', () => void start()); play.addEventListener('click', toggle); $('#again').addEventListener('click', () => { T = 0; void start(); }); live.addEventListener('click', toggle); seek.addEventListener('input', () => go(+seek.value)); audio.addEventListener('ended', () => { setPlaying(false); T = film.dur; done.hidden = false; });
  const cc = $('#cc'), captions = () => { const off = document.body.classList.toggle('nocc'); cc.setAttribute('aria-pressed', String(!off)); }, full = () => void (document.fullscreenElement ? document.exitFullscreen() : root.requestFullscreen?.())?.catch(() => {}); cc.addEventListener('click', captions); $('#full').addEventListener('click', full);
  const wake = () => { root.classList.remove('idle'); clearTimeout(idle); idle = window.setTimeout(() => root.classList.toggle('idle', playing), 2500); }; addEventListener('pointermove', (e) => { wake(); const r = stage.getBoundingClientRect(); const px = (e.clientX - r.left) / r.width; POINT.x = clamp((stereo?.across(px) ?? px) * 2 - 1, -1, 1); POINT.y = clamp(1 - ((e.clientY - r.top) / r.height) * 2, -1, 1); held = 2; });
  addEventListener('keydown', (e) => { if (e.metaKey || e.ctrlKey || e.altKey) return; wake(); const c = film.chapters, i = c.indexOf(cue.chapterAt(T)), act: Record<string, () => void> = { ' ': toggle, k: toggle, arrowright: () => go(T + 5), arrowleft: () => go(T - 5), arrowdown: () => go(c[Math.min(c.length - 1, i + 1)].t0), arrowup: () => go(c[T - c[i].t0 > 3 ? i : Math.max(0, i - 1)].t0), c: captions, f: full, m: () => { audio.muted = !audio.muted; } }; const fn = act[e.key.toLowerCase()]; if (!fn || (e.key === ' ' && e.target instanceof HTMLButtonElement && e.target !== play)) return; e.preventDefault(); fn(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && playing) void (navigator as any).wakeLock?.request('screen').catch(() => {}); });

  if (import.meta.env.MODE === 'film') { const { filmMakingOf } = await import('../film'); await filmMakingOf({ g, R, reel, ink, stage, caption, dur: film.dur, sound: asset('film.m4a'), render, sheets: props.sheets, ready: () => sumsLeft <= 0, listen: (f) => { ear = f; } }); return; }
  if (T > 0) poster.classList.add('gone'); render(T, 0, 1);
  if (!manual) { let last = performance.now(); const loop = (now: number) => { requestAnimationFrame(loop); const dt = Math.min(0.1, (now - last) / 1000); last = now; if (playing) { T += dt; const off = audio.currentTime - T; T = Math.abs(off) > 0.12 ? audio.currentTime : T + off * 0.06; T = Math.min(T, film.dur); countProgress(T, film.dur); } if (poster.classList.contains('gone') || dt === 0) render(T, dt, 1); else { render(0, 0, 1); ink.begin(); } }; requestAnimationFrame(loop); }
  Object.defineProperty((window as any).__film, 't', { get: () => T });
  Object.assign((window as any).__film, { film, cue, reel, R, go, start, stop, audio, props,
    /** For checking: arrive at a moment the way a viewer would, by playing up to it, and leave it on screen. */
    async still(t: number, lead = 1.2) { poster.classList.add('gone'); for (let i = 0; i < 3000 && sumsLeft > 0 && !params.has('hurry'); i++) await new Promise((r) => setTimeout(r, 20)); const a = Math.max(0, t - lead); for (let i = 0; i < 4000; i++) { render(a, 0, 4); if (!reel.waiting) break; await new Promise((r) => setTimeout(r, 4)); } if (reel.waiting) throw new Error(`nothing ready at ${t}`); const n = Math.round((t - a) * 30); for (let i = 1; i <= n; i++) { render(a + (i / n) * (t - a), 1 / 30, 2); if (i % 6 === 0) { g.gl.finish(); await new Promise((r) => setTimeout(r)); } } T = t; render(t, 0, 1); return { on: !!reel.cur, scene: reel.cur?.spec.a ?? null, err: g.gl.getError() }; } });
}
(window as any).__film = {}; ((window as any).__film.boot = boot()).catch((e: Error) => { console.error(e); const x = $('#err'); x.textContent = e.message; x.style.display = 'grid'; });
