/** Geometry built from first principles: regular 4-polytopes, Hopf fibres and little instanced solids. */
type V4 = [number, number, number, number];
const norm4 = (v: number[]): V4 => { const l = Math.hypot(...v); return v.map((x) => x / l) as V4; };
const dot4 = (a: V4, b: V4) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
const signs = (v: number[]): number[][] => v.reduce<number[][]>((acc, x) => acc.flatMap((p) => (x === 0 ? [[...p, 0]] : [[...p, x], [...p, -x]])), [[]]);

function verts600(): V4[] {
  const out: number[][] = [], phi = (1 + Math.sqrt(5)) / 2;
  for (let i = 0; i < 4; i++) for (const s of [1, -1]) { const v = [0, 0, 0, 0]; v[i] = s; out.push(v); }
  out.push(...signs([0.5, 0.5, 0.5, 0.5]));
  const even = [[0, 1, 2, 3], [0, 2, 3, 1], [0, 3, 1, 2], [1, 0, 3, 2], [1, 2, 0, 3], [1, 3, 2, 0], [2, 0, 1, 3], [2, 1, 3, 0], [2, 3, 0, 1], [3, 0, 2, 1], [3, 1, 0, 2], [3, 2, 1, 0]];
  for (const s of signs([phi / 2, 0.5, 1 / (2 * phi), 0])) for (const p of even) out.push(p.map((k) => s[k]));
  return out.map(norm4);
}
function edges(v: V4[]): [number, number][] {
  let best = -2; const e: [number, number][] = [];
  for (let i = 0; i < v.length; i++) for (let j = 0; j < i; j++) best = Math.max(best, dot4(v[i], v[j]));
  for (let i = 0; i < v.length; i++) for (let j = 0; j < i; j++) if (dot4(v[i], v[j]) > best - 1e-4) e.push([i, j]);
  return e;
}
function verts120(): V4[] { // dual of the 600-cell: one vertex per tetrahedral cell
  const v = verts600(), adj = v.map(() => new Set<number>()); for (const [a, b] of edges(v)) { adj[a].add(b); adj[b].add(a); }
  const out: V4[] = [];
  for (let a = 0; a < v.length; a++) for (const b of adj[a]) if (b > a) for (const c of adj[a]) if (c > b && adj[b].has(c)) for (const d of adj[a]) if (d > c && adj[b].has(d) && adj[c].has(d)) out.push(norm4([0, 1, 2, 3].map((k) => v[a][k] + v[b][k] + v[c][k] + v[d][k])));
  return out;
}
/** Arc instances: a, b (orthonormal, spanning the great circle), length, hue. */
const arcs = (v: V4[], e: [number, number][]): number[] => e.flatMap(([i, j]) => {
  const a = v[i], c = dot4(a, v[j]), b = norm4(v[j].map((x, k) => x - a[k] * c)); return [...a, ...b, Math.acos(Math.max(-1, Math.min(1, c))), (a[3] + v[j][3]) * 0.22 + 0.5];
});
export const POLYTOPES = ['tesseract', '16-cell', '24-cell', '600-cell', '120-cell', 'hopf', 'hopf-rings', 'duoprism'] as const;
export type Polytope = (typeof POLYTOPES)[number];
const cache = new Map<string, Float32Array>();
export function polytope(kind: Polytope, k = 0): Float32Array {
  const key = kind + k; const hit = cache.get(key); if (hit) return hit;
  let d: number[] = []; const T = Math.PI * 2;
  if (kind === 'hopf' || kind === 'hopf-rings') {
    const rows = kind === 'hopf' ? 9 : 3, n = kind === 'hopf' ? 22 : 64;
    for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) {
      const eta = ((j + 0.7) / (rows + 0.4)) * Math.PI * 0.5, ph = (i / n) * T + j * 0.35, c = Math.cos(eta), s = Math.sin(eta);
      d.push(c * Math.cos(ph), c * Math.sin(ph), s, 0, -c * Math.sin(ph), c * Math.cos(ph), 0, s, T, i / n * (1 + k) + j * 0.09);
    }
  } else if (kind === 'duoprism') {
    const m = 5 + (k % 7), n = 7 + ((k * 3) % 11), v: V4[] = [], e: [number, number][] = [];
    for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) { v.push(norm4([Math.cos((i / m) * T), Math.sin((i / m) * T), Math.cos((j / n) * T), Math.sin((j / n) * T)])); e.push([i * n + j, i * n + ((j + 1) % n)], [i * n + j, ((i + 1) % m) * n + j]); }
    d = arcs(v, e);
  } else {
    const v = kind === 'tesseract' ? signs([1, 1, 1, 1]).map(norm4) : kind === '600-cell' ? verts600() : kind === '120-cell' ? verts120() : kind === '24-cell' ? verts600().slice(0, 24) : verts600().slice(0, 8);
    d = arcs(v, kind === '16-cell' ? v.flatMap((_, i) => v.slice(0, i).map((__, j) => [i, j] as [number, number])).filter(([i, j]) => Math.abs(dot4(v[i], v[j])) < 0.5) : edges(v));
  }
  const f = new Float32Array(d); cache.set(key, f); return f;
}

/** Interleaved position + normal triangles. */
export function solid(kind: 'cube' | 'sphere' | 'gem'): Float32Array {
  const o: number[] = []; const tri = (a: number[], b: number[], c: number[], smooth: boolean) => {
    const u = b.map((x, i) => x - a[i]), v = c.map((x, i) => x - a[i]); let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(...n); n = n.map((x) => x / l);
    for (const p of [a, b, c]) o.push(...p, ...(smooth ? p : n)); };
  if (kind === 'cube') for (let ax = 0; ax < 3; ax++) for (const s of [1, -1]) { const p = (u: number, v: number) => { const q = [0, 0, 0]; q[ax] = s; q[(ax + 1) % 3] = u * s; q[(ax + 2) % 3] = v; return q; }; tri(p(-1, -1), p(1, -1), p(1, 1), false); tri(p(-1, -1), p(1, 1), p(-1, 1), false); }
  else {
    const oct = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], f = [[0, 2, 4], [2, 1, 4], [1, 3, 4], [3, 0, 4], [2, 0, 5], [1, 2, 5], [3, 1, 5], [0, 3, 5]];
    const sub = (a: number[], b: number[], c: number[], n: number) => { if (!n) return tri(a, b, c, kind === 'sphere'); const m = (p: number[], q: number[]) => { const r = p.map((x, i) => x + q[i]), l = Math.hypot(...r); return r.map((x) => x / l); }; const ab = m(a, b), bc = m(b, c), ca = m(c, a); sub(a, ab, ca, n - 1); sub(ab, b, bc, n - 1); sub(ca, bc, c, n - 1); sub(ab, bc, ca, n - 1); };
    for (const [a, b, c] of f) sub(oct[a], oct[b], oct[c], kind === 'sphere' ? 2 : 0);
  }
  return new Float32Array(o);
}
