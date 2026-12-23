/** Plays the real engine to a cue sheet: builds shots ahead of time, throws them away afterwards, survives seeking. */
import type { Ctx, Frame } from '../core/types';
import { Shot, type Stageable } from '../director';
import { customShot, FORCE, type Phase, type ShotSpec } from '../score';

export interface LiveShot {
  t0: number; t1: number; /** the same query language as the demo's address bar */ q: string;
  /** transition into this shot: which of the sixteen, and for how many seconds */ via?: [kind: number, secs: number];
  /** opacity of the picture */ show?: (t: number) => number; style?: (t: number) => number; phases?: (Partial<Phase> & { at: number })[]; drive?: (s: Shot, t: number) => void;
}
interface Slot { spec: ShotSpec; start: number; shot: Shot | null; l: LiveShot; key: string }

export class Reel implements Stageable {
  cur: Slot | null = null; next: Slot | null = null; private shots = new Map<string, Shot>(); private slots: Slot[]; private m = 0;
  constructor(private ctx: Ctx, list: LiveShot[], bps: number) {
    this.slots = list.sort((a, b) => a.t0 - b.t0).map((l) => {
      const p = new URLSearchParams(l.q), spec = customShot(p, p.get('seed') ?? 'film'); spec.beats = (l.t1 - l.t0) * bps; if (l.via) { spec.trans = FORCE.calm && [8, 12].includes(l.via[0]) ? 0 : l.via[0]; spec.transBeats = l.via[1] * bps; } else spec.transBeats = 0.001;
      if (l.phases) spec.phases = l.phases.map((x) => ({ ...spec.phases[0], ...x, at: x.at * bps })); return { spec, l, start: l.t0 * bps, shot: null, key: l.q + (l.phases ? `#${l.t0}` : '') };
    });
  }
  private half(s: Slot | undefined) { return s?.l.via ? s.l.via[1] / 2 : 0; }
  /** Choose what is on stage at t and prepare what is coming. True if there is a picture to draw. */
  update(f: Frame, t: number, slices: number): boolean {
    const S = this.slots; let i = -1; for (let k = 0; k < S.length; k++) if (t >= S[k].l.t0 + this.half(S[k])) i = k; else break;
    let c: Slot | undefined = S[i]; const n: Slot | undefined = S[i + 1], entering = n && t >= n.l.t0 - this.half(n); if (c && t >= c.l.t1 && !(entering && n.l.t0 <= c.l.t1 + 0.01)) c = undefined;
    const want: Slot[] = []; if (c) want.push(c); for (let k = i + 1; k < S.length && (S[k].l.t0 - t < 15 || !want.length) && new Set(want.map((x) => x.key)).size < 5; k++) want.push(S[k]);
    const keys = new Set(want.map((x) => x.key)); for (const [k, s] of this.shots) if (!keys.has(k)) { s.dispose(); this.shots.delete(k); } for (const s of S) s.shot = this.shots.get(s.key) ?? null;
    let budget = slices; for (const s of want) { while (budget-- > 0) { if (!s.shot) { s.shot = new Shot(this.ctx, s.spec, null); this.shots.set(s.key, s.shot); for (const o of S) if (o.key === s.key) o.shot = s.shot; } else if (s.shot.prepare(f)) { budget++; break; } } if (budget <= 0) break; }
    const ok = (s?: Slot) => !!s?.shot && s.shot.prepare(f); this.cur = ok(c) ? c! : null; this.next = null; this.m = 0;
    if (entering && ok(n)) { if (this.cur) { this.next = n; this.m = Math.max(0, Math.min(1, (t - n.l.t0 + this.half(n)) / (2 * this.half(n)))); } else this.cur = n; }
    const lead = this.m > 0.5 ? this.next! : this.cur; FORCE.style = lead?.l.style?.(t); for (const s of [this.cur, this.next]) if (s) s.l.drive?.(s.shot!, t); this.waiting = !!c && !ok(c); return !!this.cur;
  }
  /** the shot that should be on screen is still being built */ waiting = false;
  get opacity() { return (t: number) => (this.cur ? this.cur.l.show?.(t) ?? 1 : 0); }
  mix() { return this.m; }
}
