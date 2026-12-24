/**
 * The score: an endless, seed-deterministic sequence of movements. Each movement fixes a theme, tempo,
 * harmony, palettes, an energy curve in sections, and a shot list cut to those sections.
 */
import { Rng } from './core/rng';
import { makePalette, type Palette } from './core/palette';
import { FIELD_COST, FIELD_IDS, type FieldId } from './fields/fields';
import { SCENES, sceneById } from './scenes';
import type { SceneDef } from './core/types';
import { THEMES, type MovementTheme } from './words';

export type SectionKind = 'intro' | 'build' | 'drop' | 'break' | 'outro';
export interface Section { kind: SectionKind; at: number; beats: number; energy: number }
export interface Phase { at: number; warp: number; warpAmt: number; warpP: number[]; fb: number; fbP: number[]; style: number }
export interface ShotSpec {
  seed: string; at: number; beats: number; a: string; b: string | null; mix: number; mixAmt: number; field: FieldId; fieldAmt: number;
  palette: Palette; phases: Phase[]; trans: number; transBeats: number; crt: number; variant?: string;
}
export interface Movement {
  index: number; theme: MovementTheme; start: number; beats: number; bpm: number; sections: Section[]; shots: ShotSpec[]; musicSeed: string;
}

export const WARPS = ['none', 'kaleidoscope', 'droste', 'mirror folds', 'liquid lens', 'inversion', 'little planet', 'compound eye'];
export const MIXES = ['solo', 'depth key', 'additive', 'lens', 'field mask', 'brightest'];
export const STYLES = ['none', 'impasto', 'pointillist', 'four-colour press', 'woodblock', 'leaded glass', 'plastic bricks', 'knitted', 'neon', 'terminal', 'smalti mosaic', 'watercolour'];
export const TRANSITIONS = ['luma fade', 'reaction dissolve', 'depth swallow', 'melt', 'shatter', 'dive', 'drain', 'hex flip', 'glitch', 'datamosh', 'iris', 'ink', 'white-out', 'curtain', 'spiral', 'bleed'];

const FORMS: [SectionKind, number, number][][] = [
  [['intro', 8, 0.18], ['build', 8, 0.5], ['drop', 16, 0.92], ['break', 8, 0.3], ['build', 4, 0.62], ['drop', 16, 1], ['outro', 4, 0.4]],
  [['intro', 4, 0.22], ['build', 8, 0.55], ['drop', 8, 0.85], ['break', 8, 0.25], ['build', 8, 0.6], ['drop', 16, 1], ['outro', 4, 0.35]],
  [['intro', 8, 0.25], ['drop', 8, 0.75], ['break', 4, 0.35], ['build', 8, 0.6], ['drop', 16, 0.95], ['outro', 8, 0.3]],
  [['break', 12, 0.28], ['build', 8, 0.55], ['drop', 16, 0.9], ['outro', 8, 0.35]],
];

/** Overrides: `trans` for development (`?ft=n`), `calm` swaps flashing transitions for a plain fade. */
export const FORCE: { trans?: number; calm?: boolean; style?: number; warp?: number; /** supersampling, when filming */ ss?: number } = {};

/** Scenes that are already a complete picture are layered less often. */
const d2 = (d: SceneDef) => d.tags.includes('joy') || ['nave', 'aurora'].includes(d.id);

export class Score {
  readonly movements: Movement[] = [];
  private r: Rng; private sceneAge = new Map<string, number>(); private fieldAge = new Map<string, number>(); private warpAge = new Map<number, number>(); private transAge = new Map<number, number>(); private styleAge = new Map<number, number>(); private n = 0; private themes: MovementTheme[] = [];
  constructor(readonly seed: string) { this.r = new Rng(seed); this.extend(); }

  /** Movement and section sounding at an absolute beat (generating more future if needed). */
  at(beat: number): { m: Movement; s: Section; rel: number } {
    for (;;) { const last = this.movements[this.movements.length - 1]; if (beat < last.start + last.beats) break; this.extend(); }
    let m = this.movements[0]; for (const x of this.movements) if (x.start <= beat) m = x;
    const rel = beat - m.start; let s = m.sections[0]; for (const x of m.sections) if (x.at <= rel) s = x;
    return { m, s, rel };
  }
  /** Pull the entire future (and the current movement's origin) earlier. */
  shift(from: Movement, beats: number) { for (const m of this.movements) if (m.index >= from.index) m.start -= beats; }
  prune(beat: number) { while (this.movements.length > 2 && this.movements[1].start < beat - 64) this.movements.shift(); }

