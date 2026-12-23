/**
 * Finds a fresh place to fall into. From a random boundary point it hops down a chain of minibrots:
 * detect the period of the dominant component (ball method), Newton-iterate to its nucleus in
 * fixed-point BigInt, measure the minibrot, pick a point in its surroundings, repeat until deep enough.
 */
import { Rng } from '../core/rng';
const BITS = 160n, ONE = 1n << BITS, F = Number(1n << 60n);
const toBig = (x: number) => (BigInt(Math.round(x * 2 ** 52)) << (BITS - 52n));
const toNum = (b: bigint) => Number(b >> (BITS - 60n)) / F;
const tiny = (b: bigint) => { const neg = b < 0n; let a = neg ? -b : b; if (a === 0n) return 0; const sh = Math.max(0, a.toString(2).length - 53); a >>= BigInt(sh); const v = Number(a) * 2 ** (sh - Number(BITS)); return neg ? -v : v; };
const bigFrom = (x: number) => { if (x === 0) return 0n; const e = Math.floor(Math.log2(Math.abs(x))); const m = BigInt(Math.round((x / 2 ** e) * 2 ** 52)); const sh = BigInt(e) - 52n + BITS; return sh >= 0n ? m << sh : m >> -sh; };
const mul = (a: bigint, b: bigint) => (a * b) >> BITS;

function period(cx: bigint, cy: bigint, r: number, max: number): number {
  let x = 0n, y = 0n, dx = 0, dy = 0;
  for (let n = 1; n <= max; n++) {
    const zx = toNum(x), zy = toNum(y);
    [dx, dy] = [2 * (zx * dx - zy * dy) + 1, 2 * (zx * dy + zy * dx)];
    [x, y] = [mul(x, x) - mul(y, y) + cx, 2n * mul(x, y) + cy];
    const a = Math.hypot(tiny(x), tiny(y));
    if (a < r * Math.hypot(dx, dy)) return n;
    if (a > 1e3) return 0;
  }
  return 0;
}
function newton(cx: bigint, cy: bigint, p: number): [bigint, bigint] | null {
  for (let k = 0; k < 40; k++) {
    let x = 0n, y = 0n, dx = 0, dy = 0;
    for (let i = 0; i < p; i++) {
      const zx = toNum(x), zy = toNum(y);
      [dx, dy] = [2 * (zx * dx - zy * dy) + 1, 2 * (zx * dy + zy * dx)];
      [x, y] = [mul(x, x) - mul(y, y) + cx, 2n * mul(x, y) + cy];
      if (!(Math.abs(dx) + Math.abs(dy) < 1e150)) return null;
    }
    const zx = tiny(x), zy = tiny(y), d = dx * dx + dy * dy, sx = (zx * dx + zy * dy) / d, sy = (zy * dx - zx * dy) / d;
    if (!isFinite(sx + sy) || Math.hypot(sx, sy) > 1) return null;
    cx -= bigFrom(sx); cy -= bigFrom(sy);
    if (Math.hypot(sx, sy) < 1e-40) break;
  }
  return [cx, cy];
}
function size(cx: bigint, cy: bigint, p: number): number {
  let x = cx, y = cy, lx = 1, ly = 0, bx = 1, by = 0;
  for (let i = 1; i < p; i++) {
    const zx = toNum(x), zy = toNum(y);
    [lx, ly] = [2 * (zx * lx - zy * ly), 2 * (zx * ly + zy * lx)];
    const d = lx * lx + ly * ly; bx += lx / d; by -= ly / d;
    [x, y] = [mul(x, x) - mul(y, y) + cx, 2n * mul(x, y) + cy];
  }
  const l2 = lx * lx + ly * ly; return 1 / (Math.hypot(bx, by) * l2);
}
const inside = (cx: bigint, cy: bigint, n: number) => { let x = 0n, y = 0n; for (let i = 0; i < n; i++) { [x, y] = [mul(x, x) - mul(y, y) + cx, 2n * mul(x, y) + cy]; if (toNum(mul(x, x) + mul(y, y)) > 4) return false; } return true; };

self.onmessage = (e: MessageEvent<{ seed: number; depth: number }>) => {
  const r = new Rng(e.data.seed), want = e.data.depth;
  type Spot = { cx: bigint; cy: bigint; p: number; s: number };
  let best = null as Spot | null;
  const t0 = performance.now();
  for (let attempt = 0; attempt < 24 && performance.now() - t0 < 4000; attempt++) {
    // start: near seahorse / elephant valleys, antennas and bulbs, all just outside the main cardioid
    const a = r.pick([r.range(2.7, 3.05), r.range(0.05, 0.5), r.range(1.7, 2.3), r.range(1, 1.6)]) * r.sign(), k = r.range(1.004, 1.06);
    let cx = toBig((Math.cos(a) / 2 - Math.cos(2 * a) / 4) * k), cy = toBig((Math.sin(a) / 2 - Math.sin(2 * a) / 4) * k), rad = 0.02, cur = null as Spot | null;
    for (let hop = 0; hop < 7; hop++) {
      const p = period(cx, cy, rad, 1600); if (!p || p < 3) break;
      const n = newton(cx, cy, p); if (!n) break;
      const s = size(n[0], n[1], p); if (!(s > 0) || (cur && s > cur.s * 0.5)) break;
      cur = { cx: n[0], cy: n[1], p, s };
      if (s < want) break;
      // step away by an intermediate scale, landing among the decorations around this minibrot
      const off = s ** r.range(0.72, 0.9), th = r.range(0, 6.283); cx = n[0] + bigFrom(off * Math.cos(th)); cy = n[1] + bigFrom(off * Math.sin(th)); rad = off * 0.35;
      if (inside(cx, cy, 300)) cx += bigFrom(off);
    }
    if (cur && cur.s > want * 1e-5 && (!best || Math.abs(Math.log(cur.s / want)) < Math.abs(Math.log(best.s / want)))) best = cur;
    if (best && best.s < want * 10 && best.s > want * 1e-2) break;
  }
  if (!best) best = { cx: toBig(-1.7548776662466927), cy: 0n, p: 3, s: 0.019 };
  const L = Math.min(best.p + 1, 8192), out = new Float32Array(1024 * 8 * 2); let x = 0n, y = 0n;
  for (let i = 0; i < L; i++) { out[i * 2] = tiny(x); out[i * 2 + 1] = tiny(y); [x, y] = [mul(x, x) - mul(y, y) + best.cx, 2n * mul(x, y) + best.cy]; }
  (self as unknown as Worker).postMessage({ orbit: out, len: L, size: best.s, period: best.p, one: Number(ONE > 0n) }, [out.buffer]);
};
