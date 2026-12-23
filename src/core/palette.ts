/** Palettes are cyclic gradients interpolated in OKLab, either curated or grown from a hue scheme. */
import type { G, TexVal } from './gl';
import type { Rng } from './rng';

export interface Palette { name: string; stops: [number, number, number][]; /* OKLab */ }

const srgb2lin = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
function hexToLab(hex: string): [number, number, number] {
  const n = parseInt(hex, 16);
  const r = srgb2lin(((n >> 16) & 255) / 255), g = srgb2lin(((n >> 8) & 255) / 255), b = srgb2lin((n & 255) / 255);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
export function labToLin([L, a, b]: readonly number[]): [number, number, number] {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    Math.max(0, 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    Math.max(0, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    Math.max(0, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  ];
}

/** Six stops each; 0 = deep shadow, 3 = brightest, 4-5 = the way back down. */
const CURATED: Record<string, string> = {
  'great wave': '0b1a33 1f4e79 7fb2c9 f4ead2 d9a066 3a3f5c',
  klimt: '120a05 6b3410 d08c1d ffe9a0 2f7d62 5b1a34',
  aerochrome: '14040f 8c0f3c ff3b6b ffd2c2 3fb6b0 123c5a',
  'acid house': '05060a 1a7a1f b6ff1a fbffb8 ff2ea6 3a0ca3',
  vapor: '0d0221 541388 ff3cac ffe3f1 2de2e6 261447',
  blotter: '10002b ff006e ffbe0b fdfcdc 3a86ff 5a189a',
  'deep field': '02030a 14213d 4361ee e0fbfc f9844a 5f0f40',
  rothko: '1b0504 7a1212 e4572e ffd29d 7b2d43 2b0b17',
  'lapis & gold': '03071e 12349b 3f7cff ffe8a3 d98e04 1a1040',
  bismuth: '0a0b14 0f6e84 6fe0b7 fff1a8 ff7ab8 4a2aa8',
  'oil slick': '050509 00606b 26c485 f7f3b2 f0386b 4b1d87',
  chlorophyll: '020c08 0b5d3b 5fd068 f3ffd0 f2b134 14403a',
  'hot metal': '060203 58060a e2400a fff0c0 ff9a1f 2a0c30',
  holi: '3a0a5e e5247b ffc21a fff6cf 19c37d 1f6feb',
  'mango sorbet': '4a1942 f0544f ffb347 fff3d6 ff7eb6 6a4c93',
  'cherry blossom': '2b2d5b 8e6bbf ffb3d1 fff4f7 ff6f91 4a7fb5',
  'first light': '1b2a5c 5b6fc0 f7a8b8 fff1cf ffb25e 5a3d8a',
  lagoon: '032b43 0081a7 2ed8c3 fdfcdc ff7f6b 14507a',
  peacock: '0a1045 1657b8 00c2a8 f4ffc4 ffc300 5b2a86',
  'fruit salad': '20124d d7263d ff9f1c fdffb6 2ec4b6 7b2cbf',
  bluebell: '15173d 4356c9 8fb8ff fdf6ff f59bd0 3c7a5a',
  tangerine: '2d1e5f 7b3fe4 ff6b35 fff0c9 ffc145 0f7c90',
  meadow: '0d3b2e 2f8f4e b7e36a fffbd6 ff8fab 2c6fbb',
  'glacier rose': '060a18 24508c 8fd8f0 ffffff ffa8c8 5a2f72',
};

export function makePalette(r: Rng): Palette {
  if (r.chance(0.72)) {
    const name = r.pick(Object.keys(CURATED));
    return { name, stops: CURATED[name].split(' ').map(hexToLab) };
  }
  const h0 = r.range(0, 360), dir = r.sign();
  const scheme = r.pick(['triad', 'complement', 'analogous', 'spectral', 'split'] as const);
  const off = { triad: [0, 25, 120, 140, 240, 260], complement: [0, 15, 30, 60, 180, 200], analogous: [0, 25, 50, 80, -40, -20], spectral: [0, 60, 120, 180, 240, 300], split: [0, 20, 150, 170, 210, 330] }[scheme];
  const L = [0.13, 0.42, 0.7, 0.94, 0.68, 0.32], C = [0.06, 0.2, 0.22, 0.09, 0.22, 0.16];
  return {
    name: `${scheme} ${h0.toFixed(0)}°`,
    stops: L.map((l, i) => { const h = ((h0 + dir * off[i]) * Math.PI) / 180, c = C[i] * r.range(0.8, 1.1); return [l, c * Math.cos(h), c * Math.sin(h)]; }),
  };
}

/** GPU side: 256-texel ramp plus four key colours for lighting. */
export class PaletteTex {
  readonly tex: TexVal; readonly keys = new Float32Array(12);
  private buf = new Float32Array(256 * 4);
  constructor(private g: G, p: Palette) {
    const { gl } = g;
    this.tex = { tex: g.texture2D(256, 1, gl.RGBA16F, gl.RGBA, gl.FLOAT, null) };
    this.upload(p);
  }
  upload(p: Palette) {
    const n = p.stops.length;
    for (let i = 0; i < 256; i++) {
      const x = (i / 256) * n, k = Math.floor(x), f0 = x - k, f = f0 * f0 * (3 - 2 * f0);
      const a = p.stops[k % n], b = p.stops[(k + 1) % n];
      const c = labToLin([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]);
      this.buf.set(c, i * 4); this.buf[i * 4 + 3] = 1;
    }
    [0, 1, 2, 4].forEach((s, i) => this.keys.set(labToLin(p.stops[s]), i * 3));
    const { gl } = this.g;
    gl.bindTexture(gl.TEXTURE_2D, this.tex.tex);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 256, 1, gl.RGBA, gl.FLOAT, this.buf);
  }
  dispose() { this.g.gl.deleteTexture(this.tex.tex); }
}
