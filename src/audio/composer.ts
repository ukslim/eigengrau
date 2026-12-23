/** Turns (movement, section, bar) into notes. Pure: same score, same music. */
import { Rng } from '../core/rng';
import type { Movement, Section } from '../score';

export const I = { KICK: 0, SNARE: 1, HAT: 2, ACID: 3, BASS: 4, PAD: 5, PLUCK: 6, BELL: 7, RISER: 8, IMPACT: 9, DRONE: 10, PERC: 11, SUPERSAW: 12, CHOIR: 13, EPIANO: 14, STRINGS: 15, CLAP: 16, MARIMBA: 17, TOM: 18, SHIMMER: 19 } as const;
export interface Note { beat: number; inst: number; freq: number; dur: number /* beats */; vel: number; a: number; b: number; c: number }

const SCALES = { major: [0, 2, 4, 5, 7, 9, 11], lydian: [0, 2, 4, 6, 7, 9, 11], mixolydian: [0, 2, 4, 5, 7, 9, 10], dorian: [0, 2, 3, 5, 7, 9, 10], aeolian: [0, 2, 3, 5, 7, 8, 10], phrygian: [0, 1, 3, 5, 7, 8, 10], hijaz: [0, 1, 4, 5, 7, 8, 10] };
type Scale = keyof typeof SCALES;
const MOOD: Record<string, Scale[]> = { joy: ['major', 'lydian', 'mixolydian'], bright: ['major', 'lydian', 'mixolydian', 'dorian'], tender: ['major', 'dorian', 'lydian'], mystic: ['dorian', 'lydian', 'hijaz'], machine: ['dorian', 'aeolian', 'mixolydian'], dark: ['aeolian', 'dorian', 'phrygian'] };
/** four-chord loops as scale degrees; none of them lands on a diminished or augmented triad */
const PROGS: Record<Scale, number[][]> = {
  major: [[0, 4, 5, 3], [3, 4, 2, 5], [5, 3, 0, 4], [3, 0, 4, 5], [0, 2, 3, 4], [1, 4, 0, 5]],
  lydian: [[0, 1, 5, 4], [0, 1, 2, 1], [5, 4, 0, 1], [0, 4, 1, 5]],
  mixolydian: [[0, 6, 3, 0], [3, 0, 6, 3], [0, 4, 3, 6], [5, 3, 0, 6]],
  dorian: [[0, 3, 6, 2], [0, 2, 3, 3], [0, 6, 3, 0], [0, 3, 0, 6]],
  aeolian: [[0, 5, 2, 6], [5, 6, 0, 0], [0, 2, 6, 5], [3, 5, 0, 6], [5, 2, 6, 0]],
  phrygian: [[0, 1, 2, 1], [0, 5, 6, 0], [0, 2, 1, 0]],
  hijaz: [[0, 1, 0, 6], [0, 1, 3, 0], [0, 3, 6, 0]],
};
/** kick and snare are two alternating bars; every kick bar starts on the one */
const GROOVES = [
  { name: 'four', kick: [[0, 4, 8, 12], [0, 4, 8, 12]], snare: [4, 12], ghost: [] as number[], snareVel: 0.5, clap: 0.78, swing: 0 },
  { name: 'breaks', kick: [[0, 10], [0, 6, 10]], snare: [4, 12], ghost: [7, 9, 15], snareVel: 0.82, clap: 0, swing: 0.1 },
  { name: 'garage', kick: [[0, 10], [0, 7, 10]], snare: [4, 12], ghost: [], snareVel: 0.48, clap: 0.8, swing: 0.32 },
  { name: 'half', kick: [[0, 7], [0, 3, 10]], snare: [8], ghost: [15], snareVel: 0.72, clap: 0.62, swing: 0.2 },
  { name: 'tribal', kick: [[0, 4, 8, 12], [0, 4, 8, 11, 12]], snare: [4, 12], ghost: [], snareVel: 0.46, clap: 0.6, swing: 0.14 },
];
const LEADS = [I.SUPERSAW, I.EPIANO, I.MARIMBA, I.CHOIR, I.BELL];
/** singable one-bar rhythms as [step, length]; calls move, answers breathe */
const CALLS = [[[0, 3], [3, 3], [6, 2], [8, 4], [12, 4]], [[0, 2], [2, 2], [4, 4], [10, 2], [12, 4]], [[0, 6], [6, 2], [8, 6], [14, 2]], [[0, 4], [4, 2], [6, 2], [8, 8]], [[0, 3], [3, 5], [8, 3], [11, 5]], [[0, 2], [3, 3], [6, 2], [8, 2], [11, 3], [14, 2]], [[0, 2], [2, 2], [4, 2], [6, 6], [12, 2], [14, 2]]];
const ANSWERS = [[[0, 4], [4, 4], [8, 8]], [[0, 6], [6, 6], [12, 4]], [[2, 2], [4, 2], [6, 4], [10, 6]], [[0, 3], [3, 3], [6, 10]], [[0, 2], [2, 2], [4, 6], [12, 4]]];
const STABS = [[2, 6, 10, 14], [0, 3, 6, 10, 12], [3, 6, 11, 14], [0, 6, 8, 14], [2, 5, 10, 13]];

