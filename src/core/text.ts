import type { G, TexVal } from './gl';
const upload = (g: G, c: HTMLCanvasElement): TexVal => {
  const { gl } = g, tex = gl.createTexture()!;
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, c);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return { tex };
};
const canvas = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')!] as const; };

export interface TitleTex { tex: TexVal; aspect: number }
/** Title card: r = glyphs, g = soft halo used to darken what is behind them. */
export function titleTexture(g: G, title: string, sub: string): TitleTex {
  const W = 2048, H = 420, [c, x] = canvas(W, H);
  x.fillStyle = '#000'; x.fillRect(0, 0, W, H);
  x.globalCompositeOperation = 'lighter'; x.textAlign = 'center'; x.textBaseline = 'middle';
  const face = '"Avenir Next", "Futura", "Century Gothic", "Helvetica Neue", sans-serif';
  const draw = (t: string, y: number, size: number, weight: number, space: number) => {
    (x as any).letterSpacing = `${space}px`; x.font = `${weight} ${size}px ${face}`;
    while (x.measureText(t).width > W * 0.94 && size > 10) { size *= 0.94; space *= 0.94; (x as any).letterSpacing = `${space}px`; x.font = `${weight} ${size}px ${face}`; }
    x.shadowColor = '#0f0'; x.fillStyle = '#f00'; for (const b of [70, 70, 40, 20]) { x.shadowBlur = b; x.fillText(t, W / 2 + space / 2, y); }
  };
  draw(title.toUpperCase(), 180, 150, 300, 48); if (sub) draw(sub, 305, 46, 500, 10);
  return { tex: upload(g, c), aspect: W / H };
}
/** One long line for the sine scroller. */
export function scrollerTexture(g: G, text: string): TitleTex {
  const max = g.gl.getParameter(g.gl.MAX_TEXTURE_SIZE) as number; const [, mx] = canvas(8, 8);
  let H = 128; const f = () => `900 ${H * 0.72}px "Arial Black", Impact, sans-serif`; mx.font = f(); let W = Math.ceil(mx.measureText(text).width) + 200;
  if (W > max) { H = Math.floor((H * max) / W) - 1; mx.font = f(); W = Math.min(max, Math.ceil(mx.measureText(text).width) + 100); }
  const [c, x] = canvas(W, H); x.font = f(); x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.fillText(text, 20, H * 0.52);
  return { tex: upload(g, c), aspect: W / H };
}
/** Random points inside the glyphs, for particles that spell. */
export function textPoints(g: G, text: string, n = 256): TexVal {
  const [, x] = canvas(1024, 512); const lines = text.split('\n'); let size = 300;
  x.textAlign = 'center'; x.textBaseline = 'middle'; const f = () => { x.font = `800 ${size}px "Avenir Next", "Futura", "Helvetica Neue", sans-serif`; }; f();
  while (Math.max(...lines.map((l) => x.measureText(l).width)) > 980 || size * lines.length > 480) { size *= 0.94; f(); }
  x.fillStyle = '#fff'; lines.forEach((l, i) => x.fillText(l, 512, 256 + (i - (lines.length - 1) / 2) * size));
  const px = x.getImageData(0, 0, 1024, 512).data, on: number[] = []; for (let i = 0; i < 1024 * 512; i++) if (px[i * 4 + 3] > 128) on.push(i);
  let x0 = 1024, x1 = 0, y0 = 512, y1 = 0; for (const k of on) { const a = k % 1024, b = k >> 10; x0 = Math.min(x0, a); x1 = Math.max(x1, a); y0 = Math.min(y0, b); y1 = Math.max(y1, b); } const sc = Math.min(2.5 / (x1 - x0), 1.35 / (y1 - y0));
  const d = new Float32Array(n * n * 4); for (let i = 0; i < n * n; i++) { const k = on[(Math.random() * on.length) | 0] ?? 0; d[i * 4] = -((k % 1024) + Math.random() - (x0 + x1) / 2) * sc; d[i * 4 + 1] = -((k >> 10) + Math.random() - (y0 + y1) / 2) * sc; }
  return { tex: g.texture2D(n, n, g.gl.RGBA32F, g.gl.RGBA, g.gl.FLOAT, d, false, false) };
}
