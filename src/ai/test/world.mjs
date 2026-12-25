// Small level for headless runs in Node: boxes, exact rays, capsule push-out, grid paths. Same interface as ctx.world.
import * as THREE from 'three';

// x, z, width, depth, height. 60 x 44 m yard with walls, containers and waist-high barriers.
const BOXES = [
  [-12, -8, 6, 2.4, 2.6], [2, -10, 2.4, 6, 2.6], [14, -6, 6, 2.4, 2.6], [-16, 6, 2.4, 6, 2.6], [0, 3, 6, 2.4, 2.6], [15, 8, 2.4, 6, 2.6], [-24, -2, 8, 0.4, 3.5], [23, 1, 8, 0.4, 3.5],
  [-6, -3, 2.4, 0.5, 1.05], [7, -1, 0.5, 2.4, 1.05], [-8, 10, 2.4, 0.5, 1.05], [8, 13, 2.4, 0.5, 1.05], [-20, 14, 0.5, 2.4, 1.05], [21, -13, 2.4, 0.5, 1.05], [-3, 16, 2.4, 0.5, 1.05], [-21, -14, 2.4, 0.5, 1.05], [9, -16, 2.4, 0.5, 1.05],
  [0, -22, 60, 0.4, 5], [0, 22, 60, 0.4, 5], [-30, 0, 0.4, 44, 5], [30, 0, 0.4, 44, 5],
].map(([x, z, w, d, h]) => ({ min: [x - w / 2, 0, z - d / 2], max: [x + w / 2, h, z + d / 2] }));
const X0 = -30, Z0 = -22, W = 60, H = 44;

export function createTestWorld(random = Math.random) {
  function raycast(o, d, max = 200) {
    let best = max, hit = null, axis = 0;
    const O = [o.x, o.y, o.z], D = [d.x, d.y, d.z];
    if (D[1] < -1e-6) { const t = -O[1] / D[1]; if (t >= 0 && t < best) { best = t; hit = 'floor'; axis = 1; } }
    for (const b of BOXES) {
      let lo = 0, hi = best, a = -1;
      for (let i = 0; i < 3 && lo <= hi; i++) {
        if (Math.abs(D[i]) < 1e-9) { if (O[i] < b.min[i] || O[i] > b.max[i]) lo = Infinity; continue; }
        let t0 = (b.min[i] - O[i]) / D[i], t1 = (b.max[i] - O[i]) / D[i];
        if (t0 > t1) [t0, t1] = [t1, t0];
        if (t0 > lo) { lo = t0; a = i; }
        hi = Math.min(hi, t1);
      }
      if (lo <= hi && lo < best) { best = lo; hit = b; axis = Math.max(0, a); }
    }
    if (!hit) return null;
    const n = [0, 0, 0]; n[axis] = -Math.sign(D[axis]) || 1;
    return { point: new THREE.Vector3().copy(d).multiplyScalar(best).add(o), normal: new THREE.Vector3(...n), distance: best, surface: hit === 'floor' ? 'concrete' : 'metal' };
  }
  function capsuleMove(pos, vel, dt, { radius = 0.35 } = {}) {
    pos.addScaledVector(vel, dt);
    let grounded = false;
    if (pos.y <= 0) { pos.y = 0; vel.y = Math.max(0, vel.y); grounded = true; }
    for (const b of BOXES) {
      const cx = Math.min(b.max[0], Math.max(b.min[0], pos.x)), cz = Math.min(b.max[2], Math.max(b.min[2], pos.z)), dx = pos.x - cx, dz = pos.z - cz, d = Math.hypot(dx, dz);
      if (d < radius && d > 1e-6 && pos.y < b.max[1]) { pos.x = cx + (dx / d) * radius; pos.z = cz + (dz / d) * radius; }
    }
    return { pos, vel, grounded, normal: new THREE.Vector3(0, 1, 0), surface: 'concrete' };
  }
  const free = new Uint8Array(W * H).fill(1);
  for (let i = 0; i < free.length; i++) { const x = X0 + (i % W) + 0.5, z = Z0 + ((i / W) | 0) + 0.5; if (BOXES.some((b) => x > b.min[0] - 0.4 && x < b.max[0] + 0.4 && z > b.min[2] - 0.4 && z < b.max[2] + 0.4)) free[i] = 0; }
  const cell = (p) => Math.min(H - 1, Math.max(0, Math.floor(p.z - Z0))) * W + Math.min(W - 1, Math.max(0, Math.floor(p.x - X0)));
  const centre = (i) => new THREE.Vector3(X0 + (i % W) + 0.5, 0, Z0 + ((i / W) | 0) + 0.5), open = [...free.keys()].filter((i) => free[i]);
  const nearest = (i) => { if (free[i]) return i; const c = centre(i); let best = -1, d = Infinity; for (const j of open) { const e = centre(j).distanceTo(c); if (e < d) { d = e; best = j; } } return best; };
  function findPath(a, b) { // Dijkstra with a bucket list, plenty for 2640 cells
    const s = nearest(cell(a)), e = nearest(cell(b)), cost = new Float32Array(W * H).fill(Infinity), from = new Int32Array(W * H).fill(-1), buckets = [[s]];
    cost[s] = 0;
    for (let k = 0; k < buckets.length; k++) for (const c of buckets[k] ?? []) {
      if (Math.floor(cost[c]) < k) continue;
      const x = c % W, z = (c / W) | 0;
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, nz = z + dz, n = nz * W + nx;
        if (nx < 0 || nz < 0 || nx >= W || nz >= H || !free[n] || (dx && dz && (!free[z * W + nx] || !free[nz * W + x]))) continue;
        const g = cost[c] + Math.hypot(dx, dz);
        if (g < cost[n] - 1e-4) { cost[n] = g; from[n] = c; (buckets[Math.floor(g)] ??= []).push(n); }
      }
    }
    const out = [];
    for (let c = e; c !== s && c >= 0; c = from[c]) out.push(centre(c));
    return out.reverse();
  }
  const at = (x, z, yaw = 0) => ({ pos: new THREE.Vector3(x, 0, z), yaw });
  return {
    raycast, capsuleMove, boxes: BOXES, zoneAt: () => 'Test', spawns: { player: [at(0, 19)], enemy: [at(-24, -18), at(24, -18), at(0, -18), at(-27, 4), at(27, 5), at(12, -19), at(-12, -18)] },
    nav: { findPath, isFree: (p) => p.x > X0 && p.x < X0 + W && p.z > Z0 && p.z < Z0 + H && !!free[cell(p)], randomPoint: () => centre(open[(random() * open.length) | 0]) },
  };
}
