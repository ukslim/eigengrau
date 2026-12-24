#!/usr/bin/env node
/**
 * Films the demo or the making-of, frame by exact frame, in headless Chrome:
 *   node tools/film/film.mjs making-of
 *   node tools/film/film.mjs demo --seed=eigengrau --dur=1800
 * Output: films/<name>.mp4 (HEVC, 10-bit). The picture is written in one-minute pieces, so the same command carries on after an interruption;
 * if the browser dies or goes quiet, it does so by itself.
 *
 *   --ss=2            supersampling: 2 draws scenes at 7680x4320 for a 3840x2160 film
 *   --crf=20 --preset=medium   x265 settings; peaks are held to 100 Mbit/s, which hardware players manage
 *   --nocc           making-of without captions in the picture, for sites that add their own (see captions.mjs)
 *   --query=stereo=tv          anything from the address bar; this makes a 3D film, half width side by side, for headsets and 3D televisions
 *   --stills=5,60     save PNGs at these seconds instead
 *   --from=90 --to=100         film only a stretch
 *   --w=3840 --h=2160 --out=films --chrome=<path>
 * Needs Google Chrome, and ffmpeg with libx265.
 */
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events'; import fs from 'node:fs'; import http from 'node:http'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), what = process.argv[2], o = Object.fromEntries(process.argv.slice(3).map((a) => { const [k, ...v] = a.replace(/^--/, '').split('='); return [k, v.join('=') || '1']; }));
if (!['demo', 'making-of'].includes(what)) { console.error('usage: film.mjs demo|making-of [--option=value]'); process.exit(1); }
const FPS = 60, PIECE = +(o.piece ?? 60), w = +(o.w ?? 3840), h = +(o.h ?? 2160), seed = o.seed ?? 'eigengrau', name = o.name ?? (what === 'demo' ? `eigengrau-${seed}` : o.nocc ? 'making-of-clean' : 'making-of'), out = path.resolve(root, o.out ?? 'films'), work = path.join(out, `${name}.work`);
const sound = path.join(root, 'public/making-of/film.m4a'), dur = +(o.dur ?? (what === 'demo' ? 1800 : JSON.parse(fs.readFileSync(path.join(root, 'public/making-of/film.json'))).dur)), stills = o.stills?.split(',').map(Number), part = !!(o.from || o.to), from = +(o.from ?? 0), to = +(o.to ?? dur);
const log = (s) => console.log(`${new Date().toTimeString().slice(0, 8)} ${s}`), ff = (...a) => execFileSync('ffmpeg', ['-hide_banner', '-v', 'error', '-y', ...a], { stdio: 'inherit' });
fs.mkdirSync(work, { recursive: true });

// --- pieces already finished are kept, up to the last whole minute; one that was cut short is filmed again
const pieces = () => fs.readdirSync(work).filter((f) => /^\d+\.mp4$/.test(f)).sort(), frames = (f) => +execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v', '-count_packets', '-show_entries', 'stream=nb_read_packets', '-of', 'csv=p=0', path.join(work, f)]).toString().replace(/\D/g, '');
let have = 0, got = 0; if (!stills) {
  if (part || (o.fresh && !process.env.FILM_HAVE)) for (const f of pieces()) fs.rmSync(path.join(work, f));
  let sum = 0; for (const [i, f] of pieces().entries()) { let n = 0; try { n = frames(f); } catch {} if (+f.slice(0, 5) !== i || !n) break; sum += n; if (sum % (PIECE * FPS) === 0) { have = i + 1; got = sum; } }
  for (const f of pieces().slice(have)) fs.rmSync(path.join(work, f));
}
const start = from + got / FPS, ranges = stills ? stills.map((s) => `${s}-${s + 1 / FPS}`).join(',') : `${start}-${to}`; if (have) log(`carrying on from ${start} s`);

