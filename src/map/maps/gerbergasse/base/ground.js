// Street, square, yards and the dry ditch with its walls and stairs. Simple version until parts/ground.js exists.
import * as THREE from 'three';
import { materials } from '../blockout/materials.js';
import { heightOf } from '../../shared/data.js';
const mid = (a, b) => (a + b) / 2;

export async function build(ctx, L) {
  materials(ctx); const b = ctx.map.builder(), deep = L.bottom - 0.6;
  for (const a of L.ground.areas) {
    const h = Math.max(a.y, a.y2 ?? a.y) - deep, g = new THREE.BoxGeometry(a.x1 - a.x0, h, a.z1 - a.z0).translate(mid(a.x0, a.x1), deep + h / 2, mid(a.z0, a.z1)), p = g.attributes.position;
    if (a.y2 != null) { for (let i = 0; i < p.count; i++) if (p.getY(i) > deep + 0.01) p.setY(i, heightOf(a, p.getX(i), p.getZ(i))); g.computeVertexNormals(); }
    if (a.steps) { b.collider(g, 'concrete', { only: 'move' }); steps(b, a, deep); } else b.add(a.mat, g, { shadow: false });
  }
  for (const h of Object.values(L.buildings)) if (h.floorY != null) { const [x0, x1, z0, z1] = h.footprint; b.box(h.floorMat, mid(x0, x1), deep, mid(z0, z1), x1 - x0 - 0.3, h.floorY - deep, z1 - z0 - 0.3, { bevel: 0 }); }
  // Walls of the ditch: wherever the bed or a ramp borders on higher ground.
  const low = L.ground.areas.filter((a) => a.kind === 'basin'), high = L.ground.areas.filter((a) => a.kind !== 'basin' && a.y > L.bottom), t = 0.16;
  for (const a of low) for (const c of high) {
    const x0 = Math.max(a.x0, c.x0), x1 = Math.min(a.x1, c.x1), z0 = Math.max(a.z0, c.z0), z1 = Math.min(a.z1, c.z1), top = c.y2 == null ? c.y : Math.min(c.y, c.y2);
    if (x1 - x0 > 0.1 && Math.abs(z1 - z0) < 0.01) b.box('fieldstone', mid(x0, x1), deep, a.z0 >= c.z1 - 0.01 ? z0 + t / 2 : z0 - t / 2, x1 - x0, top - deep - 0.004, t, { bevel: 0 });
    if (z1 - z0 > 0.1 && Math.abs(x1 - x0) < 0.01 && heightOf(a, x0 === a.x0 ? a.x0 : a.x1, z0) < top - 0.3) b.box('fieldstone', a.x0 >= c.x1 - 0.01 ? x0 + t / 2 : x0 - t / 2, deep, mid(z0, z1), t, top - deep - 0.004, z1 - z0, { bevel: 0 });
  }
  // Mouth of the culvert under the Ostgasse, and the outlet through the south wall.
  const mouth = new THREE.CircleGeometry(1.02, 24, 0, Math.PI), o = { collide: false, shadow: false }; b.add('dark', mouth, { ...o, matrix: ctx.map.pose(22.82, L.bottom, 20.2, 0, -Math.PI / 2, 0) }); b.add('dark', mouth, { ...o, matrix: ctx.map.pose(-15.6, L.bottom, 21.38, 0, Math.PI, 0) });
  return b.result();
}

// Stone steps over a slope that only bodies feel.
function steps(b, a, deep) {
  const x = a.axis === 'x', len = x ? a.x1 - a.x0 : a.z1 - a.z0, n = Math.round(Math.abs(a.y2 - a.y) / 0.17), run = len / n;
  for (let i = 0; i < n; i++) { const s = (i + 0.5) * run, y = Math.max(a.y + (a.y2 - a.y) * i / n, a.y + (a.y2 - a.y) * (i + 1) / n) - 0.03, cx = x ? a.x0 + s : mid(a.x0, a.x1), cz = x ? mid(a.z0, a.z1) : a.z0 + s; b.box('sandstone', cx, y - 0.2, cz, x ? run + 0.03 : a.x1 - a.x0, 0.2, x ? a.z1 - a.z0 : run + 0.03, { bevel: 0.02, only: 'shot' }); b.box(a.mat, cx, deep, cz, x ? run : a.x1 - a.x0, y - 0.2 - deep, x ? a.z1 - a.z0 : run, { bevel: 0, only: 'shot' }); }
}
