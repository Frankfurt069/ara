// Building blocks for the parts of the Hallenbad. bench(ctx) gives a map builder that keeps one mesh per material for the whole map (it is only 36 m long),
// and never makes collision: that stays with the simple versions in base/, which the tests of the plan have walked through.
import * as THREE from 'three';
import { materials } from './surface/materials.js';
const quiet = { collide: false };
export const mid = (a, b) => (a + b) / 2;

export function bench(ctx) {
  const kit = materials(ctx), b = kit.builder(), { box, cyl, lathe, add } = b, plain = !!ctx.mobile;
  b.plain = plain; b.random = kit.random; b.layout = kit.layout;
  b.box = (m, x, y, z, w, h, d, o) => box.call(b, m, x, y, z, w, h, d, { bevel: 0, ...o, ...quiet, ...(plain && { bevel: 0 }) });
  b.cyl = (m, p, q, r, o) => cyl.call(b, m, p, q, r, { ...o, ...quiet, seg: Math.min(o?.seg ?? 16, plain ? 6 : 64) }); b.lathe = (m, x, y, z, p, o) => lathe.call(b, m, x, y, z, p, { ...o, ...quiet, seg: Math.min(o?.seg ?? 24, plain ? 10 : 64) });
  b.add = (m, g, o) => add.call(b, m, g, { ...o, ...quiet });
  /** a box between two corners */
  b.span = (m, x0, x1, y0, y1, z0, z1, o) => { const w = Math.abs(x1 - x0), h = Math.abs(y1 - y0), d = Math.abs(z1 - z0); return w > 0.001 && h > 0.001 && d > 0.001 ? b.box(m, mid(x0, x1), Math.min(y0, y1), mid(z0, z1), w, h, d, o) : null; };
  /** the same along a wall: s0, s1 on its axis, a0, a1 across */
  b.along = (axis, m, s0, s1, y0, y1, a0, a1, o) => (axis === 'x' ? b.span(m, s0, s1, y0, y1, a0, a1, o) : b.span(m, a0, a1, y0, y1, s0, s1, o));
  /** a flat piece with corners given counter-clockwise as seen from the front */
  b.quad = (m, p, o) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([p[0], p[1], p[2], p[0], p[2], p[3]].flat(), 3)); g.computeVertexNormals(); return b.add(m, g, o); };
  /** a pipe through points with round bends */
  b.pipe = (m, points, r, { seg = 14, bend = r * 2.2, ...o } = {}) => {
    const P = points.map((p) => new THREE.Vector3(...p)); let from = P[0].clone();
    for (let i = 1; i < P.length; i++) {
      const last = i === P.length - 1, dir = P[i].clone().sub(P[i - 1]).normalize(), to = last ? P[i] : P[i].clone().addScaledVector(dir, -bend); b.cyl(m, from.toArray(), to.toArray(), r, { seg, ...o }); if (last) break;
      const next = P[i + 1].clone().sub(P[i]).normalize(), end = P[i].clone().addScaledVector(next, bend);
      b.add(m, new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(to.clone(), P[i].clone(), end.clone()), plain ? 3 : 7, r, plain ? 6 : seg, false), o); from = end;
    }
  };
  const result = b.result;
  b.done = (extra) => { const all = new Map(); for (const [key, list] of b.batches) { const [mat, , , cast] = key.split('|'), k = `${mat}|0|0|${plain ? 1 : cast}`; all.set(k, [...(all.get(k) ?? []), ...list]); } b.batches = all; return result.call(b, { colliders: 'base', ...extra }); };
  return b;
}
/** Every wall of the layout, outer and inner, with the material of its core. */
export const wallsOf = (L) => { const h = L.buildings.halle; return [...h.walls.map((w) => ({ ...w, outer: true })), ...h.partitions]; };
/** Pieces of a wall face between s0 and s1, y0 and y1, without the openings (absolute heights). call(s0, s1, y0, y1) */
export function cut(w, s0, s1, y0, y1, call, pad = 0) {
  const put = (a, b, lo, hi) => { if (b - a > 0.004 && hi - lo > 0.004) call(a, b, lo, hi); }; let at = s0;
  for (const [a, b, lo, hi] of w.openings) { const A = Math.max(a - pad, s0), B = Math.min(b + pad, s1); if (B <= A) continue; put(at, A, y0, y1); put(A, B, y0, Math.min(y1, w.y + lo - (lo > 0.02 ? pad : 0))); put(A, B, Math.max(y0, w.y + hi + pad), y1); at = B; }
  put(at, s1, y0, y1);
}