const dist = fs.mkdtempSync(path.join(os.tmpdir(), 'film-dist-')); await build({ root, mode: 'film', logLevel: 'warn', configFile: false, base: './', assetsInclude: ['**/*.wasm'], worker: { format: 'es' }, build: { target: 'es2022', outDir: dist, emptyOutDir: true, chunkSizeWarningLimit: 4000, rollupOptions: { input: [path.join(root, 'index.html'), path.join(root, 'making-of.html')] } } });

// --- the lab: takes frames in, in order, only as fast as the encoder can use them
const raw = ['-f', 'rawvideo', '-pix_fmt', 'p010le', '-s', `${w}x${h}`, '-r', FPS, '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'iec61966-2-1', '-i', '-'];
const x265 = ['-c:v', 'libx265', '-preset', o.preset ?? 'medium', '-crf', o.crf ?? '20', '-pix_fmt', 'yuv420p10le', '-forced-idr', '1', '-force_key_frames', `expr:gte(t,n_forced*${PIECE})`, '-x265-params', `log-level=error:open-gop=0:vbv-maxrate=100000:vbv-bufsize=100000:keyint=${FPS * 4}:range=limited:colorprim=bt709:transfer=iec61966-2-1:colormatrix=bt709:chromaloc=0${o.x265 ? `:${o.x265}` : ''}`];
const enc = spawn('ffmpeg', ['-hide_banner', '-v', 'error', '-y', ...raw, ...(stills ? ['-vf', 'scale=in_color_matrix=bt709:in_range=tv:out_range=pc:flags=accurate_rnd+full_chroma_int', '-pix_fmt', 'rgb24', '-start_number', '0', path.join(work, 'still-%03d.png')] : [...x265, '-f', 'segment', '-segment_time', PIECE, '-segment_format', 'mp4', '-segment_format_options', `video_track_timescale=${FPS * 256}`, '-segment_start_number', have, '-reset_timestamps', '1', path.join(work, '%05d.mp4')])], { stdio: ['pipe', 'inherit', 'inherit'] });
let finish, fail; const finished = new Promise((a, b) => { finish = a; fail = b; }); enc.on('exit', (c) => c && fail(new Error(`ffmpeg stopped (${c})`))); enc.stdin.on('error', fail);
const pcm = fs.createWriteStream(path.join(work, 'sound.f32')), t0 = Date.now(), total = stills ? stills.length : Math.round((to - start) * FPS); let n = 0, told = Date.now(), heard = Date.now();
const body = async (q) => { const c = []; for await (const x of q) c.push(x); return Buffer.concat(c); }, TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm', '.json': 'application/json', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml' };
const server = http.createServer(async (q, r) => {
  try {
    const u = new URL(q.url, 'http://x').pathname;
    if (q.method === 'POST') {
      heard = Date.now();
      if (u === '/frame') { let size = 0; for await (const c of q) { size += c.length; if (!enc.stdin.write(c)) await once(enc.stdin, 'drain'); } if (size !== w * h * 3) throw new Error(`frame of ${size} bytes`); n++; if (Date.now() - told > 60000) { told = Date.now(); const rate = n / ((told - t0) / 1000); log(`${n}/${total} frames, ${rate.toFixed(1)} a second, ${((total - n) / rate / 60).toFixed(0)} min to go`); } }
      else if (u === '/sound') pcm.write(await body(q)); else if (u === '/log') log(`  ${await body(q)}`); else if (u === '/fail') fail(new Error((await body(q)).toString())); else if (u === '/done') { await body(q); finish(); } else await body(q);
      r.end(); return; }
    const f = path.join(dist, path.normalize(u)); if (!f.startsWith(dist) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404).end(); return; } r.writeHead(200, { 'content-type': TYPES[path.extname(f)] ?? 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
  } catch (e) { fail(e); r.writeHead(500).end(); }
}).listen(0, '127.0.0.1'); await once(server, 'listening');

const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'film-chrome-')), page = new URLSearchParams({ manual: '', seed, ranges, w, h, ss: o.ss ?? 2, dur, ...(o.nocc ? { nocc: '' } : {}), fadeout: what === 'demo' && !stills ? o.fadeout ?? 5 : 0, ...(o.query ? Object.fromEntries(new URLSearchParams(o.query)) : {}) });
const url = `http://127.0.0.1:${server.address().port}/${what === 'demo' ? 'index' : 'making-of'}.html?${page}`; log(`${stills ? `${stills.length} stills` : `${total} frames`} of ${name}`);
const chrome = spawn(o.chrome ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check', '--disable-background-networking', '--disable-component-update', '--disable-sync', '--use-angle=metal', '--disable-gpu-watchdog', '--js-flags=--expose-gc', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows', '--window-size=1920,1200', url], { stdio: 'ignore' }); chrome.on('exit', (c) => fail(new Error(`Chrome stopped (${c})`)));
const awake = process.platform === 'darwin' ? spawn('caffeinate', ['-ims', '-w', String(process.pid)], { stdio: 'ignore' }) : null;
const quiet = setInterval(() => { if (Date.now() - heard > (+(o.patience ?? 180)) * 1000) fail(new Error(`nothing from the page for ${o.patience ?? 180} s: it has probably crashed`)); }, 1000);
const tidy = () => { clearInterval(quiet); chrome.removeAllListeners('exit'); chrome.kill(); awake?.kill(); server.closeAllConnections(); server.close(); }; for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => { tidy(); enc.kill(); process.exit(1); });
try { await finished; } catch (e) {
  log(`stopped after ${n} frames: ${e?.stack ?? e}`); tidy(); enc.stdin.destroy(); if (enc.exitCode === null) await Promise.race([once(enc, 'exit'), new Promise((r) => setTimeout(r, 60000))]); enc.kill('SIGKILL'); for (const d of [dist, profile]) try { fs.rmSync(d, { recursive: true, force: true, maxRetries: 5 }); } catch {}
  // start again from the last whole minute, unless three goes in a row have got no further
  const goes = +process.env.FILM_HAVE === got ? +process.env.FILM_GOES + 1 : 1; if (stills || part || goes >= 3) process.exit(1);
  log('trying again'); process.exit(spawnSync(process.execPath, process.argv.slice(1), { stdio: 'inherit', env: { ...process.env, FILM_HAVE: String(got), FILM_GOES: String(goes) } }).status ?? 1);
}
tidy(); pcm.end(); enc.stdin.end(); await once(enc, 'exit'); await new Promise((r) => setTimeout(r, 500)); fs.rmSync(dist, { recursive: true, force: true }); fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5 });
if (stills) { log(`stills in ${work}`); process.exit(); }

