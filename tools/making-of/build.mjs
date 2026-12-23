#!/usr/bin/env node
/**
 * Builds the soundtrack of making-of.html:  node tools/making-of/build.mjs
 *   script.mjs -> speech -> timeline -> score (the demo's own composer and wasm synth) -> ducked mix
 * Output: public/making-of/film.m4a and film.json. Everything on screen is timed from film.json.
 *
 *   VOICE=bf_emma                 any Kokoro voice (bf_, bm_ British; af_, am_ American)
 *   WAVS=<dir>                    speech from any other engine: one <line id>.wav per line of script.mjs
 *   SPEED=0.95                    speaking speed, 0.5 to 2
 *   KEEP=<dir>                    keep the work files there, and reuse the speech next time
 * Needs ffmpeg, and uv (unless WAVS is set) to run speak.py.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url';
import { rolldown } from 'rolldown';
import { ACTS, BPM, CHAPTERS } from './script.mjs';

const here = path.dirname(fileURLToPath(import.meta.url)), root = path.resolve(here, '../..'), tmp = process.env.KEEP ?? fs.mkdtempSync(path.join(os.tmpdir(), 'making-of-')), outDir = path.join(root, 'public/making-of'); fs.mkdirSync(tmp, { recursive: true }); fs.mkdirSync(outDir, { recursive: true });
const SR = 48000, SPB = 60 / BPM, BAR = 4 * SPB, ff = (...a) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...a], { maxBuffer: 1 << 30 });
const lines = CHAPTERS.flatMap((c) => c.lines.filter(Array.isArray).map(([id, text, o = {}]) => ({ id, text, say: o.say ?? text })));

// --- speech
let wavs = process.env.WAVS, marks = [];
if (!wavs) {
  wavs = path.join(tmp, 'speech'); fs.mkdirSync(wavs, { recursive: true }); const voice = process.env.VOICE ?? 'bf_emma', json = JSON.stringify(lines.map((l) => ({ id: l.id, text: l.say, speed: +(process.env.SPEED ?? 0.95) }))), key = voice + json, kf = path.join(tmp, 'speech.key');
  if (!fs.existsSync(kf) || fs.readFileSync(kf, 'utf8') !== key) { // unchanged words keep their recording when KEEP=<dir> is set
    fs.writeFileSync(path.join(tmp, 'lines.json'), json); execFileSync('uv', ['run', '--quiet', path.join(here, 'speak.py'), voice, path.join(tmp, 'lines.json'), wavs], { stdio: 'inherit' }); fs.writeFileSync(kf, key); }
}
if (fs.existsSync(path.join(wavs, 'marks.json'))) marks = JSON.parse(fs.readFileSync(path.join(wavs, 'marks.json')));
const speech = new Map(lines.map((l) => {
  const b = ff('-i', path.join(wavs, `${l.id}.wav`), '-af', 'highpass=f=70', '-ar', SR, '-ac', 1, '-f', 'f32le', '-'), pcm = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
  let i = 0, j = pcm.length - 1; while (i < j && Math.abs(pcm[i]) < 0.004) i++; while (j > i && Math.abs(pcm[j]) < 0.004) j--; // trim the engine's silences: the timeline owns the pauses
  i = Math.max(0, i - 480); j = Math.min(pcm.length, j + 1440); const clip = pcm.slice(i, j), words = l.text.split(/\s+/), m = marks.find((x) => x.id === l.id);
  // word times: from the engine when it gives one per caption word, otherwise in proportion to length
  let at = m && m.text.trim().split(/\s+/).length === words.length ? words.map((_, k) => { const from = [...m.text.matchAll(/\S+/g)][k]; const hit = m.marks.filter((x) => x.from >= from.index && x.from < from.index + from[0].length)[0]; return hit ? hit.at - i / SR : null; }) : words.map(() => null);
  const total = words.reduce((s, w) => s + w.length + 1, 0); let c = 0; at = at.map((v, k) => { const guess = (c / total) * (clip.length / SR); c += words[k].length + 1; return v ?? guess; }); for (let k = 1; k < at.length; k++) at[k] = Math.max(at[k], at[k - 1]);
  return [l.id, { clip, d: clip.length / SR, at: at.map((v) => +Math.max(0, v).toFixed(3)) }];
}));

// --- timeline, on a grid of bars
const film = { bpm: BPM, dur: 0, chapters: [], lines: [], swells: [], beats: { kick: [], snare: [], hat: [] }, notes: [] }, movements = []; let t = 0;
const up = (x, g) => Math.ceil(x / g - 1e-6) * g;
for (const ch of CHAPTERS) {
  const t0 = t; let from = t; t += ch.id === 'open' ? 2.5 : 0.35; const secs = []; let si = 0; const cut = (kind, to) => { if (to > from + 1e-6) secs.push({ kind, t0: from, t1: to }); from = to; };
  for (const l of ch.lines) {
    if (l.swell) { const a = up(t - 0.15, BAR); cut(ch.bed, a); t = a + l.swell * BAR; cut('drop', t); film.swells.push({ ch: ch.id, i: si++, t0: a, t1: t }); t += 0.1; continue; }
    const [id, text, o = {}] = l, s = speech.get(id); if (o.snap) t = up(t, o.snap * SPB); film.lines.push({ id, ch: ch.id, t: +t.toFixed(3), d: +s.d.toFixed(3), text, at: s.at }); t += s.d + (o.gap ?? 0.4);
  }
  t = up(t - 0.45, BAR); if (t > from) cut(ch.bed, t); film.chapters.push({ id: ch.id, title: ch.title, t0, t1: t }); let act = movements.at(-1); if (act?.act !== ch.act) movements.push((act = { act: ch.act, secs: [] })); act.secs.push(...secs.map((s) => ({ ...s, ch: ch.id })));
}
film.dur = t;
if (process.env.DRY) { for (const c of film.chapters) console.log(c.id.padEnd(9), c.t0, (c.t1 - c.t0).toFixed(0)); console.log(film.dur); process.exit(); }

// --- score: the demo's composer, given this film's sections instead of its own
const ENERGY = { intro: 0.2, break: 0.28, build: 0.5, drop: 0.95, outro: 0.35 }, bundle = path.join(tmp, 'composer.mjs');
{ const b = await rolldown({ input: path.join(root, 'src/audio/composer.ts'), platform: 'node' }); await b.write({ file: bundle, format: 'esm' }); }
const { composeBar, I } = await import(pathToFileURL(bundle)), line = (id) => film.lines.find((l) => l.id === id), L = (id) => line(id).t;
const LAYERS = [['music.2', [I.KICK]], ['music.3', [I.BASS, I.ACID]], ['music.4', [I.SNARE, I.CLAP, I.HAT, I.PERC, I.TOM]], ['music.5', [I.PAD, I.STRINGS, I.CHOIR, I.PLUCK, I.DRONE]]];
const notes = [];
movements.forEach((mv, index) => {
  const t0 = mv.secs[0].t0, start = Math.round(t0 / SPB), sections = mv.secs.map((s) => ({ kind: s.kind, at: Math.round((s.t0 - t0) / SPB), beats: Math.round((s.t1 - s.t0) / SPB), energy: ENERGY[s.kind], ch: s.ch })), a = ACTS[mv.act];
  const m = { index, theme: { title: '', sub: '', tags: [], mood: a.mood, bpm: [BPM, BPM] }, start, beats: sections.reduce((n, s) => n + s.beats, 0), bpm: BPM, sections, shots: [], musicSeed: `making-of/${a.seed}` };
  for (const s of sections) for (let rel = s.at; rel < s.at + s.beats; rel += 4) for (const n of composeBar(m, s, rel, start + rel)) {
    const at = n.beat * SPB; if (n.inst === I.RISER && s.ch === 'looking') continue;
    if (s.ch === 'music') { // the band arrives one player at a time, and leaves when asked an honest question
      const k = LAYERS.findIndex(([, g]) => g.includes(n.inst)), lead = n.inst === I.SUPERSAW && n.b < 0.7 ? 'music.5' : 'music.6'; if (at >= L('music.2') - 0.01 && at < (k < 0 ? L(lead) : L(LAYERS[k][0])) - 0.01) continue;
      if (at < L('music.2') - 0.01 && ![I.PAD, I.STRINGS].includes(n.inst)) continue; if (at > L('music.8') + line('music.8').d * 0.62) continue; }
    if (s.ch === 'bugs' && at > L('bugs.2') + line('bugs.2').d - 0.4 && at < L('bugs.4') - 0.2) continue; // the screen is black; so is the sound
    notes.push({ ...n, ch: s.ch });
  }
});
notes.sort((a, b) => a.beat - b.beat); const N = Math.ceil(((film.dur + 1) * SR) / 128) * 128, mus = [new Float32Array(N), new Float32Array(N)];
{ const x = new WebAssembly.Instance(new WebAssembly.Module(fs.readFileSync(path.join(root, 'src/audio/synth.wasm'))), { env: { abort() {} } }).exports; x.init(SR); x.setTempo(BPM); let k = 0;
  for (let f = 0; f < N; f += 128) { while (k < notes.length && notes[k].beat * SPB * SR < f + SR) { const n = notes[k++]; x.schedule(Math.round(n.beat * SPB * SR), n.inst, n.freq, n.dur * SPB, n.vel, n.a, n.b, n.c); } x.render(f, 128); mus[0].set(new Float32Array(x.memory.buffer, x.leftPtr(), 128), f); mus[1].set(new Float32Array(x.memory.buffer, x.rightPtr(), 128), f); } }
for (const n of notes) { const v = [+(n.beat * SPB).toFixed(3), +n.vel.toFixed(2)]; if (n.inst === I.KICK) film.beats.kick.push(v); else if (n.inst === I.SNARE || n.inst === I.CLAP) film.beats.snare.push(v); else if (n.inst === I.HAT) film.beats.hat.push(v); if (n.ch === 'music' && n.inst !== I.RISER && n.inst !== I.IMPACT) film.notes.push([+(n.beat * SPB).toFixed(3), n.inst === I.SUPERSAW && n.b < 0.7 ? I.PLUCK : n.inst, Math.round(69 + 12 * Math.log2(n.freq / 440)), +(n.dur * SPB).toFixed(3), +n.vel.toFixed(2)]); }

// loud passages lean out of the way just before each word, not after it
for (const l of film.lines) { const s = movements.flatMap((m) => m.secs).find((x) => l.t >= x.t0 && l.t < x.t1); if (s?.kind !== 'drop') continue; const a = l.t - 0.18, b = l.t + l.d; for (let i = Math.max(0, Math.floor(a * SR)); i < Math.min(N, (b + 0.45) * SR); i++) { const x = i / SR, k = Math.min(1, (x - a) / 0.16, (b + 0.45 - x) / 0.4), g = 1 - 0.68 * k * k * (3 - 2 * k); mus[0][i] *= g; mus[1][i] *= g; } }

// --- mix: voice through a little EQ and compression, music leaning out of its way
const raw = (name, chans) => { const n = chans[0].length, b = new Float32Array(n * chans.length); for (let i = 0; i < n; i++) for (let c = 0; c < chans.length; c++) b[i * chans.length + c] = chans[c][i]; const p = path.join(tmp, name); fs.writeFileSync(p, Buffer.from(b.buffer)); return p; };
const vox = new Float32Array(N); for (const l of film.lines) vox.set(speech.get(l.id).clip, Math.round(l.t * SR));
{ const R = 30, e = new Uint8Array(Math.ceil(film.dur * R)); for (let i = 0; i < e.length; i++) { let q = 0; const a = Math.floor((i * SR) / R), n = SR / R; for (let j = a; j < a + n; j++) q += (vox[j] ?? 0) ** 2; e[i] = Math.min(255, Math.sqrt(q / n) * 1400); } film.voice = Buffer.from(e).toString('base64'); } // loudness of the voice, 30 times a second
const vp = raw('voice.f32', [vox]), mp = raw('music.f32', mus), pre = path.join(tmp, 'mix.wav');
ff('-f', 'f32le', '-ar', SR, '-ac', 1, '-i', vp, '-f', 'f32le', '-ar', SR, '-ac', 2, '-i', mp, '-filter_complex', [
  `[0:a]highpass=f=85,equalizer=f=220:t=q:w=1:g=1.5,equalizer=f=420:t=q:w=1.2:g=-2.5,equalizer=f=3200:t=q:w=1:g=2.5,highshelf=f=7500:g=2.5,acompressor=threshold=-22dB:ratio=3:attack=6:release=140:makeup=5dB,asplit=3[v][vk][vs]`,
  `[vs]aecho=0.8:0.7:37|53|71:0.22|0.17|0.12,highpass=f=300,lowpass=f=5200,volume=-13dB,aformat=channel_layouts=stereo[room]`,
  `[v]aformat=channel_layouts=stereo[vst]`,
  `[1:a]volume=${process.env.MUSIC ?? '-5dB'}[m0];[m0][vk]sidechaincompress=threshold=0.02:ratio=5:attack=60:release=520:knee=6:makeup=1[m]`,
  `[vst][room]amix=inputs=2:normalize=0,asplit[va][vb];[m]asplit[ma][mb];[va][ma]amix=inputs=2:normalize=0,afade=t=out:st=${(film.dur - 1.6).toFixed(2)}:d=1.6[o]`].join(';'), '-map', '[o]', '-t', film.dur, '-c:a', 'pcm_f32le', pre, '-map', '[vb]', '-t', film.dur, path.join(tmp, 'stem-voice.wav'), '-map', '[mb]', '-t', film.dur, path.join(tmp, 'stem-music.wav'));
ff('-i', pre, '-af', `volume=${process.env.GAIN ?? '4.5dB'},alimiter=limit=0.84:attack=4:release=80:level=0`, '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', path.join(outDir, 'film.m4a'));
fs.writeFileSync(path.join(outDir, 'film.json'), JSON.stringify(film));
const mmss = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`; for (const c of film.chapters) console.log(mmss(c.t0).padStart(7), c.id.padEnd(9), mmss(c.t1 - c.t0), c.title);
console.log(`${mmss(film.dur)} total, ${mmss(film.lines.reduce((s, l) => s + l.d, 0))} of speech, ${notes.length} notes, ${(fs.statSync(path.join(outDir, 'film.m4a')).size / 1e6).toFixed(1)} MB; work files in ${tmp}`);
