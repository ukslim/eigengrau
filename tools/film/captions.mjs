#!/usr/bin/env node
/** Writes the making-of's captions as SubRip, for YouTube and the like:  node tools/film/captions.mjs [films/making-of.srt]
 *  Words and times come from public/making-of/film.json, split into the same phrases the page shows. */
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), out = path.resolve(process.argv[2] ?? path.join(root, 'films/making-of.srt')), film = JSON.parse(fs.readFileSync(path.join(root, 'public/making-of/film.json')));
const WIDE = 42, cues = [];
for (const l of film.lines) {
  const words = l.text.split(/\s+/); let a = 0;
  words.forEach((w, i) => { const n = i - a + 1; if (i === words.length - 1 || (/[.?!]$/.test(w) && n >= 5) || (/,$/.test(w) && n >= 9) || n >= 15) { cues.push({ t0: l.t + (a ? l.at[a] : 0), t1: i === words.length - 1 ? l.t + l.d + 0.35 : l.t + l.at[i + 1], words: words.slice(a, i + 1) }); a = i + 1; } });
}
// a breath longer on screen where there is room, never overlapping the next
cues.forEach((c, i) => { const next = cues[i + 1]?.t0 ?? film.dur; c.t1 = Math.min(Math.max(c.t1, c.t0 + 1.2), next - 0.04); });
const wrap = (ws) => { const s = ws.join(' '); if (s.length <= WIDE) return s; let best = s, score = 1e9; for (let i = 1; i < ws.length; i++) { const a = ws.slice(0, i).join(' '), b = ws.slice(i).join(' '), k = Math.max(a.length, b.length); if (k < score) { score = k; best = `${a}\n${b}`; } } return best; };
const at = (s) => { const ms = Math.round(s * 1000), p = (n, w = 2) => String(n).padStart(w, '0'); return `${p(Math.floor(ms / 3600000))}:${p(Math.floor(ms / 60000) % 60)}:${p(Math.floor(ms / 1000) % 60)},${p(ms % 1000, 3)}`; };
fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, cues.map((c, i) => `${i + 1}\n${at(c.t0)} --> ${at(c.t1)}\n${wrap(c.words)}\n`).join('\n'));
console.log(`${cues.length} captions in ${out}`);