// --- join the pieces and add the sound
const list = path.join(work, 'pieces.txt'), mp4 = path.join(out, `${name}${part ? `-${from}-${to}` : ''}.mp4`), len = to - from, counts = pieces().map(frames), sum = counts.reduce((a, b) => a + b, 0), want = Math.round(len * FPS);
if (sum !== want) { log(`the pieces hold ${sum} frames, not ${want}: not joining them`); process.exit(1); }
fs.writeFileSync(list, pieces().map((f, i) => `file '${path.join(work, f)}'\nduration ${counts[i] / FPS}\n`).join(''));
const audio = what === 'demo' ? ['-ss', from, '-t', len, '-f', 'f32le', '-ar', 48000, '-ac', 2, '-i', path.join(work, 'sound.f32')] : [...(part ? ['-ss', from, '-t', len] : []), '-i', sound];
ff('-f', 'concat', '-safe', '0', '-i', list, ...audio, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', ...(what === 'demo' ? ['-c:a', 'aac', '-b:a', '320k', ...(part ? [] : ['-af', `afade=t=out:st=${dur - 5}:d=5`])] : ['-c:a', 'copy']), '-tag:v', 'hvc1', '-video_track_timescale', FPS * 256, '-movflags', '+faststart', mp4);
log(`${mp4}, ${(fs.statSync(mp4).size / 1e9).toFixed(2)} GB`); process.exit();
