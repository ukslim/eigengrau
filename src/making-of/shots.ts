/** Which piece of the real demo is on screen, when. Everything is timed from the narration. */
import type { Particles } from '../scenes/meshes';
import { STYLES, TRANSITIONS } from '../score';
import { ramp, span, type Cue } from './film';
import type { LiveShot } from './reel';

const inst = (s: { layers: { inst: unknown }[] }) => s.layers[0].inst;
export function shots(q: Cue): LiveShot[] {
  const { L, E, W } = { L: q.L.bind(q), E: q.E.bind(q), W: q.W.bind(q) }, out: LiveShot[] = [], sw = q.swell.bind(q), ch = q.chapter.bind(q), add = (...s: LiveShot[]) => out.push(...s);
  const fade = (a: number, b: number, i = 0.8, o = 0.6, peak = 1) => (t: number) => peak * span(t, a, b, i, o);
  /** a run of pictures cut to the bar */
  const montage = (a: number, step: number, qs: string[], via?: [number, number][]) => qs.forEach((x, i) => add({ t0: a + i * step, t1: a + (i + 1) * step, q: x, via: via?.[i % via.length] }));

  { const s = sw('open'), b = (s.t1 - s.t0) / 6; montage(s.t0, b, ['scene=dancers&seed=k3', 'scene=koi&seed=a2&style=0', 'scene=ride&seed=c1', 'scene=peacock&seed=a1', 'scene=meadow&seed=a1', 'scene=fireworks&seed=a4'], [[0, 0.3], [10, 0.6], [13, 0.6], [4, 0.6], [5, 0.6], [0, 0.6]]); out[0].show = (t) => ramp(t, s.t0 - 0.2, s.t0 + 0.3); out[0].via = undefined; for (const i of [2, 3, 4, 5]) out[i].show = (t) => (1 - 0.5 * ramp(t, s.t0 + 4, s.t0 + 5)) * (1 - ramp(t, s.t1 - 0.5, s.t1)); }
  { const a = L('prompt.7') - 0.3, b = ch('prompt').t1; add({ t0: a, t1: b, q: 'scene=candy&seed=a2', show: fade(a, b, 1, 0.5) }); }
  { const a = L('distance.1') - 0.3, b = L('distance.2') + 0.4; add({ t0: a, t1: b, q: 'scene=nave&seed=a5&field=rd', show: fade(a, b, 1, 0.8) }); const c = L('distance.3') - 0.6, d = ch('distance').t1; add({ t0: c, t1: d, q: 'scene=nave&seed=a5&field=rd', show: (t) => span(t, c, d, 0.8, 0.5) * (1 - 0.72 * span(t, W('distance.3', 'thirty') - 0.8, E('distance.3') + 0.4, 0.7, 0.9)) }); }
  { const a = L('hole.1') - 0.3, b = L('hole.2') + 0.6; add({ t0: a, t1: b, q: 'scene=blackhole&seed=h4&field=fluid', show: fade(a, b, 1, 0.9) }); const c = E('hole.3') + 0.1, d = ch('hole').t1; add({ t0: c, t1: d, q: 'scene=blackhole&seed=h4&field=fluid', show: fade(c, d, 0.9, 0.5) }); }
  { const a = L('fields.1') - 0.3, b = W('fields.2', 'slime') - 0.1, c = W('fields.2', 'waves') - 0.05, d = W('fields.2', 'fluids') - 0.05, e = W('fields.2', 'things') - 0.05, f = L('fields.3') - 0.1, s = sw('fields'), g = ch('fields').t1; add({ t0: a, t1: b, q: 'scene=petri&seed=p2&field=rd', show: fade(a, b + 9, 1, 0.1) });
    add({ t0: b, t1: c, q: 'scene=petri&seed=p3&field=physarum', via: [11, 0.7] }, { t0: c, t1: d, q: 'scene=petri&seed=p5&field=wave', via: [3, 0.5] }, { t0: d, t1: e, q: 'scene=petri&seed=p7&field=fluid', via: [11, 0.5] }, { t0: e, t1: f, q: 'scene=petri&seed=p1&field=cyclic', via: [1, 0.6] });
    add({ t0: f, t1: s.t0, q: 'scene=planet&seed=w8&field=rd', via: [0, 0.6] }, { t0: s.t0, t1: s.t0 + 2, q: 'scene=planet&seed=w10&field=rd', via: [14, 0.6] }, { t0: s.t0 + 2, t1: g, q: 'scene=planet&seed=w9&field=turing', via: [15, 0.6], show: (t) => 1 - ramp(t, g - 0.4, g) }); }
  { const a = L('mandel.3') + 1, b = ch('mandel').t1; add({ t0: a, t1: b, q: 'scene=mandel&seed=m3', show: (t) => span(t, a, b, 1, 0.5) * (0.22 + 0.78 * ramp(t, E('mandel.3'), L('mandel.4') + 0.8)) }); }
  { const a = L('million.1') - 0.4, b = ch('million').t1, at = [L('million.3'), L('million.4'), L('million.5')]; add({ t0: a, t1: b, q: 'scene=particles:klein+lorenz+text~HELLO+heart&seed=q4&pal=j2', show: fade(a, b, 1, 0.5), drive: (s, t) => { (inst(s) as Particles).law = at.filter((x) => t >= x - 0.05).length; } }); }
  { const a = L('fourd.2') - 0.7, b = ch('fourd').t1; add({ t0: a, t1: b, q: 'scene=polytope:120-cell&seed=v2', show: fade(a, b, 1, 0.5) }); }
  { const a = L('peel.2') - 0.2, b = ch('peel').t1, at = (id: string) => L(id) - a; add({ t0: a, t1: b, q: 'scene=planet&seed=w8&field=rd&amt=0&pal=j5', show: fade(a, b, 0.4, 0.5),
    phases: [{ at: 0 }, { at: at('peel.4'), warp: 1 }, { at: at('peel.5'), warp: 1, fb: 0.86, fbP: [0.03, 0.012, 0.05, 0.6] }, { at: at('peel.6'), warp: 1, style: 1 }], drive: (s, t) => { for (const l of s.layers) l.base.uFieldAmt = ramp(t, L('peel.3'), L('peel.3') + 0.8); } }); }
  { const a = L('again.1') - 0.4, b = L('again.2') + 0.3; add({ t0: a, t1: b, q: 'scene=gyroid&seed=w2&field=turing', show: fade(a, b, 0.8, 0.8, 0.8) }); const s = sw('again'); montage(s.t0, 2, ['scene=meadow&seed=g2', 'scene=butterflies&seed=g1', 'scene=tree&seed=g3', 'scene=koi&seed=g1', 'scene=clouds&seed=g2', 'scene=bubbles&seed=g1', 'scene=lanterns&seed=g2'], [[11, 1.2], [10, 0.8], [15, 0.8], [3, 0.8], [0, 0.8], [13, 0.8], [15, 0.8]]); out[out.length - 7].via = undefined; out[out.length - 7].show = (t) => ramp(t, s.t0 - 0.05, s.t0 + 0.7); }
  { const a = ch('dance').t0, b = L('dance.2') + 0.5, c = L('dance.3') - 0.5, d = ch('dance').t1; add({ t0: a, t1: b, q: 'scene=dancers&seed=d9', via: [15, 0.8], show: (t) => 1 - ramp(t, b - 0.8, b) }, { t0: c, t1: d, q: 'scene=dancers&seed=d7', show: fade(c, d, 0.7, 0.5) }); }
  { const a = L('ebru.1') - 0.3, b = L('ebru.2') + 0.6, c = L('ebru.3') - 0.3, d = ch('ebru').t1; add({ t0: a, t1: b, q: 'scene=marble&seed=e2', show: fade(a, b, 0.8, 0.8) }, { t0: c, t1: d, q: 'scene=marble&seed=e4', show: fade(c, d, 0.9, 0.5) }); }
  { const a = E('snow.4') - 0.4, d = ch('snow').t1; add({ t0: a, t1: d, q: 'scene=snow&seed=s2&pal=n2', show: fade(a, d, 0.9, 0.5) }); }
  { const a = sw('music').t0 - 0.2, b = L('music.8') + 1; add({ t0: a, t1: b, q: 'scene=pulsar&seed=u1&field=wave', show: (t) => 0.42 * span(t, a, b, 0.8, 1.5) }); }
  { const a = ch('art').t0, b = ch('cuts').t0, at = Array.from({ length: 11 }, (_, i) => L(`art.${i + 2}`) - 0.05); add({ t0: a, t1: b, q: 'scene=neko&seed=y2', show: (t) => ramp(t, a, a + 0.7), style: (t) => { const k = at.filter((x) => t >= x).length; return t > L('art.13') + 0.2 ? STYLES.indexOf('knitted') : k; } }); }
  { const a = ch('cuts').t0, s = sw('cuts'), n = TRANSITIONS.length, step = (s.t1 - s.t0) / n, P = ['scene=rose&seed=x1', 'scene=peacock&seed=x2', 'scene=koi&seed=x3', 'scene=bubbles&seed=x4', 'scene=butterflies&seed=x5']; add({ t0: a, t1: s.t0 + step * 0.5, q: P[0], via: [0, 0.8] }); for (let i = 0; i < n; i++) add({ t0: s.t0 + (i + 0.5) * step, t1: i === n - 1 ? s.t1 : s.t0 + (i + 1.5) * step, q: P[(i + 1) % 5], via: [i, step * 0.9], show: i === n - 1 ? (t) => 1 - ramp(t, s.t1 - 0.25, s.t1) : undefined }); }
  { const a = E('bugs.4') - 0.5, b = L('bugs.5') - 0.1, d = ch('bugs').t1; add({ t0: a, t1: b, q: 'scene=gem:emerald&seed=e7', show: fade(a, b + 1, 0.7, 0.2) }, { t0: b, t1: d, q: 'scene=dancers&seed=d2', via: [0, 0.5], show: (t) => 1 - ramp(t, d - 0.5, d) }); }
  { const a = ch('numbers').t0, b = ch('numbers').t1; add({ t0: a, t1: b, q: 'scene=library&seed=z1', show: fade(a, b, 1.2, 0.8, 0.3) }); }
  { const a = L('end.1') - 0.2, c = L('end.3') - 0.4, s = sw('end'), d = (s.t1 - s.t0) / 4; add({ t0: a, t1: c, q: 'scene=aurora&seed=o1', show: (t) => ramp(t, a, a + 1.5) }, { t0: c, t1: s.t0, q: 'scene=nebula&seed=o4', via: [0, 1.4], show: (t) => mixTo(0.55, t, c, L('end.4')) }); montage(s.t0, d, ['scene=lanterns&seed=o2', 'scene=dancers&seed=o4&style=0', 'scene=fireworks&seed=o1', 'scene=particles:heart&seed=q4&pal=j5'], [[5, 1.2], [13, 1], [10, 1], [0, 1.2]]); out[out.length - 1].show = (t) => 1 - ramp(t, s.t1 - 1.4, s.t1); }
  return out;
}
const mixTo = (low: number, t: number, a: number, b: number) => 1 - (1 - low) * span(t, a, b, 1, 0.8);
