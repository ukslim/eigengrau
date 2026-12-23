/** Arithmetic for the diagrams, done off the main thread. */
const post = (m: unknown, t: Transferable[]) => (self as unknown as Worker).postMessage(m, t);

/** Reiter's snow crystal, right and wrong. Returns the step at which each cell froze. */
function snow(wrong: boolean) {
  const n = 181, h = n >> 1, steps = wrong ? 420 : 1700, beta = wrong ? 0.4 : 0.42, gam = 0.0012; let v = new Float32Array(n * n).fill(beta), w = new Float32Array(n * n); const froze = new Uint16Array(n * n), O = [1, -1, n, -n, 1 - n, n - 1], rec = new Uint8Array(n * n); v[h * n + h] = 1; froze[h * n + h] = 1;
  const inside: number[] = []; for (let y = 2; y < n - 2; y++) for (let x = 2; x < n - 2; x++) { const a = x - h, b = y - h; if (Math.max(Math.abs(a), Math.abs(b), Math.abs(a + b)) < h - 3) inside.push(y * n + x); }
  for (let s = 1; s <= steps; s++) {
    for (const i of inside) { let r = v[i] >= 1; for (const o of O) r ||= v[i + o] >= 1; rec[i] = +r; }
    let far = 0; for (const i of inside) { let sum = 0; for (const o of O) sum += (wrong ? v[i + o] >= 1 : rec[i + o]) ? 0 : v[i + o]; const u = rec[i] ? 0 : v[i]; w[i] = (rec[i] ? v[i] + gam : 0) + u + 0.5 * (sum / 6 - u); if (w[i] >= 1 && !froze[i]) { froze[i] = s; far = Math.max(far, Math.abs((i % n) - h)); } }
    for (let i = 0; i < n * n; i++) if (!w[i]) w[i] = beta; [v, w] = [w, v]; if (far > h - 9) break;
  }
  let last = 1; for (const f of froze) last = Math.max(last, f); return { kind: 'snow', wrong, n, last, froze };
}

/** The same dive with 32-bit numbers and with 64-bit ones: one picture per doubling. */
function mandel(level: number, single: boolean) {
  const W = 432, H = 243, cx = -0.77568377, cy = 0.13646737, half = 1.6 / 2 ** level, N = Math.round(220 + level * 60), out = new Uint8ClampedArray(W * H * 4), F = single ? Math.fround : (x: number) => x, fx = F(cx), fy = F(cy);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const a = F(fx + F(((i + 0.5) / W - 0.5) * 2 * half * (16 / 9))), b = F(fy + F(((j + 0.5) / H - 0.5) * 2 * half)); let x = 0, y = 0, k = 0, x2 = 0, y2 = 0;
    for (; k < N && x2 + y2 < 64; k++) { y = F(F(2 * F(x * y)) + b); x = F(F(x2 - y2) + a); x2 = F(x * x); y2 = F(y * y); }
    const o = (j * W + i) * 4; out[o + 3] = 255; if (k >= N) { out[o] = 13; out[o + 1] = 12; out[o + 2] = 20; continue; } const s = Math.log2(Math.max(1, k + 1 - Math.log2(Math.log2(Math.max(x2 + y2, 4)) / 2))) * 1.15;
    const c = (p: number) => 0.5 + 0.5 * Math.cos(6.2832 * (s * 0.55 + p)); out[o] = 30 + 225 * c(0.02) ** 1.3; out[o + 1] = 14 + 205 * c(0.2) ** 1.8; out[o + 2] = 50 + 190 * c(0.52) ** 1.4;
  }
  return { kind: 'mandel', level, single, W, H, px: out };
}

/** 160-bit fixed point, printed in full: the point every pixel leans on. */
function digits() {
  const B = 160n, dec = (v: bigint) => { const neg = v < 0n, a = neg ? -v : v; return `${neg ? '-' : ''}${a >> B}.${(((a & ((1n << B) - 1n)) * 10n ** 48n) >> B).toString().padStart(48, '0')}`; }, big = (s: string) => { const neg = s[0] === '-', [i, f] = s.replace('-', '').split('.'); const v = (BigInt(i + f) << B) / 10n ** BigInt(f.length); return neg ? -v : v; };
  const cx = big('-0.77568377'), cy = big('0.13646737'); let x = 0n, y = 0n; const out: string[] = [], pts: number[] = []; for (let i = 0; i < 160; i++) { [x, y] = [((x * x - y * y) >> B) + cx, ((2n * x * y) >> B) + cy]; out.push(dec(x)); pts.push(Number(x >> 100n) / 2 ** 60, Number(y >> 100n) / 2 ** 60); } return { kind: 'digits', out, pts };
}
self.onmessage = () => { const a = snow(true); post(a, [a.froze.buffer]); const b = snow(false); post(b, [b.froze.buffer]); post(digits(), []); for (let l = 0; l <= 22; l++) { const m = mandel(l, true); post(m, [m.px.buffer]); if (l > 17) { const k = mandel(l, false); post(k, [k.px.buffer]); } } };
