/** A 1920 x 1080 sheet of paper laid over the engine's picture. */
import type { Stereo } from '../core/stereo';
import { clamp } from './film';
export const C = { ground: '#16161d', ink: '#f4efe6', mute: '#a19da8', line: '#4a4956', pink: '#ff3cac', gold: '#ffc21a', sea: '#2ed8c3', sky: '#6aa8ff', leaf: '#7bd66a' };
export const TAU = Math.PI * 2; export type P = [number, number];
const SANS = '"Avenir Next", Futura, "Century Gothic", "Helvetica Neue", sans-serif', MONO = 'ui-monospace, Menlo, Consolas, monospace';
export interface Text { size?: number; w?: number; c?: string; al?: CanvasTextAlign; a?: number; mono?: boolean; track?: number; glow?: boolean }

export class Ink {
  readonly x: CanvasRenderingContext2D; readonly W = 1920; readonly H = 1080;
  private e = 0;
  constructor(readonly canvas: HTMLCanvasElement, /** stereo: a sheet for each eye */ private stereo?: Stereo) { this.x = canvas.getContext('2d')!; }
  begin() { const { x, canvas } = this; x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.clearRect(0, 0, canvas.width, canvas.height); x.scale(canvas.width / this.W, canvas.height / this.H); x.lineCap = x.lineJoin = 'round'; }
  /** Draws fn, once for each eye. */
  each(fn: (i: number) => void) { const { x, stereo, W, H } = this; if (!stereo) { fn(0); return; } stereo.halves.forEach((h, i) => { x.save(); x.translate((h.flip ? h.x + h.w : h.x) * W, 0); x.scale(h.flip ? -h.w : h.w, 1); x.beginPath(); x.rect(0, 0, W, H); x.clip(); this.e = h.e; fn(i); this.e = 0; x.restore(); }); }
  /** Stereo: run fn as much as z in front of the paper. 1 would be as far from it as the horizon is behind. */
  private lift(z: number, fn: () => void) { if (!this.e) { fn(); return; } const { x } = this; x.save(); x.translate(this.lean(z), 0); fn(); x.restore(); }
  private lean(z: number) { return this.e * -z * 0.015 * this.W; }
  /** run fn at an opacity, skipping it when invisible */
  at(a: number, fn: () => void) { if (a <= 0.003) return; const { x } = this; x.save(); x.globalAlpha *= clamp(a); fn(); x.restore(); }
  fill(c: string, a = 1) { this.at(a, () => { this.x.fillStyle = c; this.x.fillRect(0, 0, this.W, this.H); }); }
  line(pts: P[], c: string, w = 3, dash?: number[]) { if (pts.length < 2) return; const { x } = this; x.strokeStyle = c; x.lineWidth = w; x.setLineDash(dash ?? []); x.beginPath(); pts.forEach((p, i) => (i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]))); x.stroke(); x.setLineDash([]); }
  poly(pts: P[], fill?: string | null, stroke?: string, w = 3) { const { x } = this; x.beginPath(); pts.forEach((p, i) => (i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]))); x.closePath(); if (fill) { x.fillStyle = fill; x.fill(); } if (stroke) { x.strokeStyle = stroke; x.lineWidth = w; x.stroke(); } }
  dot(px: number, py: number, r: number, c: string) { const { x } = this; x.fillStyle = c; x.beginPath(); x.arc(px, py, Math.max(0, r), 0, TAU); x.fill(); }
  ring(px: number, py: number, r: number, c: string, w = 3, a0 = 0, a1 = TAU, dash?: number[]) { const { x } = this; x.strokeStyle = c; x.lineWidth = w; x.setLineDash(dash ?? []); x.beginPath(); x.arc(px, py, Math.max(0, r), a0, a1); x.stroke(); x.setLineDash([]); }
  box(px: number, py: number, w: number, h: number, fill?: string | null, stroke?: string, lw = 2, r = 0) { const { x } = this; x.beginPath(); x.roundRect(px, py, w, h, r); if (fill) { x.fillStyle = fill; x.fill(); } if (stroke) { x.strokeStyle = stroke; x.lineWidth = lw; x.stroke(); } }
  private font(o: Text) { const { x } = this; x.font = `${o.w ?? 500} ${o.size ?? 34}px ${o.mono ? MONO : SANS}`; x.textAlign = o.al ?? 'left'; x.textBaseline = 'alphabetic'; x.letterSpacing = `${o.track ?? 0}px`; }
  text(s: string, px: number, py: number, o: Text = {}) { px += this.lean(0.12); this.at(o.a ?? 1, () => { this.font(o); const { x } = this; if (o.glow) { x.shadowColor = '#000c'; x.shadowBlur = 22; } x.fillStyle = o.c ?? C.ink; x.fillText(s, px + (o.al === 'center' ? (o.track ?? 0) / 2 : 0), py); }); }
  width(s: string, o: Text = {}) { this.font(o); return this.x.measureText(s).width; }
  /** wrapped text with the first n characters showing; returns the pen position */
  typed(s: string, px: number, py: number, maxW: number, lh: number, n: number, o: Text = {}, tint?: (i: number) => string | null) {
    px += this.lean(0.12); this.font({ ...o, al: 'left' }); const { x } = this; let cx = px, cy = py, i = 0; const pen = { x: px, y: py };
    for (const word of s.split(' ')) { const w = x.measureText(word).width; if (cx + w > px + maxW) { cx = px; cy += lh; } for (const ch of word) { if (i < n) { x.fillStyle = tint?.(i) ?? o.c ?? C.ink; x.fillText(ch, cx, cy); } cx += x.measureText(ch).width; if (i < n) { pen.x = cx; pen.y = cy; } i++; } cx += x.measureText(' ').width; i++; }
    return pen;
  }
  /** a small label with a line to the thing it names */
  tag(s: string, from: P, to: P, a = 1, c = C.ink) { this.at(a, () => { this.x.shadowColor = '#000c'; this.x.shadowBlur = 14; this.line([[from[0] + this.lean(0.3), from[1]], to], c, 2.5); this.dot(to[0], to[1], 6, c); this.lift(0.18, () => this.text(s, from[0] + (to[0] < from[0] ? 14 : -14), from[1] + 11, { size: 32, al: to[0] < from[0] ? 'left' : 'right', c })); }); }
  /** a heading with its own bit of darkness, for use over a bright picture */
  label(s: string, sub = '', o: Text & { x?: number; y?: number } = {}) { const { x: px = 130, y = 180, size = 60, a = 1 } = o; this.at(a, () => this.lift(0.3, () => { const w = Math.max(this.width(s, { w: 400, ...o, size }), sub ? this.width(sub, { size: 29 }) : 0), lx = o.al === 'center' ? px - w / 2 : px; this.box(lx - 34, y - size * 0.95, w + 68, size * 1.35 + (sub ? 50 : 0), '#12121ac4', undefined, 0, 20); this.text(s, px, y, { w: 400, ...o, size, a: 1 }); if (sub) this.text(sub, px, y + 50, { size: 29, al: o.al, c: '#cfcbd6' }); })); }
  image(im: CanvasImageSource | null, px: number, py: number, w: number, h: number, smooth = true) { if (!im) return; this.x.imageSmoothingEnabled = smooth; this.x.drawImage(im, px, py, w, h); }
}
