/** The soundtrack's timings (public/making-of/film.json, made by tools/making-of/build.mjs) and ways to ask about them. */
export interface Line { id: string; ch: string; t: number; d: number; text: string; at: number[] }
export interface Film {
  bpm: number; dur: number; chapters: { id: string; title: string; t0: number; t1: number }[]; lines: Line[]; swells: { ch: string; i: number; t0: number; t1: number }[];
  beats: Record<'kick' | 'snare' | 'hat', [number, number][]>; notes: [t: number, inst: number, midi: number, dur: number, vel: number][]; voice: string;
}

export const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
/** 0 before a, 1 after b, eased between */
export const ramp = (t: number, a: number, b: number) => { const x = clamp((t - a) / (b - a || 1e-6)); return x * x * (3 - 2 * x); };
/** fades in at a, out at b */
export const span = (t: number, a: number, b: number, i = 0.5, o = i) => Math.min(ramp(t, a, a + i), 1 - ramp(t, b - o, b));
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;
/** arrives with a small overshoot */
export const pop = (t: number, a: number, d = 0.45) => { const x = clamp((t - a) / d); return x <= 0 ? 0 : 1 + 2.2 * (x - 1) ** 3 + 1.2 * (x - 1) ** 2; };

export class Cue {
  private lines = new Map<string, Line>(); private env: Uint8Array;
  constructor(readonly film: Film) { for (const l of film.lines) this.lines.set(l.id, l); this.env = Uint8Array.from(atob(film.voice), (c) => c.charCodeAt(0)); }
  private line(id: string) { const l = this.lines.get(id); if (!l) throw new Error(`no line ${id} in film.json; run node tools/making-of/build.mjs`); return l; }
  /** when a line starts, and when it ends */
  L(id: string) { return this.line(id).t; }
  E(id: string) { const l = this.line(id); return l.t + l.d; }
  /** when a word is spoken: the nth word of the line containing `s` */
  W(id: string, s: string, n = 0) { const l = this.line(id); let k = 0; const i = l.text.split(/\s+/).findIndex((w) => w.toLowerCase().includes(s.toLowerCase()) && k++ === n); if (i < 0) console.warn(`making-of: "${s}" is not in ${id}`); return l.t + (l.at[Math.max(0, i)] ?? 0); }
  swell(ch: string, i = 0) { const s = this.film.swells.find((x) => x.ch === ch && x.i === i); if (!s) throw new Error(`no swell in ${ch}`); return s; }
  chapter(id: string) { return this.film.chapters.find((c) => c.id === id)!; }
  chapterAt(t: number) { const c = this.film.chapters; let k = c[0]; for (const x of c) if (x.t0 <= t) k = x; return k; }
  lineAt(t: number) { let k: Line | null = null; for (const l of this.film.lines) if (l.t - 0.05 <= t) k = l; else break; return k && t < k.t + k.d + 0.35 ? k : null; }
  /** loudness of the narrator, 0..1 */
  voice(t: number) { const i = Math.floor(t * 30); let s = 0; for (let k = -1; k <= 2; k++) s += this.env[i + k] ?? 0; return clamp(s / 4 / 190); }
  private last(a: [number, number][], t: number) { let lo = 0, hi = a.length; while (lo < hi) { const m = (lo + hi) >> 1; if (a[m][0] <= t) lo = m + 1; else hi = m; } return a[lo - 1]; }
  hit(k: 'kick' | 'snare' | 'hat', t: number, decay: number) { const h = this.last(this.film.beats[k], t); return h ? h[1] * Math.exp(-(t - h[0]) * decay) : 0; }
}
