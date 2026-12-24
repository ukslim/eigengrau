import './style.css';
import { countMinutes, countOnce } from './analytics';
import { G, strongGpu } from './core/gl';
import type { Ctx, Frame } from './core/types';
import { customShot, FORCE, MIXES, Score, STYLES, TRANSITIONS, WARPS, type Movement } from './score';
import { Transport } from './audio/transport';
import { Director } from './director';
import { Renderer } from './renderer';
import { LEAN, POINT } from './core/camera';
import { Stereo } from './core/stereo';

const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!;
const q = new URLSearchParams(location.search), manual = q.has('manual');
const seed = q.get('seed') ?? (decodeURIComponent(location.hash.slice(1)) || Math.random().toString(36).slice(2, 8)); if (!q.has('seed')) history.replaceState(null, '', `#${encodeURIComponent(seed)}`);
if (!q.has('seed')) addEventListener('hashchange', () => location.reload()); // a new name typed after the # is a new universe
if (q.has('ft')) FORCE.trans = +q.get('ft')!;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches || q.has('calm'); FORCE.calm = calm;

/** Save the frame on screen as a PNG, straight after drawing it. */
function postcard(c: HTMLCanvasElement, D: Director) { c.toBlob((b) => { if (!b) return; const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `eigengrau-${seed}-${D.cur!.spec.a}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }); }
async function boot() {
  const canvas = $<HTMLCanvasElement>('#c'), g = new G(canvas), stereo = Stereo.from(q); if (stereo) g.stereo();
  const fit = () => { const dpr = Math.min(devicePixelRatio || 1, 2), k = Math.min(1, 2560 / (innerWidth * dpr), 1440 / (innerHeight * dpr)); const w = Math.round((innerWidth * dpr * k) / 2) * 2, h = Math.round((innerHeight * dpr * k) / 2) * 2; if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } };
  fit(); addEventListener('resize', fit); canvas.addEventListener('webglcontextlost', () => location.reload());
  const strong = strongGpu(g.gl); const ctx: Ctx = { g, quality: { particles: strong ? 1024 : 512, heavy: strong } };
  const score = new Score(seed), tr = new Transport(score, manual, +(q.get('start') ?? 0)), solo = q.has('scene') ? customShot(q, seed) : undefined, R = new Renderer(g, { calm, manual, stereo }), D = new Director(ctx, score, solo); const title = (m: Movement) => { if (!q.has('notitle')) R.showTitle(m.theme.title, m.theme.sub); }; D.onMovement = (m) => { if (document.body.classList.contains('live')) title(m); };
  let acc = 0, ticks = 0, energy = 0.3, live = false, frames = 0, held = 0, card = false;
  const frame = (dt: number) => {
    acc += dt * 60; const steps = Math.floor(acc + 1e-6); acc -= steps; ticks += steps; const { s } = score.at(tr.beat); energy += (s.energy - energy) * Math.min(1, dt * 1.5); const k = calm ? 0.35 : 1;
    const f: Frame = { dt, steps, tick: ticks, t: 0, flow: 0, beat: tr.beat, prog: 0, kick: tr.kick * k, snare: tr.snare * k, hat: tr.hat * k, ...tr.bands, energy, spec: R.spec }; R.uploadSpectrum(tr.spectrum);
    POINT.live += ((held > 0 ? 1 : 0) - POINT.live) * Math.min(1, dt * 3); held -= dt; for (const [i, v] of [POINT.x, POINT.y].entries()) LEAN[i] += (v * POINT.live - LEAN[i]) * Math.min(1, dt * 2.6);
    if (D.update(f)) { live = true; R.fade += dt / 2.5; R.frame(D, f); frames++; if (card) { card = false; postcard(canvas, D); } }
  };
  const info = $('#info'), hud = () => { const n = D.cur!, x = n.spec, b = D.next, ph = [...x.phases].reverse().find((p) => p.at <= tr.beat - n.start) ?? x.phases[0]; info.textContent = [`seed      ${seed}`, `movement  ${n.m.theme.title} · ${n.m.bpm} bpm · ${score.at(tr.beat).s.kind}`, `scene     ${x.a}${x.b ? ` + ${x.b} (${MIXES[x.mix]})` : ''}`, `field     ${x.field}`, `warp      ${WARPS[FORCE.warp ?? ph.warp]}${ph.fb ? ' + feedback' : ''}`, `medium    ${STYLES[FORCE.style ?? ph.style]}`, `palette   ${x.palette.name}`, ...(stereo ? [`stereo    ${stereo.name} · ${stereo.depth && n.shot?.shared(ph) ? `in relief: ${n.shot.shared(ph)}` : stereo.depth ? 'in depth' : 'flat'}`] : []), b ? `next      ${b.spec.a} via ${TRANSITIONS[b.spec.trans]} in ${Math.max(0, Math.ceil(b.start - tr.beat))} beats` : '', `gpu       ${R.gpuMs.toFixed(1)} ms @ ${(R.rs * 100).toFixed(0)}%  ${canvas.width}×${canvas.height}`].join('\n'); };

  // --- controls
  const intro = $('#intro'), begin = async () => { if (intro.classList.contains('gone')) return; intro.classList.add('gone'); document.body.classList.add('live'); countOnce('started', 'started'); countMinutes(); if (D.cur && !solo) title(D.cur.m); try { await tr.start(); } catch (e) { console.error('audio failed', e); } };
  intro.addEventListener('click', (e) => { if (!(e.target as Element).closest('a')) void begin(); });
  let idle = 0; const wake = () => { document.body.classList.add('awake'); clearTimeout(idle); idle = window.setTimeout(() => document.body.classList.remove('awake'), 2200); }; addEventListener('pointermove', wake);
  // the picture is an instrument: lean to look, press to ripple, drag to play
  let lx = 0, ly = 0, lt = 0; const touch = (e: PointerEvent, hit: boolean) => {
    const ex = e.clientX / innerWidth, px = stereo?.across(ex) ?? ex; POINT.x = px * 2 - 1; POINT.y = 1 - (e.clientY / innerHeight) * 2; held = 3; const now = performance.now(); if (!hit && (!POINT.down || now - lt < 110 || Math.hypot(e.clientX - lx, e.clientY - ly) < 34)) return;
    lx = e.clientX; ly = e.clientY; lt = now; R.ripple(px, 1 - e.clientY / innerHeight, Math.random() * 0.6 + 0.25); tr.touch(px, 1 - e.clientY / innerHeight); };
  canvas.addEventListener('pointerdown', (e) => { if (!menu.hidden) { showMenu(false); return; } POINT.down = true; touch(e, true); }); addEventListener('pointermove', (e) => touch(e, false)); for (const n of ['pointerup', 'pointercancel'] as const) addEventListener(n, () => { POINT.down = false; });
  const full = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.())?.catch(() => {});
  canvas.addEventListener('dblclick', () => { if (!document.fullscreenElement) full(); }); // in only: quick clicks to play should not throw you out
  // what the keys do, and on phones and tablets what the menu does
  const cycle = (what: 'style' | 'warp') => { const c = D.cur!, x = c.spec, ph = [...x.phases].reverse().find((p) => p.at <= tr.beat - c.start) ?? x.phases[0]; FORCE[what] = ((FORCE[what] ?? ph[what]) + 1) % (what === 'style' ? STYLES : WARPS).length; };
  const acts = { next: () => D.skip(tr.beat), style: () => cycle('style'), warp: () => cycle('warp'), postcard: () => { card = true; }, info: () => { document.body.classList.toggle('hud'); }, mute: () => tr.setMute(!tr.muted), full,
    new: () => { const u = new URL(location.href); u.searchParams.delete('seed'); u.hash = Math.random().toString(36).slice(2, 8); history.replaceState(null, '', u); location.reload(); } };
  const keys: Record<string, keyof typeof acts> = { ' ': 'next', arrowright: 'next', s: 'style', w: 'warp', p: 'postcard', i: 'info', m: 'mute', f: 'full', n: 'new' };
  addEventListener('keydown', (e) => { if (e.metaKey || e.ctrlKey || e.altKey) return; if (!intro.classList.contains('gone')) { if (e.key === 'Tab' || e.key === 'Shift' || (e.target as Element).closest?.('#intro a')) return; if (e.key === 'f') full(); void begin(); return; }
    const k = e.key.toLowerCase(); if (k === 'escape') showMenu(false); const a = keys[k]; if (!a) return; if (a === 'next') e.preventDefault(); acts[a](); });
  // an unmarked corner opens the menu; the title screen draws a ring round it
  const spot = $<HTMLButtonElement>('#spot'), menu = $('#menu'), showMenu = (on: boolean) => { menu.hidden = !on; menu.querySelector('[data-act="mute"]')!.textContent = tr.muted ? 'Sound on' : 'Sound off'; spot.setAttribute('aria-expanded', String(on)); };
  spot.addEventListener('click', () => { const first = !intro.classList.contains('gone'); void begin(); showMenu(first || !!menu.hidden); });
  if (!document.documentElement.requestFullscreen) menu.querySelector('[data-act="full"]')!.remove(); // iPhones have none
  menu.addEventListener('click', (e) => { const b = (e.target as Element).closest<HTMLButtonElement>('button'); if (!b) return; const a = b.dataset.act as keyof typeof acts; acts[a](); if (a !== 'next' && a !== 'style' && a !== 'warp') showMenu(false); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) void (navigator as any).wakeLock?.request('screen').catch(() => {}); }); void (navigator as any).wakeLock?.request('screen').catch(() => {});
  if (stereo) { const a = $<HTMLAnchorElement>('#intro a'); a.href = stereo.carry(a.getAttribute('href')!, q); }
  stereo?.twin(['#intro', '#spot', '#menu', '#info', '#err'].map((x) => $(x)));
  if (q.has('nointro') || manual || q.has('scene')) { intro.remove(); document.body.classList.add('live'); addEventListener('pointerdown', () => void begin(), { once: true }); }

  if (!manual) { const loop = () => { requestAnimationFrame(loop); frame(tr.tick()); if (document.body.classList.contains('hud') && live && frames % 10 === 0) hud(); }; requestAnimationFrame(loop); }
  const settle = async () => { for (let i = 0; i < 4000 && !live; i++) { if (manual) frame(0); await new Promise((r) => setTimeout(r, 4)); } if (!live) throw new Error('nothing became ready'); };
  let shotT = 0;
  Object.assign((window as any).__demo, { D, R, tr, score, g,
    async shoot(sec: number) { await settle(); R.fade = 1; while (shotT < sec) { tr.tick(1 / 60); frame(1 / 60); shotT += 1 / 60; if (Math.round(shotT * 60) % 30 === 0) { g.gl.finish(); await new Promise((r) => setTimeout(r)); } } frame(0); hud(); if (q.has('say')) console.warn(info.textContent!.replace(/\n/g, ' | ').replace(/ +/g, ' ')); return canvas.toDataURL('image/jpeg', 0.92); },
    /** True GPU throughput: unthrottled frames fenced by a readback. */
    async bench(rs: number, n = 60) { await settle(); R.rs = rs; const px = new Uint8Array(4), sync = () => g.gl.readPixels(0, 0, 1, 1, g.gl.RGBA, g.gl.UNSIGNED_BYTE, px); const run = (k: number) => { for (let i = 0; i < k; i++) { tr.tick(1 / 60); frame(1 / 60); if (i % 4 === 3) sync(); } sync(); }; run(20); const t = performance.now(); run(n); return +((performance.now() - t) / n).toFixed(2); },
    /** Fast-forward, flagging black / blown-out frames with the recipe that made them. */
    async soak(sec: number, dt = 1 / 12) { await settle(); R.fade = 1; const c = document.createElement('canvas'); c.width = 32; c.height = 18; const x = c.getContext('2d', { willReadFrequently: true })!, bad: string[] = [], seen = new Set<string>(), n = Math.round(sec / dt); let dark = 0, lit = 0, shots = 0, last: unknown = null;
      for (let i = 0; i < n; i++) { tr.tick(dt); frame(dt); if (D.cur !== last) { last = D.cur; shots++; dark = lit = 0; } if (i % 4 === 0) { x.drawImage(canvas, 0, 0, 32, 18); const p = x.getImageData(0, 0, 32, 18).data; let s = 0, m = 0; for (let k = 0; k < p.length; k += 4) { const l = (p[k] + p[k + 1] + p[k + 2]) / 765; s += l; m = Math.max(m, l); } s /= 576; dark = s < 0.022 ? dark + 1 : 0; lit = s > 0.86 ? lit + 1 : 0; if (dark === 7 || lit === 5) { hud(); const z = info.textContent!.split('\n').slice(2, 6).join(' ').replace(/ +/g, ' '); if (!seen.has(z)) { seen.add(z); bad.push(`${dark ? 'DARK' : 'BLOWN'} beat ${tr.beat.toFixed(0)} ${z}`); } } await new Promise((r) => setTimeout(r)); } } return { shots, beats: Math.round(tr.beat), bad }; },
    async perf(sec: number) { await settle(); const t0 = performance.now(), ds: number[] = [], gp: number[] = []; let l = t0; await new Promise<void>((done) => { const s = (t: number) => { ds.push(t - l); l = t; gp.push(R.gpuMs); if (t - t0 > sec * 1000) done(); else requestAnimationFrame(s); }; requestAnimationFrame(s); }); ds.shift(); ds.sort((a, b) => a - b); return { fps: +(1000 / (ds.reduce((a, b) => a + b, 0) / ds.length)).toFixed(1), p99ms: +ds[Math.floor(ds.length * 0.99)].toFixed(1), maxms: +ds[ds.length - 1].toFixed(1), gpu: +(gp.reduce((a, b) => a + b, 0) / gp.length).toFixed(2), rs: +R.rs.toFixed(2) }; } });
  if (import.meta.env.MODE === 'film') { const { filmDemo } = await import('./film'); await filmDemo({ g, R, D, tr, frame, settle }); return; }
  await settle();
}
(window as any).__demo = {}; (window as any).__demo.boot = boot();
(window as any).__demo.boot.catch((e: Error) => { console.error(e); const x = $('#err'); if (x) { x.textContent = e.message; x.style.display = 'grid'; } });