const midi = (m: number) => 440 * 2 ** ((m - 69) / 12);
const mod = (a: number, n: number) => ((a % n) + n) % n;
const euclid = (k: number, n: number, rot = 0) => Array.from({ length: n }, (_, i) => ((((i + rot) % n) * k) % n) < k);
const near = (pc: number, centre: number) => pc + 12 * Math.round((centre - pc) / 12);

interface Mel { step: number; deg: number; len: number }
interface Chord { deg: number; pad: number[]; sus: number[]; triad: number[]; high: number[]; counter: number; bass: number }

class Voice { // everything about a movement's music that stays fixed for its duration
  key: number; scale: number[]; chordBars: number; chords: Chord[]; hook: Mel[][]; groove: (typeof GROOVES)[number]; lead: number; soft: number; arp: number[]; arpGate: boolean[]; bass: number; stab: number[]; marimba: number; acid: { d: number; on: boolean; acc: boolean; slide: boolean }[] | null; perc: boolean[]; percTune: number[]; hats: number; drone: boolean; tone: Record<string, number>;
  constructor(m: Movement) {
    const r = new Rng(m.musicSeed), mood: string = m.theme.mood;
    // rotate by movement index (offset per score) so neighbours always differ in groove and lead
    const o = new Rng(m.musicSeed.split('/')[0]), turn = m.index + o.int(0, 24);
    this.groove = GROOVES[mod(turn * 2, GROOVES.length)]; this.lead = LEADS[mod(turn * 3 + o.int(0, 4), LEADS.length)];
    this.soft = this.lead === I.SUPERSAW ? I.EPIANO : this.lead;
    const name = r.pick(MOOD[mood] ?? MOOD.bright); this.scale = SCALES[name]; this.key = 62 + r.int(0, 11);
    const prog = r.pick(PROGS[name]); this.chordBars = r.pick([1, 2, 2]);
    // harmony, voice-led around the loop
    let centre = 63, counter = 76;
    this.chords = prog.map((deg) => {
      const n = (d: number) => this.note(deg + d), root = n(0), triad = [0, 2, 4].map(n);
      const nine = n(8) - root === 14 ? 8 : 6, color = r.pick([6, nine, nine, 0]);
      const voice = (ns: number[]) => ns.map((t) => near(t, centre)).sort((a, b) => a - b);
      const pad = voice(triad); if (color) { let c = near(n(color), centre + 5); while (pad.some((x) => Math.abs(x - c) < 2)) c += 12; pad.push(c); }
      const sus = voice([n(0), n(3) - root === 5 ? n(3) : n(4), n(4), n(0) + 12]);
      const tri = voice(triad); centre = 0.6 * (tri.reduce((a, b) => a + b, 0) / 3) + 0.4 * 63;
      const high = [...tri, tri[0] + 12];
      counter = [2, 4, 0].map((d) => near(n(d), counter)).sort((a, b) => Math.abs(a - counter) - Math.abs(b - counter) || a - b)[counter > 79 ? 1 : 0];
      counter = near(counter, 0.7 * counter + 0.3 * 77);
      return { deg, pad, sus, triad: tri, high, counter, bass: 31 + mod(root - 31, 12) };
    });
    this.hook = this.writeHook(r);
    const len = r.pick([16, 12, 6, 8, 5, 7]); this.arp = Array.from({ length: len }, () => r.int(0, 4)); this.arpGate = euclid(r.int(7, 12), 16, r.int(0, 15)); this.bass = r.int(0, 3); this.stab = r.pick(STABS); this.marimba = r.pick([0.1, 0.9]);
    this.acid = mood === 'machine' || r.chance(0.3) ? Array.from({ length: 16 }, () => ({ d: r.pick([0, 0, 0, 2, 4, 7]), on: r.chance(0.62), acc: r.chance(0.3), slide: r.chance(0.25) })) : null;
    this.perc = euclid(r.pick([3, 5, 7, 5]), 16, r.int(0, 15)); this.percTune = Array.from({ length: 5 }, () => r.int(0, 6)); this.hats = r.int(0, 2); this.drone = this.scale[2] === 4; // the drone's harmonics spell a major third
    this.tone = Object.fromEntries(['pad', 'pluck', 'acid', 'perc', 'drone', 'snare', 'grit'].map((k) => [k, r.next()]));
  }
  /** midi note of a scale degree, degree 0 = tonic in the melody register */
  note(deg: number, oct = 0) { const n = this.scale.length; return this.key + 12 * (Math.floor(deg / n) + oct) + this.scale[mod(deg, n)]; }
  chordAt(bar: number) { return this.chords[Math.floor(bar / this.chordBars) % this.chords.length]; }
  /** nearest chord tone (as a scale degree), preferring direction dir */
  snap(deg: number, chord: number, dir = 1) { for (let d = 0; d < 7; d++) for (const x of [deg + d * dir, deg - d * dir]) if ([0, 2, 4].includes(mod(x - chord, 7))) return x; return deg; }

