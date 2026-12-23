/** Small, fast, seedable PRNG (sfc32) with the helpers the director needs. */
export class Rng {
  private a: number; private b: number; private c: number; private d = 1;
  constructor(seed: number | string) {
    let h = 2166136261;
    for (const ch of String(seed)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
    this.a = h | 0; this.b = Math.imul(h, 0x9e3779b9) | 0; this.c = (h ^ 0x5bd1e995) | 0;
    for (let i = 0; i < 15; i++) this.next();
  }
  next(): number {
    const t = (this.a + this.b + this.d++) | 0;
    this.a = this.b ^ (this.b >>> 9);
    this.b = (this.c + (this.c << 3)) | 0;
    this.c = ((this.c << 21) | (this.c >>> 11)) + t | 0;
    return (t >>> 0) / 4294967296;
  }
  range(lo: number, hi: number) { return lo + (hi - lo) * this.next(); }
  int(lo: number, hi: number) { return Math.floor(this.range(lo, hi + 1)); }
  chance(p: number) { return this.next() < p; }
  sign() { return this.next() < 0.5 ? -1 : 1; }
  pick<T>(xs: readonly T[]): T { return xs[Math.floor(this.next() * xs.length)]; }
  weighted<T>(xs: readonly T[], w: (x: T) => number): T {
    let sum = 0;
    for (const x of xs) sum += w(x);
    let r = this.next() * sum;
    for (const x of xs) { r -= w(x); if (r <= 0) return x; }
    return xs[xs.length - 1];
  }
  shuffle<T>(xs: readonly T[]): T[] {
    const a = [...xs];
    for (let i = a.length - 1; i > 0; i--) { const j = this.int(0, i); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  fork() { return new Rng(`${this.next()}:${this.next()}`); }
}
