/** Two eyes on one screen: `?stereo` in the address bar. */
const LOOKS = { cross: 'side by side, for crossed eyes', parallel: 'side by side', tv: 'side by side, squeezed', red: 'red-cyan glasses', mirror: 'for a mirror between the eyes' } as const;
export type Look = keyof typeof LOOKS;

export class Stereo {
  readonly name: string; /** see stereo.glsl */ readonly mode: number;
  constructor(readonly look: Look, /** 1 is comfortable; 0 is flat */ readonly depth: number, /** mirror: the black strip down the middle, as a fraction of the screen */ readonly gap = 0) { this.name = LOOKS[look]; this.mode = look === 'cross' ? 1 : look === 'red' ? 2 : look === 'mirror' ? 3 : 0; }
  static from(q: URLSearchParams): Stereo | undefined { if (!q.has('stereo')) return; const l = q.get('stereo') || 'cross', num = (k: string, or: number, max: number) => { const x = parseFloat(q.get(k) ?? ''); return Number.isFinite(x) ? Math.min(max, Math.max(0, x)) : or; }; return new Stereo(l in LOOKS ? (l as Look) : 'cross', num('depth', 1, 3), l === 'mirror' ? num('gap', 10, 60) / 100 : 0); }
  /** Pixels in each eye's picture. Together they cost what one picture would; `tv` and `red` keep the shape of the whole screen, and are stretched to fit it. */
  size(w: number, h: number): [number, number] { if (this.look === 'mirror') return [Math.round((w * (1 - this.gap)) / 2), h]; return this.look === 'cross' || this.look === 'parallel' ? [w >> 1, h] : [Math.round(w * Math.SQRT1_2), Math.round(h * Math.SQRT1_2)]; }
  /** uEye, left then right. The horizon is 3% of the picture's width further apart than the screen. */
  eyes(w: number, h: number): [number, number] { const e = (0.03 * this.depth * w) / h; return [-e, e]; }
  /** Where a pointer at x (0..1 across the screen) is within the picture it is over. */
  across(x: number) { if (this.look === 'mirror') return Math.min(1, 1 - (Math.abs(x - 0.5) - this.gap / 2) / (0.5 - this.gap / 2)); return this.look === 'red' ? x : Math.min(1, x * 2 - (x >= 0.5 ? 1 : 0)); }
}