  /** A 4- or 8-bar hook: one call motif, its answer, repeated with variations over the changing chords. */
  private writeHook(r: Rng): Mel[][] {
    const motif = (rhythm: number[][], steps: number[]) => { let o = 0; return rhythm.map(([step, len], i) => { if (i) o = Math.max(-3, Math.min(5, o + r.pick(steps))); return { step, len, o }; }); };
    const call = motif(r.pick(CALLS), [-1, -1, 1, 1, 1, 2, -2, 0]), answer = motif(r.pick(ANSWERS), [-1, -1, -1, -2, 1, 2]);
    const leap = r.int(1, call.length - 1); for (let i = leap; i < call.length; i++) call[i].o += 2;
    const lift = call.map((x, i) => ({ ...x, o: x.o + (i >= call.length - 2 ? 2 : 0) })), climb = answer.map((x) => ({ ...x, o: -x.o }));
    const bars = this.chords.length * this.chordBars;
    const form = bars === 8 ? [call, answer, call, climb, call, answer, lift, answer] : [call, lift, call, answer];
    const home = r.pick([2, 4, 4]);
    let prev = home;
    return form.map((mot, b) => {
      const chord = this.chordAt(b).deg, start = this.snap(home + (b >= bars / 2 && b < bars - 1 ? 2 : 0), chord);
      return mot.map(({ step, len, o }, i) => {
        let deg = start + o; const end = b === bars - 1 && i === mot.length - 1;
        if (end) { const root = chord + 7 * Math.round((prev - chord) / 7); deg = root; }
        else if (step % 4 === 0 || len >= 3 || (step % 4) + len > 4) deg = this.snap(deg, chord, deg >= prev ? 1 : -1);
        while (deg > 10) deg -= 7; while (deg < -2) deg += 7;
        prev = deg; return { step, deg, len };
      });
    });
  }
}
const voices = new Map<string, Voice>();
const voiceOf = (m: Movement) => { let v = voices.get(m.musicSeed); if (!v) { v = new Voice(m); voices.set(m.musicSeed, v); if (voices.size > 4) voices.delete(voices.keys().next().value!); } return v; };