  private fresh<K>(age: Map<K, number>, k: K, span: number) { const a = age.get(k); return a === undefined ? 1.6 : Math.min(1, (this.n - a) / span) ** 2; }

  private extend() {
    const r = this.r, prev = this.movements[this.movements.length - 1];
    if (!this.themes.length) this.themes = r.shuffle(THEMES);
    if (!prev) { const i = this.themes.findIndex((t) => t.cast && t.mood === 'joy'); this.themes.push(...this.themes.splice(i, 1)); } // open with something generous
    const theme = this.themes.pop()!, bpm = Math.round(r.range(...theme.bpm));
    let at = 0; const sections = r.pick(FORMS).map(([kind, bars, energy]) => { const s = { kind, at, beats: bars * 4, energy }; at += bars * 4; return s; });
    const palettes = [makePalette(r), makePalette(r), makePalette(r)];
    const m: Movement = { index: prev ? prev.index + 1 : 0, theme, start: prev ? prev.start + prev.beats : 0, beats: at, bpm, sections, shots: [], musicSeed: `${this.seed}/${this.movements.length}/${r.next()}` };
    let role = 0; const offset = theme.cast && prev && r.chance(0.3) ? r.int(1, 3) : 0;
    sections.forEach((s, si) => {
      const cuts: number[] = []; let left = s.beats;
      if (s.kind === 'drop' && s.beats >= 64 && r.chance(0.6)) { // a montage: rapid cuts, then a long payoff
        const rapid = r.pick([[8, 8, 8, 8], [16, 8, 8], [8, 8, 16]]); cuts.push(...rapid); left -= 32; }
      while (left > 0) { const c = left <= 32 ? left : r.pick([32, 32, 32, 48, 24]); const k = left - c > 0 && left - c < 16 ? left : c; cuts.push(k); left -= k; }
      if (s.kind === 'drop' && s.beats === 64 && cuts.length === 1) cuts.splice(0, 1, 32, 32);
      let t = s.at; cuts.forEach((beats, ci) => { m.shots.push(this.shot(r, theme, s, t, beats, r.pick(palettes), ci === 0, si === 0 && ci === 0, theme.cast?.[(role++ + offset) % theme.cast.length])); t += beats; });
    });
    this.movements.push(m);
  }

