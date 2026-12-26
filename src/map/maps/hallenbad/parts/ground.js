// Floors. The basin gets its own wall tiles, the scum line and drains; the plant corridor a worn screed.
import * as THREE from 'three';
import { bench, mid } from '../shapes.js';
import { heightOf } from '../../shared/data.js';
import { water } from '../surface/sheet.js';
export function build(ctx, L) {
  const b = bench(ctx), { x0, x1, z0, z1 } = L.basin, dark = { concreteDark: 'hbFloor' };
  for (const a of L.ground.areas) {
    const g = new THREE.PlaneGeometry(a.x1 - a.x0, a.z1 - a.z0).rotateX(-Math.PI / 2).translate(mid(a.x0, a.x1), 0, mid(a.z0, a.z1)), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, a.y2 == null ? a.y : heightOf(a, p.getX(i), p.getZ(i))); g.computeVertexNormals(); b.add(dark[a.mat] ?? a.mat, g, { shadow: false });
  }
  const low = (x) => L.groundY(x * 0.998, 0) - 0.03, W = 'tilePoolWall', wall = (p, q) => { for (const [mat, lo, hi, k] of [[W, null, -0.22, 0], ['tileDark', -0.22, -0.06, 0.003], [W, -0.06, 0, 0]]) { const nx = q[1] - p[1], nz = p[0] - q[0], l = Math.hypot(nx, nz), ox = nx / l * k, oz = nz / l * k, f = (v, y) => [v[0] + ox, y ?? low(v[0]), v[1] + oz]; b.quad(mat, [f(p, lo), f(q, lo), f(q, hi), f(p, hi)], { shadow: false }); } };
  wall([x0, z0], [x1, z0]); wall([x1, z0], [x1, z1]); wall([x1, z1], [x0, z1]); wall([x0, z1], [x0, z0]);
  // The earth below the building keeps the sun out of the basin walls.
  b.span('concreteDark', x0 - 5, x1 + 5, L.bottom - 0.5, L.bottom - 0.3, z0 - 4, z1 + 4);
  for (const s of [-1, 1]) { b.span('concreteDark', x0 - 4, x1 + 4, L.bottom - 0.3, -0.1, s * (z1 + 0.1), s * (z1 + 0.4)); b.span('concreteDark', s * (x1 + 0.1), s * (x1 + 0.4), L.bottom - 0.3, -0.1, z0, z1); }
  const f = L.buildings.halle.footprint; for (const s of [0, 1]) { const x = f[s], z = f[2 + s], o = s ? 1 : -1; b.span('concreteDark', x + o * 0.12, x + o * 0.6, -0.6, 0.25, f[2] - 0.6, f[3] + 0.6); b.span('concreteDark', f[0] - 0.6, f[1] + 0.6, -0.6, 0.25, z + o * 0.12, z + o * 0.6); } // plinth outside: no sun under the walls
  // Rain water in the deep end. Shots splash and steps sound wet, but one walks on the floor below it.
  const top = L.bottom + 0.17, slope = (L.basin.shallow - L.basin.deep) / (x1 - x0), from = x1 - (top - L.bottom) / slope - 0.05, plane = new THREE.PlaneGeometry(x1 - from, z1 - z0).rotateX(-Math.PI / 2).translate(mid(from, x1), top, 0);
  const m = new THREE.MeshStandardMaterial({ color: 0x16201a, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.8, depthWrite: false, emissiveIntensity: 0 }); m.name = 'hallenbad water'; if (!ctx.mobile) water(m, { top, slope, deep: [x1, L.bottom] });
  const pool = new THREE.Mesh(plane, m); pool.name = 'hallenbad water'; pool.receiveShadow = true; pool.renderOrder = 1; pool.matrixAutoUpdate = false;
  return b.done({ objects: [pool] });
}
