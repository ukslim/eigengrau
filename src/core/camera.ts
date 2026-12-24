export type V3 = [number, number, number];
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a: V3): V3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
/** Eased pointer position: every camera, on either side of the bus, leans toward it. */
/** The viewer's hand: -1..1 across the screen, `live` fades when it rests. */
export const POINT = { x: 0, y: 0, live: 0, down: false };
export const LEAN: [number, number] = [0, 0];
/** Columns right, up, forward: the same convention as look() in GLSL. */
export function look(ro: V3, ta: V3, roll: number): number[] {
  let f = norm(sub(ta, ro)), r = norm(cross(f, [Math.sin(roll), Math.cos(roll), 0])), u = cross(r, f);
  const [x, y] = LEAN; f = norm([0, 1, 2].map((i) => f[i] + r[i] * x * 0.38 + u[i] * y * 0.26) as V3); r = norm(cross(f, u)); u = cross(r, f);
  return [...r, ...u, ...f];
}
/** Stereo: the camera moved sideways to one eye, for a scene whose focus is `dist` ahead. The vertex shader adds uEye to x after the divide. The same sums as eye() in GLSL. */
export function eyeAt(ro: V3, cam: number[], eye: number, fov: number, dist: number): V3 { const k = (eye * dist) / fov; return [ro[0] + cam[0] * k, ro[1] + cam[1] * k, ro[2] + cam[2] * k]; }
/** 4D rotation as a product of plane rotations; planes given as axis pairs. */
export function rot4(planes: [number, number, number][]): number[] {
  let m = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  for (const [i, j, a] of planes) {
    const c = Math.cos(a), s = Math.sin(a), n = [...m];
    for (let k = 0; k < 4; k++) { n[k * 4 + i] = c * m[k * 4 + i] - s * m[k * 4 + j]; n[k * 4 + j] = s * m[k * 4 + i] + c * m[k * 4 + j]; }
    m = n;
  }
  return m;
}