  private shot(r: Rng, theme: MovementTheme, s: Section, at: number, beats: number, palette: Palette, first: boolean, opening: boolean, want?: string): ShotSpec {
    this.n++;
    const hot = s.energy > 0.7, short = beats <= 8;
    const pick = (ok: (d: SceneDef) => boolean) => { const c = SCENES.filter(ok); return r.weighted(c, (d) => this.fresh(this.sceneAge, d.id, 13) * (d.tags.some((t) => theme.tags.includes(t)) ? 3 : 1) * (d.id === 'retro' ? 0.45 : 1) + 1e-4); };
    const a = (want && sceneById(want)) || pick((d) => !(short && d.id === 'mandel') && !(opening && d.id === 'retro')); this.sceneAge.set(a.id, this.n);
    let field = r.weighted(a.fields ? (a.fields as FieldId[]) : FIELD_IDS, (f) => this.fresh(this.fieldAge, f, 6) * (short && FIELD_COST[f] > 1 ? 0.3 : 1) + 1e-3);
    // second layer
    let b: SceneDef | null = null, mix = 0; const budget = 3.9 - a.cost - FIELD_COST[field];
    if (a.id !== 'retro' && r.chance(short ? 0.3 : d2(a) ? 0.28 : 0.6)) {
      mix = r.weighted([1, 2, 3, 4, 5], (k) => [0, a.front ? 3 : 0, 2.4, 1.5, a.cost < 1.6 ? 1.3 : 0.2, 0.8][k]);
      const fits = (d: SceneDef) => d.id !== a.id && d.id !== 'retro' && d.id !== 'mandel' && d.cost <= budget && (mix === 1 ? !!d.back : mix === 4 ? true : ['particles', 'polytope', 'pulsar', 'swarm', 'voxel', 'butterflies', 'bubbles', 'shoal'].includes(d.id) || (mix === 3 && d.id === 'hyper'));
      if (SCENES.some(fits)) { b = pick(fits); this.sceneAge.set(b.id, this.n); } else mix = 0;
    }
    if (field === 'physarum' && a.cost + (b?.cost ?? 0) > 3) field = 'turing';
    this.fieldAge.set(field, this.n);
    // phases: the space itself changes every few bars
    const phases: Phase[] = [], step = short ? beats : hot ? r.pick([8, 8, 16]) : r.pick([16, 32]);
    for (let t = 0, i = 0; t < beats; t += step, i++) {
      const can = !a.noWarp && !(beats > 16 && r.chance(d2(a) ? (i === 0 ? 0.95 : 0.6) : i === 0 ? 0.65 : 0)); let warp = 0;
      if (can && r.chance(hot ? 0.66 : 0.48)) { warp = r.weighted([1, 2, 3, 4, 5, 6, 7], (w) => this.fresh(this.warpAge, w, 5) * [0, 1.5, 1.5, 0.9, 1.1, 0.8, 0.7, 0.7][w] + 1e-3); this.warpAge.set(warp, this.n); }
      const fbOn = r.chance((hot ? 0.5 : 0.42) * (d2(a) ? 0.55 : 1));
      phases.push({ at: t, warp, warpAmt: warp === 4 ? r.range(0.5, 1) : 1, warpP: [r.next(), r.next(), r.next(), r.next()], fb: fbOn ? r.range(0.55, 0.9) : 0, fbP: [r.range(-0.012, 0.03), r.range(-0.02, 0.02), r.range(-0.07, 0.07), r.chance(0.5) ? r.range(0, 1) : 0], style: 0 });
    }
    // sometimes the whole picture changes medium, for part of a shot or all of it
    if (r.chance(short ? 0.22 : 0.36) && !(opening && r.chance(0.6))) { const st = r.weighted(STYLES.map((_, i) => i), (i) => (i ? this.fresh(this.styleAge, i, 9) : 0)); this.styleAge.set(st, this.n); const from = phases.length > 1 ? r.int(0, phases.length - 1) : 0, to = r.chance(0.35) ? from + 1 : phases.length; phases.forEach((p, i) => { if (i >= from && i <= to) { p.style = st; p.fb = 0; if (p.warp > 3) p.warp = 0; } }); }
    // how we get here
    let trans = r.weighted(TRANSITIONS.map((_, i) => i), (i) => this.fresh(this.transAge, i, 7) * (i === 12 ? 0 : i === 0 ? 0.5 : i === 8 ? (hot ? 1.2 : 0.4) : 1) + 1e-4), transBeats = short ? r.pick([1, 2]) : hot ? r.pick([2, 4, 4]) : r.pick([4, 8, 8]);
    if (short) trans = r.pick([5, 8, 10, 4, 13, 12]);
    if (s.kind === 'drop' && first) { trans = r.pick([12, 12, 5, 4]); transBeats = trans === 12 ? 4 : 2; }
    if (FORCE.trans !== undefined) { trans = FORCE.trans; transBeats = 4; }
    if (FORCE.calm && [8, 12].includes(trans)) trans = 0;
    this.transAge.set(trans, this.n);
    const amt = a.field ?? [0, 1];
    return { seed: `${this.seed}:${this.n}:${r.next()}`, at, beats, a: a.id, b: b?.id ?? null, mix, mixAmt: r.range(0.7, 1.3), field, fieldAmt: r.range(amt[0], amt[1]), palette, phases, trans, transBeats, crt: a.id === 'retro' ? 1 : r.chance(0.05) ? 0.7 : 0 };
  }
}

/** A fixed single shot for development and for `?scene=` links. */
export function customShot(q: URLSearchParams, seed: string): ShotSpec {
  const r = new Rng(seed), num = (k: string, d: number) => (q.has(k) ? +q.get(k)! : d), a = q.get('scene')!.split(':');
  const d = sceneById(a[0]); if (!d) throw new Error(`unknown scene ${a[0]}`);
  return { seed, at: 0, beats: num('beats', 64), a: a[0], variant: a[1] ?? q.get('variant') ?? undefined, b: q.get('b'), mix: num('mix', q.get('b') ? 1 : 0), mixAmt: 1, field: (q.get('field') as FieldId) ?? r.pick((d.fields as FieldId[]) ?? FIELD_IDS), fieldAmt: num('amt', d.field ? (d.field[0] + d.field[1]) / 2 : 0), palette: makePalette(new Rng(q.get('pal') ?? seed + 'p')),
    phases: [{ at: 0, warp: num('warp', 0), warpAmt: 1, warpP: [r.next(), r.next(), r.next(), r.next()], fb: num('fb', 0), fbP: [0.015, 0.006, 0.03, 0.5], style: num('style', 0) }], trans: num('trans', 0), transBeats: 4, crt: num('crt', a[0] === 'retro' ? 1 : 0) };
}
