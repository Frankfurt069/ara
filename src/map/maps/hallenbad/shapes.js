// Building blocks for the parts of the Hallenbad. bench(ctx) gives a map builder that keeps one mesh per material for the whole map (it is only 36 m long),
// and never makes collision: that stays with the simple versions in base/, which the tests of the plan have walked through.
import * as THREE from 'three';
import { materials } from './surface/materials.js';
import { pose } from '../../builder.js';
const quiet = { collide: false };
// On phones only these cast a shadow, and every material stays one mesh.
const CASTS = new Set(['hbForm', 'hbPaint', 'hbFloor', 'concreteDark', 'paintGrey', 'hbGrey', 'hbClad', 'hbWoven', 'paintTeal', 'tileTeal', 'hbSheet', 'hbCarton']);
export const mid = (a, b) => (a + b) / 2;

export function bench(ctx) {
  const kit = materials(ctx), b = kit.builder(), { box, cyl, add } = b, plain = !!ctx.mobile;
  b.plain = plain; b.random = kit.random; b.layout = kit.layout;
  // Bevelled boxes come from chamfer() below: 44 triangles that look round, not the 300 of the shared builder.
  b.box = (m, x, y, z, w, h, d, { bevel = 0, matrix, rotX = 0, rotY = 0, rotZ = 0, ...o } = {}) => {
    o.shadow ??= [w, h, d].filter((v) => v > 0.05).length > 1; if ([w, h, d].filter((v) => v < 0.014).length) bevel = 0; // thin things cast no shadow of their own
    const r = Math.min(bevel, w / 2.2, h / 2.2, d / 2.2); if (plain || r < 0.003) return box.call(b, m, x, y, z, w, h, d, { bevel: 0, matrix, rotX, rotY, rotZ, ...o, ...quiet });
    const at = pose(x, y + h / 2, z, rotX, rotY, rotZ); if (matrix) at.premultiply(matrix); return add.call(b, m, chamfer(w, h, d, r), { ...o, ...quiet, matrix: at });
  };
  b.cyl = (m, p, q, r, o) => cyl.call(b, m, p, q, r, { shadow: r > 0.021, ...o, ...quiet, seg: Math.min(o?.seg ?? 16, plain ? 6 : r < 0.013 ? 5 : r < 0.03 ? 8 : 40) }); b.lathe = (m, x, y, z, p, { seg = 24, matrix, rotX = 0, rotY = 0, rotZ = 0, ...o } = {}) => { const at = pose(x, y, z, rotX, rotY, rotZ); if (matrix) at.premultiply(matrix); return add.call(b, m, new THREE.LatheGeometry(p.map(([r, h]) => new THREE.Vector2(Math.max(r, 0.0005), h)), Math.min(seg, plain ? 10 : 64)), { ...o, ...quiet, matrix: at }); };
  // A triangle without area has no normal; a zero normal becomes NaN in the shader and could blacken the whole picture.
  b.add = (m, g, o) => { const n = g.attributes.normal; if (n) for (let i = 0; i < n.count; i++) if (!(n.getX(i) ** 2 + n.getY(i) ** 2 + n.getZ(i) ** 2 > 1e-4)) n.setXYZ(i, 0, 1, 0); return add.call(b, m, g, { ...o, ...quiet }); };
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
      seg = Math.min(seg, r < 0.013 ? 5 : r < 0.03 ? 8 : 40); const next = P[i + 1].clone().sub(P[i]).normalize(), end = P[i].clone().addScaledVector(next, bend);
      b.add(m, new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(to.clone(), P[i].clone(), end.clone()), plain ? 3 : 5, r, plain ? 6 : seg, false), { shadow: r > 0.021, ...o }); from = end;
    }
  };
  const result = b.result;
  b.done = (extra) => { const all = new Map(); for (const [key, list] of b.batches) { const [mat, , , cast] = key.split('|'), k = `${mat}|0|0|${plain ? (CASTS.has(mat) ? 1 : 0) : cast}`; all.set(k, [...(all.get(k) ?? []), ...list]); } b.batches = all; return result.call(b, { colliders: 'base', ...extra }); };
  return b;
}
/** A box with cut edges. The cuts carry the normals of the faces beside them, so the edge catches light like a round one. */
export function chamfer(w, h, d, r) {
  const H = [w / 2, h / 2, d / 2], pos = [], nor = [], at = (s, face) => s.map((k, a) => k * (a === face ? H[a] : H[a] - r)), unit = (a, k) => [0, 1, 2].map((i) => (i === a ? k : 0));
  const tri = (list, out) => { const [[p], [q], [t]] = list, u = q.map((v, i) => v - p[i]), v = t.map((x, i) => x - p[i]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; if (n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0) list = [list[0], list[2], list[1]]; for (const [P, N] of list) { pos.push(...P); nor.push(...N); } };
  const four = (a, b, c, e, out) => { tri([a, b, c], out); tri([a, c, e], out); };
  for (let a = 0; a < 3; a++) { const b = (a + 1) % 3, c = (a + 2) % 3; for (const k of [-1, 1]) {
    const n = unit(a, k), corner = (i, j) => { const s = []; s[a] = k; s[b] = i; s[c] = j; return [at(s, a), n]; }; four(corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1), n);
    for (const j of [-1, 1]) { const m = unit(b, j), end = (e, f) => { const s = []; s[a] = k; s[b] = j; s[c] = e; return [at(s, f), f === a ? n : m]; }; four(end(-1, a), end(1, a), end(1, b), end(-1, b), n.map((v, i) => v + m[i])); }
  } }
  for (const i of [-1, 1]) for (const j of [-1, 1]) for (const k of [-1, 1]) { const s = [i, j, k]; tri([0, 1, 2].map((f) => [at(s, f), unit(f, s[f])]), s); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); return g;
}
/** What is left of a pane between s0 and s1, y0 and y1, as triangles in `out`. P(s, h, k) gives the place in the world. state: whole, broken, shards */
export function pane(out, P, s0, s1, y0, y1, state, rnd) {
  const ring = 14, edge = (k) => { const u = (k / ring) * Math.PI * 2, x = Math.cos(u), z = Math.sin(u), q = Math.max(Math.abs(x), Math.abs(z)); return [(s0 + s1) / 2 + x / q * (s1 - s0) / 2, (y0 + y1) / 2 + z / q * (y1 - y0) / 2]; };
  if (state === 'whole') { out.push([P(s0, y0), P(s1, y0), P(s1, y1)], [P(s0, y0), P(s1, y1), P(s0, y1)]); return; }
  // splinters from the frame towards a jagged hole
  const cx = s0 + (s1 - s0) * rnd(0.3, 0.7), cy = y0 + (y1 - y0) * rnd(0.35, 0.7), size = state === 'broken' ? 0.34 : 0.86, hole = Array.from({ length: ring }, (_, k) => { const [x, z] = edge(k), f = Math.min(0.97, size * rnd(0.55, 1.2)); return [cx + (x - cx) * f, cy + (z - cy) * f]; });
  for (let k = 0; k < ring; k++) {
    const q = (k + 1) % ring, [ax, ay] = edge(k), [bx, by] = edge(q); if (state === 'shards' && rnd() < 0.28) continue; const mx = (hole[k][0] + hole[q][0]) / 2, my = (hole[k][1] + hole[q][1]) / 2, corner = Math.abs(ax - bx) > 0.01 && Math.abs(ay - by) > 0.01 ? [Math.abs(ax - cx) > Math.abs(bx - cx) ? ax : bx, Math.abs(ay - cy) > Math.abs(by - cy) ? ay : by] : null;
    if (corner) out.push([P(ax, ay), P(...corner), P(bx, by)]); if (rnd() < 0.5) out.push([P(ax, ay), P(bx, by), P(...hole[k])], [P(bx, by), P(...hole[q]), P(...hole[k])]); else out.push([P(ax, ay), P(bx, by), P(mx + (ax - mx) * 0.25, my + (ay - my) * 0.25)]);
  }
}
/** Every wall of the layout, outer and inner, with the material of its core. */
export const wallsOf = (L) => { const h = L.buildings.halle; return [...h.walls.map((w) => ({ ...w, outer: true })), ...h.partitions]; };
/** Pieces of a wall face between s0 and s1, y0 and y1, without the openings (absolute heights). call(s0, s1, y0, y1) */
export function cut(w, s0, s1, y0, y1, call, pad = 0) {
  const put = (a, b, lo, hi) => { if (b - a > 0.004 && hi - lo > 0.004) call(a, b, lo, hi); }; let at = s0;
  for (const [a, b, lo, hi] of w.openings) { const A = Math.max(a - pad, s0), B = Math.min(b + pad, s1); if (B <= A) continue; put(at, A, y0, y1); put(A, B, y0, Math.min(y1, w.y + lo - (lo > 0.02 ? pad : 0))); put(A, B, Math.max(y0, w.y + hi + pad), y1); at = B; }
  put(at, s1, y0, y1);
}