export function composeBar(m: Movement, s: Section, rel: number, beat: number): Note[] {
  const v = voiceOf(m), out: Note[] = [], sb = Math.round((rel - s.at) / 4), bars = s.beats / 4, p = sb / bars, E = s.energy, r = new Rng(`${m.musicSeed}:${Math.round(rel / 4)}`), g = v.groove;
  const si = m.sections.indexOf(s), next = m.sections[si + 1], toDrop = next?.kind === 'drop', last = sb === bars - 1;
  const drop = s.kind === 'drop', build = s.kind === 'build', intro = s.kind === 'intro', brk = s.kind === 'break', outro = s.kind === 'outro';
  const drops = m.sections.filter((x) => x.kind === 'drop'), lastDrop = drops[drops.length - 1], finale = s === lastDrop;
  // the last chorus (and what follows it) lifts a whole tone when the mood can take it
  const lift = ((m.theme.mood as string) === 'joy' || m.theme.mood === 'bright') && !!lastDrop && s.at >= lastDrop.at ? 2 : 0;
  const at = (step: number) => beat + (step + (step % 2 === 1 ? g.swing : 0)) / 4;
  /** drum or effect at a fixed midi pitch */
  const D = (step: number, inst: number, note: number, dur: number, vel: number, a = 0.5, b = 0.5, c = 0.5) => out.push({ beat: at(step), inst, freq: midi(note), dur, vel, a, b, c });
  /** pitched note: follows the key lift */
  const N = (step: number, inst: number, note: number, dur: number, vel: number, a = 0.5, b = 0.5, c = 0.5) => D(step, inst, note + lift, dur, vel, a, b, c);
  const ch = v.chordAt(sb), cd = ch.deg, chordStart = sb % v.chordBars === 0, clen = Math.min(v.chordBars, bars - sb) * 4, pb = sb % v.hook.length;
  const tension = build && last && toDrop; // suspended chord before the drop

  // --- harmony
  if (chordStart || tension) {
    const len = tension ? 4 : Math.min(clen, build && toDrop ? (bars - 1 - sb) * 4 || 4 : clen);
    const pad = tension ? ch.sus : ch.pad;
    const lv = drop ? 0.34 : build ? 0.36 + 0.14 * p : brk ? 0.34 : intro ? 0.46 : 0.42;
    pad.forEach((t, i) => N(0, I.PAD, t, len, lv - i * 0.025, v.tone.pad, drop ? 0.55 : build ? 0.3 + 0.45 * p : 0.35 + 0.2 * p, 0.5));
    if (!drop) (tension ? ch.sus : ch.high).forEach((t, i) => N(0, I.STRINGS, t, len, (brk ? 0.42 : intro ? 0.36 : 0.4 + 0.25 * p) - i * 0.02, 0.35 + 0.35 * (build ? p : E), brk || intro ? 0.6 : 0.15, i / 3));
    if (brk || (finale && !last) || (outro && p < 0.5)) ch.triad.forEach((t, i) => N(0, I.CHOIR, t, len, finale ? 0.34 : 0.36, brk ? 0.3 + 0.6 * p : 0.95, 0.3, i / 2));
  }
  if ((intro || brk) && sb % 4 === 0) { // tonic pedal under the changing chords
    const root = v.chords[0].bass + 12, len = Math.min(4, bars - sb) * 4 - 1;
    if (v.drone) N(0, I.DRONE, root, len, 0.24, 0.25 + 0.3 * v.tone.drone, 0.3 + v.tone.drone * 0.4);
    else N(0, I.STRINGS, mod(v.key, 12) + 48, len, 0.3, 0.15, 0.8, 0.5);
  }

  // --- low end
  const kicks = drop || (build && !(last && toDrop)) || (outro && p < 0.75) || (intro && E > 0.2 && p >= 0.5);
  const gap = last && !!next && !drop ? 16 : drop && last ? 12 : 16; // drops breathe before they leave
  if (kicks) {
    const pat = drop || (build && p >= 0.5) ? g.kick[sb % 2] : g.name === 'half' ? [0] : [0, 4, 8, 12];
    for (const k of pat) if (k < gap) D(k, I.KICK, mod(v.key - 31, 12) + 31, 0.5, drop ? (k % 4 === 0 ? 1 : 0.82) : 0.5 + 0.35 * p, 0.55, drop ? 0.32 : 0.45, 0.75);
  }
  if (drop || (build && p >= 0.5 && !(last && toDrop))) {
    const root = build ? v.chords[0].bass : ch.bass, grit = 0.15 + 0.3 * E * v.tone.grit;
    for (let k = 0; k < 16; k++) {
      const q = k % 4; let on = false, n = root, l = 0.22;
      if (build) { on = q === 2 || (p >= 0.75 && q !== 0); }
      else if (g.name === 'half') { on = [0, 3, 6, 10, 12].includes(k); l = k === 0 ? 0.65 : 0.4; if (k === 6 || k === 12) n += 12; }
      else if (v.bass === 0) on = q !== 0;
      else if (v.bass === 1) { on = q === 2; l = 0.42; }
      else if (v.bass === 2) { on = q >= 2; if (q === 3) n += 12; }
      else { on = [2, 3, 6, 10, 11, 14].includes(k); if (k === 11) n += 12; if (k === 14) n = root + 7; }
      if (on) N(k, I.BASS, n, l, (q === 2 ? 0.86 : 0.72) * (drop ? 1 : 0.65), grit);
    }
  }
  if (brk && chordStart) N(0, I.BASS, ch.bass, clen * 0.92, 0.3, 0.05);

  // --- drums
  const hatLv = drop ? 1 : build ? 0.4 + 0.5 * p : (intro && E > 0.2 && p >= 0.5) || (outro && p < 0.5) ? 0.35 : 0;
  if (hatLv) for (let k = 0; k < 16; k++) {
    if (last && toDrop && k >= 8) break;
    const q = k % 4, open = q === 2 && g.name !== 'breaks' && g.name !== 'half';
    if (open) D(k, I.HAT, 90, drop ? 0.3 : 0.12, 0.62 * hatLv, 0.55, 0.55);
    else if ((g.name === 'breaks' || g.name === 'half') && k % 2 === 0) D(k, I.HAT, 96, q === 2 ? 0.14 : 0.06, (q === 2 ? 0.55 : 0.4) * hatLv, 0.6, 0.45);
    else if ((v.hats > 0 || g.name === 'tribal' || g.name === 'garage') && (drop || p > 0.4)) D(k, I.HAT, 96, 0.05, (0.2 + 0.14 * r.next()) * hatLv * (q === 0 ? 0.7 : 1), 0.75, 0.3 + 0.4 * r.next());
  }
  if (drop && g.name === 'half' && sb % 2) for (const k of [13, 15]) D(k, I.HAT, 96, 0.04, 0.3, 0.8, 0.65);
  if (drop || (build && p >= 0.5 && !(last && toDrop))) {
    for (const k of g.snare) if (k < gap) {
      D(k, I.SNARE, 55, 0.3, g.snareVel * (drop ? 1 : 0.65), 0.15 + 0.4 * v.tone.snare, 0.45);
      if (g.clap) D(k, I.CLAP, 60, 0.25, g.clap * (drop ? 1 : 0.6), v.tone.snare, finale ? 0.55 : 0.35);
    }
    if (drop) for (const k of g.ghost) if (r.chance(0.7)) D(k, I.SNARE, 57, 0.1, 0.2, 0.1, 0.5);
  }
  if (last && toDrop) { // the roll
    for (let k = 0; k < 16; k += k < 8 ? 2 : 1) D(k, I.SNARE, 55 + k / 3, 0.12, 0.2 + 0.45 * (k / 16), 0.2, 0.5);
    for (const k of [12, 14, 15]) D(k, I.CLAP, 60, 0.2, 0.3 + k / 40, 0.6, 0.5);
  }
  const fill = (last && !!next) || (drop && sb % 8 === 7);
  const toms = (steps: number[], lv: number) => steps.forEach((k, i) => { const x = i / Math.max(1, steps.length - 1); N(k, I.TOM, ch.bass + 12 + [12, 7, 7, 0][Math.round(x * 3)], 0.3, lv * (0.8 + 0.2 * x), 0.4, 0.45, 0.15 + 0.7 * x); });
  if (fill && !intro) toms(toDrop ? [10, 11, 13, 14] : drop && !last ? [13, 14, 15] : [8, 11, 12, 14, 15], brk ? 0.4 : 0.66);
  else if (g.name === 'tribal' && (drop || (build && p >= 0.5))) toms(sb % 2 ? [3, 6, 10, 14, 15] : [3, 6, 11, 14], 0.42);
  if (drop || (build && p >= 0.25)) v.perc.forEach((on, k) => { if (on && r.chance(0.85)) N(k, I.PERC, v.note(v.percTune[k % 5], 1), 0.15, (0.2 + 0.18 * r.next()) * (0.5 + 0.5 * E), v.tone.perc, 0.4 + 0.3 * r.next(), 0.2 + 0.6 * ((k * 5) % 16) / 16); });

  // --- stabs, arps, sparkle
  if (drop) for (const k of v.stab) if (k < gap) ch.pad.forEach((t, i) => N(k, I.SUPERSAW, t, 0.32, (finale ? 0.57 : 0.51) - i * 0.02 + (k === 0 ? 0.06 : 0), 0.5 + 0.2 * v.tone.pad + (finale ? 0.1 : 0), 0.12, 0.6));
  if (drop && sb === 0) ch.high.forEach((t) => N(0, I.SUPERSAW, t, 3, 0.4, 0.75, 0.45, 0.8));
  const arpLv = build ? 0.34 + 0.26 * p : drop ? (finale ? 0.4 : p >= 0.5 ? 0.44 : 0) : intro && p >= 0.25 ? 0.3 : brk && p >= 0.5 ? 0.3 : outro ? 0.3 : 0;
  if (arpLv) for (let k = 0; k < 16; k++) { const i = sb * 16 + k; if (!v.arpGate[k] || ((intro || brk || outro) && k % 2)) continue; const d = v.arp[i % v.arp.length]; N(k, I.PLUCK, v.note(cd + [0, 2, 4, 7, 9][d], drop && i % 64 >= 48 ? 1 : 0), 0.22, arpLv * (k % 4 === 0 ? 1 : 0.75), v.tone.pluck, (drop || build ? 0.35 : 0.2) + 0.35 * (build ? p : 0.5), 0.5 + 0.38 * Math.sin(i * 2.399)); }
  const dust = intro ? 0.42 : brk ? 0.4 : outro ? 0.36 : finale ? 0.3 : 0;
  if (dust) for (let k = 0; k < 16; k += finale || p >= 0.5 ? 1 : 2) { const i = sb * 16 + k, t = ch.high[(i * 3 + Math.floor(i / 8)) % 4]; if (r.chance(finale ? 0.5 : 0.65)) N(k, I.SHIMMER, t + (i % 5 === 0 ? 24 : 12), 0.25, dust * (0.6 + 0.4 * r.next()), 0.3 + 0.4 * r.next(), 0.35 + 0.4 * r.next(), 0.5 + 0.45 * Math.sin(i * 2.1)); }
  if (v.acid && ((drop && !finale && p >= 0.5) || (build && E > 0.55))) v.acid.forEach((n, k) => { if (!n.on) return; N(k, I.ACID, ch.bass + 12 + v.note(cd + n.d) - v.note(cd), n.slide ? 0.34 : 0.17, (n.acc ? 0.62 : 0.42) * (build ? 0.5 + 0.5 * p : 1), v.tone.acid, 0.2 + 0.35 * (build ? p : 0.5 - 0.5 * Math.cos(p * 6.283)) + (n.acc ? 0.1 : 0), 0.55); });

  // --- the hook
  const phrase = v.hook[pb];
  const sing = (inst: number, step: number, note: number, len: number, vel: number) => {
    if (inst === I.SUPERSAW) N(step, inst, note, len * 0.23, Math.min(1, vel * 1.25), 0.6 + (finale ? 0.12 : 0), 0.85, 0.3);
    else if (inst === I.EPIANO) N(step, inst, note, len * 0.25, Math.min(1, vel * 1.15), 0.7, 0.4, 0.45);
    else if (inst === I.MARIMBA) N(step, inst, note + (v.key < 68 ? 12 : 0), len * 0.25, Math.min(1, vel * 1.2), v.marimba, 0.65, 0.58);
    else if (inst === I.CHOIR) { N(step, inst, note, len * 0.24, Math.min(1, vel * 1.3), 0.95, 0.15, 0.5); N(step, I.PLUCK, note, 0.25, vel * 0.8, 0.8, 0.5, 0.5); }
    else N(step, I.BELL, note, len * 0.23, vel * 0.9, 0.62, 0.45, 0.5);
  };
  if (drop) for (const n of phrase) {
    if (n.step >= gap) continue;
    const note = v.note(n.deg), lead = v.lead;
    sing(lead, n.step, note, n.len, 0.8);
    if (lead !== I.SUPERSAW) N(n.step, I.SUPERSAW, note, n.len * 0.22, finale ? 0.52 : 0.34, 0.5, 0.7, 0.35);
    if (finale || (p >= 0.5 && s.beats > 32)) { // harmony: the chord tone a third or so below
      const h = n.len >= 3 || n.step % 4 === 0 ? v.snap(n.deg - 2, cd, -1) : n.deg - 2;
      sing(lead === I.MARIMBA || lead === I.BELL ? I.EPIANO : lead, n.step, v.note(h), n.len, 0.5);
    }
    if (finale) N(n.step, lead === I.BELL ? I.MARIMBA : I.BELL, note + 12, n.len * 0.22, 0.26, 0.3, 0.4, 0.5);
  }
  if (finale && chordStart) N(0, I.STRINGS, ch.counter, clen, 0.55, 0.85, 0.2, 0.5); // counter-melody
  if (finale && pb % 2 === 1) for (const [k, i] of [[10, 0], [11, 1], [13, 2], [14, 3]]) N(k, I.EPIANO, ch.high[i] + 12, 0.25, 0.34, 0.5, 0.5, 0.2 + i * 0.2);
  if (build && !(last && toDrop) && (p >= 0.5 || bars <= 4) && pb % 2 === 0) { // tease the first motif, sequenced onto this chord
    const up = mod(cd - v.chords[0].deg, 7), shift = up > 3 ? up - 7 : up;
    for (const n of v.hook[0]) sing(v.lead === I.SUPERSAW ? I.SUPERSAW : v.soft, n.step, v.note(n.deg + shift), n.len, 0.34 + 0.24 * p);
  }
  if (brk || (intro && p >= 0.5) || (outro && p < 0.75)) for (const n of phrase) sing(v.soft, n.step, v.note(n.deg), n.len, (brk ? 0.5 : intro ? 0.4 : 0.42 * (1 - p * 0.6)));

  // --- gestures
  if (toDrop && sb === Math.max(0, bars - 4)) N(0, I.RISER, v.chords[0].bass + 12, Math.min(4, bars) * 4, 0.6, 0.35, 0.6);
  if (drop && sb === 0) { N(0, I.IMPACT, v.chords[0].bass, 8, 0.95); D(0, I.CLAP, 60, 0.5, 0.7, 0.8, 1); }
  else if (sb === 0) N(0, I.IMPACT, v.chords[0].bass, 6, 0.36);
  return out;
}

/** What the viewer's touch sounds like: a chord tone chosen by height, on an instrument that suits the movement. */
export function touchNote(m: Movement, s: Section, rel: number, x: number, y: number): Note[] {
  const v = voiceOf(m), ch = v.chordAt(Math.round((rel - (rel % 4) - s.at) / 4)), drops = m.sections.filter((q) => q.kind === 'drop'), last = drops[drops.length - 1], lift = (m.theme.mood === 'joy' || m.theme.mood === 'bright') && !!last && s.at >= last.at ? 2 : 0;
  const k = Math.min(11, Math.max(0, Math.floor(y * 12))), n = ch.triad[k % 3] + 12 * (Math.floor(k / 3) - 0) + lift, inst = [I.MARIMBA, I.BELL, I.EPIANO][Math.floor(v.tone.grit * 3)] ?? I.BELL, note = (beat: number, d: number, vel: number): Note => ({ beat, inst, freq: midi(Math.min(98, n + d)), dur: 1, vel, a: 0.5, b: 0.55, c: x });
  return [note(0, 0, 0.62), note(0.375, 12, 0.26), { ...note(0, 12, 0.22), inst: I.SHIMMER, dur: 1.5 }];
}
