/** Two eyes on one screen: `?stereo` in the address bar. */
const LOOKS = { cross: 'side by side, for crossed eyes', parallel: 'side by side', tv: 'side by side, squeezed', red: 'red-cyan glasses' } as const;
export type Look = keyof typeof LOOKS;

export class Stereo {
  readonly name: string; /** see stereo.glsl */ readonly mode: number;
  constructor(readonly look: Look, /** 1 is comfortable; 0 is flat */ readonly depth: number) { this.name = LOOKS[look]; this.mode = look === 'cross' ? 1 : look === 'red' ? 2 : 0; }
  static from(q: URLSearchParams): Stereo | undefined { if (!q.has('stereo')) return; const l = q.get('stereo') || 'cross', d = parseFloat(q.get('depth') ?? ''); return new Stereo(l in LOOKS ? (l as Look) : 'cross', Number.isFinite(d) ? Math.min(3, Math.max(0, d)) : 1); }
  /** Pixels in each eye's picture. Together they cost what one picture would; `tv` and `red` keep the shape of the whole screen, and are stretched to fit it. */
  size(w: number, h: number): [number, number] { return this.look === 'cross' || this.look === 'parallel' ? [w >> 1, h] : [Math.round(w * Math.SQRT1_2), Math.round(h * Math.SQRT1_2)]; }
  /** uEye, left then right. The horizon is 3% of the picture's width further apart than the screen. */
  eyes(w: number, h: number): [number, number] { const e = (0.03 * this.depth * w) / h; return [-e, e]; }
  /** Where a pointer at x (0..1 across the screen) is within the picture it is over. */
  across(x: number) { return this.look === 'red' ? x : Math.min(1, x * 2 - (x >= 0.5 ? 1 : 0)); }
}
