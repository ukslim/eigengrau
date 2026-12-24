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
  /** Where on the screen each eye's picture goes, as fractions of its width, and which eye it is. Red-cyan pictures are in the same place. */
  get halves(): { x: number; w: number; e: number; flip: boolean }[] { if (this.look === 'red') return [{ x: 0, w: 1, e: 0, flip: false }]; const w = (1 - this.gap) / 2, m = this.look === 'cross' ? -1 : 1; return [{ x: 0, w, e: -m * this.depth, flip: false }, { x: 1 - w, w, e: m * this.depth, flip: this.look === 'mirror' }]; }
  /** The shape of the screen that gives each eye a picture of shape `a`. */
  shape(a: number) { return this.look === 'tv' || this.look === 'red' ? a : (2 * a) / (1 - this.gap); }
  /** The query that carries this on to another page. */
  carry(url: string, q: URLSearchParams) { const k = ['stereo', 'depth', 'gap'].filter((x) => q.has(x)).map((x) => `${x}=${encodeURIComponent(q.get(x)!)}`); return `${url}?${k.join('&')}`; }
  /** Everything on the page that is not the picture, once for each eye: `els` move into the left one, and the right one is a copy that follows every change and passes clicks back. With coloured glasses one will do. */
  twin(els: HTMLElement[]) {
    if (this.look === 'red') return; const tv = this.look === 'tv';
    const [L, R] = this.halves.map((h) => { const d = document.createElement('div'); d.className = 'eye'; d.style.cssText = `left:${h.x * 100}%;width:${tv ? 100 : h.w * 100}%;--e:${h.e};${tv ? 'transform:scaleX(0.5);transform-origin:0 0' : h.flip ? 'transform:scaleX(-1)' : ''}`; return d; });
    els[0].before(L, R); L.append(...els); R.innerHTML = L.innerHTML; R.setAttribute('aria-hidden', 'true');
    const across = (n: Node, from: Node, to: Node) => { const path: number[] = []; for (; n !== from; n = n.parentNode!) { if (!n.parentNode) return null; path.unshift([...n.parentNode.childNodes].indexOf(n as ChildNode)); } return path.reduce<Node | null>((t, i) => t?.childNodes[i] ?? null, to); };
    const shy = () => R.querySelectorAll<HTMLElement>('a, button').forEach((x) => { x.tabIndex = -1; }); shy();
    new MutationObserver((ms) => { for (const m of ms) {
      const t = across(m.target, L, R) as HTMLElement | null, was = m.target as HTMLElement; if (!t) continue; if (m.type === 'childList') { t.innerHTML = was.innerHTML; shy(); } else if (m.type === 'characterData') t.nodeValue = was.nodeValue;
      else { const k = m.attributeName!, v = was.getAttribute(k); if (v === null) t.removeAttribute(k); else t.setAttribute(k, v); } } }).observe(L, { subtree: true, childList: true, characterData: true, attributes: true });
    R.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); (across(e.target as Node, R, L) as HTMLElement | null)?.click(); });
  }
}
