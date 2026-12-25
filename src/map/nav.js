import * as THREE from 'three';
const X0 = -44, Z0 = -34, W = 88, H = 68;
export function createNav(boxes, world) {
  const free = new Uint8Array(W * H).fill(1), up = new THREE.Vector3(0, -1, 0), o = new THREE.Vector3();
  for (const b of boxes) { if (b.max.y < 0.35 || b.min.y > 1.7 || b.max.x - b.min.x > 80) continue; if ((b.max.x - b.min.x) > 6 && (b.max.z - b.min.z) > 6) { continue; }
    for (let z = Math.max(0, Math.floor(b.min.z - 0.35 - Z0)); z <= Math.min(H - 1, b.max.z + 0.35 - Z0); z++) for (let x = Math.max(0, Math.floor(b.min.x - 0.35 - X0)); x <= Math.min(W - 1, b.max.x + 0.35 - X0); x++) { const cx = X0 + x + 0.5, cz = Z0 + z + 0.5; if (cx > b.min.x - 0.4 && cx < b.max.x + 0.4 && cz > b.min.z - 0.4 && cz < b.max.z + 0.4) free[z * W + x] = 0; } }
  for (let i = 0; i < W * H; i++) if (free[i]) { o.set(X0 + (i % W) + 0.5, 1.6, Z0 + ((i / W) | 0) + 0.5); const h = world.raycast(o, up, 3); if (!h || h.point.y > 0.35) free[i] = 0; }
  const cell = (p) => THREE.MathUtils.clamp(Math.floor(p.z - Z0), 0, H - 1) * W + THREE.MathUtils.clamp(Math.floor(p.x - X0), 0, W - 1), pos = (i) => new THREE.Vector3(X0 + (i % W) + 0.5, 0, Z0 + ((i / W) | 0) + 0.5);
  const near = (i) => { if (free[i]) return i; for (let r = 1; r < 8; r++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) { const x = (i % W) + dx, z = ((i / W) | 0) + dz; if (x >= 0 && z >= 0 && x < W && z < H && free[z * W + x]) return z * W + x; } return -1; };
  const g = new Float32Array(W * H), from = new Int32Array(W * H), N = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.42], [-1, 1, 1.42], [1, -1, 1.42], [-1, -1, 1.42]];
  function findPath(a, b) {
    const s = near(cell(a)), e = near(cell(b)); if (s < 0 || e < 0) return []; g.fill(Infinity); from.fill(-1); g[s] = 0; const ex = e % W, ez = (e / W) | 0, heap = [[0, s]];
    const push = (n) => { let i = heap.push(n) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } }, pop = () => { const t = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let i = 0; for (;;) { let m = i, a1 = 2 * i + 1; if (a1 < heap.length && heap[a1][0] < heap[m][0]) m = a1; if (a1 + 1 < heap.length && heap[a1 + 1][0] < heap[m][0]) m = a1 + 1; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return t; };
    while (heap.length) { const [, c] = pop(); if (c === e) break; const cx = c % W, cz = (c / W) | 0; for (const [dx, dz, w] of N) { const x = cx + dx, z = cz + dz; if (x < 0 || z < 0 || x >= W || z >= H) continue; const n = z * W + x; if (!free[n] || (dx && dz && (!free[cz * W + x] || !free[z * W + cx]))) continue; const c2 = g[c] + w; if (c2 < g[n]) { g[n] = c2; from[n] = c; push([c2 + Math.hypot(x - ex, z - ez), n]); } } }
    if (from[e] < 0) return []; const out = []; for (let c = e; c !== s && c >= 0; c = from[c]) out.push(pos(c)); return out.reverse();
  }
  const list = [...free.keys()].filter((i) => free[i]); return { findPath, randomPoint: () => pos(list[(Math.random() * list.length) | 0]), isFree: (p) => !!free[cell(p)], free, size: [W, H, X0, Z0] };
}
