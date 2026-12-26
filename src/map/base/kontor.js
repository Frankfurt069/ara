// Stand-in interior of the Kontor, and the collision of the finished one: lining, partitions, door leaves, upper floor, stairs, balcony, furniture. Everything comes from the layout.
import * as THREE from 'three';
import { cut } from '../maps/hallenbad/shapes.js';
const SOFT = { armchair: 'fabric', cartons: 'wood' }, IRON = new Set(['safe', 'files', 'rack', 'rack2', 'locker', 'fridge', 'samples']);
export function build(ctx, L) {
  const b = ctx.map.builder(), k = L.buildings.kontor, T = 0.3, q = k.lining, [X0, X1, Z0, Z1] = k.footprint, inside = { bevel: 0 }; k.partitions.forEach((w) => b.wall(w)); k.stairs.forEach((s) => b.stairs(s));
  // lining of the outer walls, around the openings
  for (const w of k.walls) { const mid = w.axis === 'x' ? (Z0 + Z1) / 2 : (X0 + X1) / 2, side = Math.sign(mid - w.at), a = w.at + side * (w.t / 2 + q / 2), [s0, s1] = w.axis === 'x' ? [X0 + 0.2, X1 - 0.2] : [Z0 + 0.2 + q, Z1 - 0.2 - q], y0 = w.upper ? k.upperY : k.floorY, y1 = w.upper ? k.height - 0.01 : k.upperY - T;
    cut(w, s0, s1, y0, y1, (s, e, lo, hi) => (w.axis === 'x' ? b.box('plaster', (s + e) / 2, lo, a, e - s, hi - lo, q, inside) : b.box('plaster', a, lo, (s + e) / 2, q, hi - lo, e - s, inside))); }
  for (const s of k.slabs) b.box('woodDark', (s.x0 + s.x1) / 2, k.upperY - T, (s.z0 + s.z1) / 2, s.x1 - s.x0, T, s.z1 - s.z0, inside);
  // door leaves stop bullets, bodies push past them
  for (const { leaf, w, from, to, wide, top } of leavesOf(k)) b.collider(new THREE.BoxGeometry(wide, top - 0.05, 0.04).translate(wide / 2, top / 2, 0), 'wood', { matrix: leafMatrix(w, from, to, leaf, k.lining), only: 'shot' });
  // stairs: closed below, rails upstairs
  const [st] = k.stairs, [, last] = k.slabs, side = st.x + st.width / 2, end = st.z + st.run; b.railing('steel', 'x', last.z0, side, last.x1, k.upperY);
  for (let i = 0; i < 6; i++) { const z0 = st.z + (i * st.run) / 6, h = (st.height * i) / 6 - 0.05; if (h > 0.1) b.box('woodDark', side - 0.03, 0, z0 + st.run / 12, 0.05, h, st.run / 6, inside); } b.box('woodDark', st.x, 0, end - 0.12, st.width - 0.08, st.height - T, 0.05, inside);
  const c = k.balcony; b.box('concrete', (c.x0 + c.x1) / 2, c.y - 0.2, (c.z0 + c.z1) / 2, c.x1 - c.x0, 0.2, c.z1 - c.z0); b.railing('steel', 'z', c.x0, c.z0, c.z1, c.y); for (const z of [c.z0, c.z1]) b.railing('steel', 'x', z, c.x0, c.x1, c.y);
  for (const [kind, floor, x, z, turn, w, h, d] of k.furniture) b.box(IRON.has(kind) ? 'paintGrey' : 'wood', x, floor ? k.upperY : k.floorY, z, w, h, d, { rotY: turn, surface: SOFT[kind], bevel: 0 });
  return b.result();
}
/** Every door leaf of the house: { w wall, from, to opening, leaf, wide, top }. Doors of the facade have two. */
export const leavesOf = (k) => [...k.walls, ...k.partitions].flatMap((w) => w.openings.flatMap(([from, to, , top, kind, leaf]) => (kind === 'door' && leaf ? [leaf].flat().map((l) => ({ w, from, to, leaf: l, top, wide: (to - from) / (Array.isArray(leaf) ? 2 : 1) - 0.05 })) : [])));
/** Place of a door leaf: its hinge edge at the origin, the leaf along +x, its face to +z. Shared with parts/kontor. Leaves of the facade hang at the inner edge of the wall. */
export function leafMatrix(w, from, to, { hinge, side, open }, lining) {
  const s = hinge === 'a' ? from + 0.045 : to - 0.045, dir = hinge === 'a' ? 1 : -1, out = side * (w.t / 2 + (w.t > 0.3 ? lining + 0.02 : 0.03)), a = (open * Math.PI) / 180, u = [Math.cos(a) * dir, Math.sin(a) * side]; // along the wall, across it
  const [dx, dz] = w.axis === 'x' ? u : [u[1], u[0]], at = w.axis === 'x' ? [s, w.y, w.at + out] : [w.at + out, w.y, s]; return new THREE.Matrix4().makeRotationY(Math.atan2(-dz, dx)).setPosition(...at);
}
