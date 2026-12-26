// The four salt heaps of the Kristallhof as the last shift left them: one half loaded, a shovel in the crust, boards that kept the salt together, clods around the foot.
import * as THREE from 'three';
import { bench } from '../../salzwerk/shapes.js';
import { models } from '../../salzwerk/models.js';
import { open as ground, thrift } from '../ground/shared.js';
import { form, mesh } from './heap.js';
// Towards which side the wheel loader dug: angle from +x to +z. They look at the way the loader came from.
const BITE = [-2.2, 2.75, -0.55, 1.9];

export async function build(ctx, L) {
  const b = bench(ctx, 'kristallhof'), rnd = (b.random = b.at(0).random), plain = b.plain, m = models(ctx), objects = [], colliders = [];
  ground(ctx, L); const salt = ctx.map.material('outSalt'), lumps = [];
  for (const [k, h] of L.heaps.entries()) {
    const F = form(h, k, BITE[k % BITE.length]), at = ctx.map.pose(h.x, 0, h.z), n = plain ? [18, 44] : [Math.round(h.r * 15), Math.round(h.r * 36)];
    b.add('outSalt', mesh(F, n[0], n[1]), { matrix: at, uv: false }); const solid = mesh(F, 13, 30, { fine: false, sink: 0.12, skirt: 0.02 }); colliders.push({ geometry: solid, surface: 'salt', matrix: at });
    if (plain) continue;
    // Clods: many near the foot and below the bitten face, few further out
    for (let i = 0; i < h.r * 90; i++) { const near = rnd() < 0.42, a = near ? F.bite + rnd(-0.75, 0.75) : rnd(0, 6.283), R = F.reach(a), d = near ? R * rnd(0.5, 1.04) : R * (0.9 + rnd() ** 2.2 * 0.42), x = Math.cos(a) * d, z = Math.sin(a) * d, s = 0.012 + rnd() ** 5 * 0.06; if (!open(L, h.x + x, h.z + z)) continue; const y = d < R ? F.height(x, z) : 0; lumps.push(ctx.map.pose(h.x + x, y + s * 0.2, h.z + z, rnd(-0.6, 0.6), rnd(0, 6.28), rnd(-0.6, 0.6)).scale(new THREE.Vector3(s * rnd(0.8, 1.3), s * rnd(0.55, 0.9), s))); }
  }
  if (!plain) {
    for (const g of [0, 1, 2]) { const list = lumps.filter((_, i) => i % 3 === g), q = ctx.map.instanced(clod(rnd), salt, list); q.name = `salt clods ${g}`; objects.push(q); }
    // A shovel left standing in the salt, a broom beside it, a bucket
    const F0 = form(L.heaps[1], 1, BITE[1]), put = (heap, id, a, d, lean, up = 0, turn = 0) => { const h = L.heaps[heap], F = form(h, heap, BITE[heap]), x = Math.cos(a) * d, z = Math.sin(a) * d; m.put(id, m.at(h.x + x, F.height(x, z, false) + up, h.z + z, turn, 1, lean)); };
    put(1, 'spade', 2.2, 2.5, 0.22, -0.16, 0.6); put(0, 'spade', 0.4, 4.1, -0.28, -0.14, 2.2); put(0, 'bucket', 0.62, 5.15, 0, 0, 1);
  }
  return thrift(b).done({ objects: [...objects, ...await m.objects()], colliders });
}
const open = (L, x, z) => x > L.bounds.x0 + 0.5 && !Object.values(L.buildings).some(({ footprint: f }) => x > f[0] - 0.3 && x < f[1] + 0.3 && z > f[2] - 0.3 && z < f[3] + 0.3) && z < L.ground.kerb.z - 0.3 && L.props.every((p) => { const [w, , d] = L.kinds[p.kind], dx = x - p.x, dz = z - p.z, c = Math.cos(p.rot), s = Math.sin(p.rot); return Math.abs(dx * c - dz * s) > w / 2 + 0.05 || Math.abs(dx * s + dz * c) > d / 2 + 0.05; });
/** A clod of baked salt with flat broken faces */
function clod(rnd) {
  const g = new THREE.BoxGeometry(1.5, 1.3, 1.4).toNonIndexed(), p = g.attributes.position, seen = new Map(), uv = []; for (let i = 0; i < p.count; i++) { const key = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => v.toFixed(3)).join(); if (!seen.has(key)) seen.set(key, [rnd(0.6, 1.12), rnd(0.6, 1.12), rnd(0.6, 1.12)]); const [s, u, v] = seen.get(key); p.setXYZ(i, p.getX(i) * s, p.getY(i) * u, p.getZ(i) * v); uv.push(p.getX(i) * 0.08 + p.getY(i) * 0.05, p.getZ(i) * 0.08 + p.getY(i) * 0.03); }
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g;
}
