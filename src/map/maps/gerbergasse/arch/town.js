// The town behind the houses, never reached: a second row of roofs that closes the gaps, and the tower of the old church in the north-west, the landmark one can point at from everywhere.
import * as THREE from 'three';
import { pose } from '../../../builder.js';
import { frame, block, reseed, rnd, smooth, PROFILE } from './shapes.js';
import { roof, chimney } from './roof.js';
const ROW = [ // x0, x1, z0, z1, eaves, ridge, wall
  [-29, -19, -42, -33, 9.5, 'x', 'limeSand'], [-7, 3, -40, -32, 10.5, 'z', 'limeRose'], [6, 17, -42, -33, 9.4, 'x', 'limeWhite'], [20, 31, -40, -32, 10.6, 'x', 'limeSage'], [-52, -43, -18, -7, 10.4, 'z', 'limeOchre'], [-51, -43, 2, 13, 9.6, 'z', 'limeWhite'],
  [43, 52, -17, -5, 10.2, 'z', 'limeRose'], [43, 51, 1, 12, 9.8, 'z', 'limeSand'], [-24, -13, 33, 42, 9.4, 'x', 'limeOchre'], [-7, 5, 33, 42, 10.4, 'x', 'limeWhite'], [10, 21, 33, 42, 9.6, 'x', 'limeSage'],
];
export function town(b, plain) {
  reseed(3000); if (!plain) for (const [x0, x1, z0, z1, y, ridge, wall] of ROW) { b.box(wall, (x0 + x1) / 2, 4, (z0 + z1) / 2, x1 - x0, y - 4, z1 - z0, { bevel: 0, collide: false, shadow: false }); roof(b, { x0, x1, z0, z1, y, rise: 3.6 + rnd(0, 0.8), ridge, wall, plain: true, seen: '', gutters: false, tone: [rnd(0.85, 1.1), rnd(0.85, 1), 0.92] }); chimney(b, x0 + (x1 - x0) * rnd(0.25, 0.7), y + 2, (z0 + z1) / 2 + 0.6, y + 5, { plain: true }); }
  const cx = -16, cz = -41, w = 6.4, h = 21; for (let i = 0; i < 4; i++) { const F = frame(b, pose(cx, 0, cz, 0, i * Math.PI / 2, 0).multiply(pose(0, 0, w / 2)), plain); // four faces of the tower
    F.skin('fieldstone', { u0: -w / 2, u1: w / 2, v0: 5, v1: h, holes: [{ a: -1.15, c: -0.25, lo: 15.6, hi: 18.8, deep: 0.5 }, { a: 0.25, c: 1.15, lo: 15.6, hi: 18.8, deep: 0.5 }], cutsV: [9, h - 2], tint: [1.15, 1.1, 1], shade: (u, v) => 1 - 0.25 * (1 - smooth(0, 1.4, h - v)), dirt: (u, v) => 0.3 * (1 - smooth(0, 3, h - v)) });
    for (const u of [-0.7, 0.7]) { for (let k = 0; k < (plain ? 0 : 9); k++) F.put('timber', u, 15.7 + k * 0.33, -0.42, 0.9, 0.2, 0.04, { rx: -0.6, c: 0, open: false }); if (!plain) { const g = new THREE.TorusGeometry(0.56, 0.13, 6, 12, Math.PI); F.add('sandstone', g, { at: pose(u, 18.8, 0.02), uv: true }); } }
    if (!plain) for (const s of [-1, 1]) for (let k = 0; k < 28; k++) F.put('sandstone', s * (w / 2 - (k % 2 ? 0.3 : 0.42)), 5.4 + k * 0.55, -0.1, k % 2 ? 0.62 : 0.86, 0.54, 0.16, { c: 0.02 }); for (const v of [14.6, 20.6]) F.moulding('sandstone', -w / 2, w / 2, v, PROFILE.cornice, { mitre: [1, 1] });
    const face = new THREE.CircleGeometry(1.15, plain ? 16 : 36); F.add('limeWhite', face, { at: pose(0, 12.6, 0.06), uv: true, tint: [0.95, 0.95, 0.92] }); F.add('sandstone', new THREE.TorusGeometry(1.2, 0.1, 6, plain ? 12 : 32), { at: pose(0, 12.6, 0.06), uv: true }); for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6; F.put('iron', Math.sin(a) * 0.98, 12.6 + Math.cos(a) * 0.98 - 0.12, 0.07, k % 3 ? 0.05 : 0.09, 0.24, 0.02, { rz: -a, c: 0, shadow: false }); }
    for (const [a, l] of [[-0.55, 0.92], [3.95, 0.62]]) F.put('iron', Math.sin(a) * l / 2, 12.6 + Math.cos(a) * l / 2 - l / 2, 0.09, 0.07, l, 0.02, { rz: -a, c: 0, shadow: false }); } // ten to five, when the people had left
  const spire = new THREE.CylinderGeometry(0, w * 0.76, 13, 4, 6, false, Math.PI / 4), p = spire.attributes.position; for (let i = 0; i < p.count; i++) { const t = (p.getY(i) + 6.5) / 13, k = 1 + 0.28 * Math.exp(-t * 9); p.setXYZ(i, p.getX(i) * k, p.getY(i), p.getZ(i) * k); } spire.computeVertexNormals(); const flat = spire.toNonIndexed(); flat.computeVertexNormals(); b.add('rooftile', flat, { collide: false, matrix: pose(cx, h + 6.4, cz), tint: [0.62, 0.6, 0.62, 0.5] });
  b.cyl('iron', [cx, h + 12.6, cz], [cx, h + 15.2, cz], 0.05, { collide: false, seg: 6 }); b.add('iron', new THREE.SphereGeometry(0.28, 12, 8), { collide: false, matrix: pose(cx, h + 13.2, cz) }); b.add('iron', block(0.9, 0.08, 0.08, 0), { collide: false, matrix: pose(cx, h + 14.6, cz) });
}
