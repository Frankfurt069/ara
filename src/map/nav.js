import * as THREE from 'three';
// Walkable cells in several storeys, sampled from the real collision, so stairs, the bridge and the upper office work.
const CELL = 0.5, STEP = 0.46, BODY = { radius: 0.32, height: 1.5 };
const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [-1, -1], [1, -1]];

/** top: where the search for floors starts; bottom: the lowest floor, below zero for a map with a pit. */
export function createNav(collision, bounds, origin, { top = 8, bottom = 0 } = {}) {
  const W = Math.round((bounds.x1 - bounds.x0) / CELL), H = Math.round((bounds.z1 - bounds.z0) / CELL), first = new Int32Array(W * H + 1), probe = new THREE.Vector3(), xs = [], ys = [], zs = [];
  for (let c = 0; c < W * H; c++) {
    first[c] = xs.length; const x = bounds.x0 + (c % W + 0.5) * CELL, z = bounds.z0 + (Math.floor(c / W) + 0.5) * CELL; let y = top;
    for (let layer = 0; layer < 12 && y > bottom - 1; layer++) {
      const hit = collision.floor(probe.set(x, y, z), y - bottom + 1); if (!hit) break; const floor = hit.point.y; y = floor - 0.05;
      if (!hit.back && hit.normal.y > 0.72 && collision.fits(probe.set(x, floor + 0.3, z), BODY) && !collision.buried(probe.set(x, floor + 0.02, z))) { xs.push(x); ys.push(floor); zs.push(z); }
    }
  }
  first[W * H] = xs.length;
  const N = xs.length, X = Float32Array.from(xs), Y = Float32Array.from(ys), Z = Float32Array.from(zs), link = new Int32Array(N * 8).fill(-1), open = new Uint8Array(N);
  const cellAt = (x, z) => { const i = Math.floor((x - bounds.x0) / CELL), j = Math.floor((z - bounds.z0) / CELL); return i < 0 || j < 0 || i >= W || j >= H ? -1 : j * W + i; };
  // The node of a cell whose floor is closest to y, or -1.
  const nodeIn = (cell, y, reach) => { let best = -1, d = reach; if (cell >= 0) for (let n = first[cell]; n < first[cell + 1]; n++) { const e = Math.abs(Y[n] - y); if (e <= d) { d = e; best = n; } } return best; };
  for (let n = 0; n < N; n++) for (let k = 0; k < 4; k++) link[n * 8 + k] = nodeIn(cellAt(X[n] + DIRS[k][0] * CELL, Z[n] + DIRS[k][1] * CELL), Y[n], STEP);
  // A diagonal needs both of its straight neighbours, so paths never clip a corner.
  for (let n = 0; n < N; n++) for (let k = 0; k < 4; k++) { const a = link[n * 8 + k], b = link[n * 8 + (k + 1) % 4]; if (a >= 0 && b >= 0) { const c = link[a * 8 + (k + 1) % 4]; if (c >= 0 && c === link[b * 8 + k]) link[n * 8 + 4 + k] = c; } }

  // Only what can be reached from the first spawn counts.
  const near = (p, reach = 6, all = false) => {
    const own = nodeIn(cellAt(p.x, p.z), p.y ?? 0, 1.2); if (own >= 0 && (all || open[own])) return own; let best = -1, bd = Infinity; const R = Math.ceil(reach / CELL);
    for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const c = cellAt(p.x + i * CELL, p.z + j * CELL); if (c < 0) continue; for (let n = first[c]; n < first[c + 1]; n++) if (all || open[n]) { const d = (X[n] - p.x) ** 2 + (Z[n] - p.z) ** 2 + ((Y[n] - (p.y ?? 0)) * 3) ** 2; if (d < bd) { bd = d; best = n; } } } return best;
  };
  const list = []; { const s = near(origin, 6, true); if (s >= 0) { open[s] = 1; list.push(s); for (let i = 0; i < list.length; i++) for (let k = 0; k < 8; k++) { const m = link[list[i] * 8 + k]; if (m >= 0 && !open[m]) { open[m] = 1; list.push(m); } } } }
  // Cells beside walls cost more, which keeps bodies off corners.
  const cost = new Float32Array(N).fill(1); for (const n of list) for (let k = 0; k < 8; k++) if (link[n * 8 + k] < 0) { cost[n] = 1.7; break; }

  const g = new Float32Array(N), from = new Int32Array(N), seen = new Uint32Array(N), heapN = new Int32Array(N * 8), heapF = new Float32Array(N * 8); let stamp = 0, size = 0;
  const push = (n, f) => { let i = size++; while (i) { const p = (i - 1) >> 1; if (heapF[p] <= f) break; heapF[i] = heapF[p]; heapN[i] = heapN[p]; i = p; } heapF[i] = f; heapN[i] = n; };
  const pop = () => { const top = heapN[0], f = heapF[--size], n = heapN[size]; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= size) break; if (c + 1 < size && heapF[c + 1] < heapF[c]) c++; if (heapF[c] >= f) break; heapF[i] = heapF[c]; heapN[i] = heapN[c]; i = c; } heapF[i] = f; heapN[i] = n; return top; };
  const clear = (a, b) => { const dx = X[b] - X[a], dz = Z[b] - Z[a], steps = Math.ceil(Math.hypot(dx, dz) / (CELL * 0.4)); let y = Y[a]; for (let i = 1; i <= steps; i++) { const n = nodeIn(cellAt(X[a] + dx * i / steps, Z[a] + dz * i / steps), y, STEP); if (n < 0 || !open[n] || (cost[n] > 1 && i > 2 && i < steps - 2)) return false; y = Y[n]; } return Math.abs(y - Y[b]) < 0.1; };

  // Points from a (excluded) to b, already straightened. Empty when there is no way.
  function findPath(a, b) {
    const s = near(a), e = near(b); if (s < 0 || e < 0) return []; stamp++; size = 0; g[s] = 0; from[s] = -1; seen[s] = stamp; push(s, 0);
    while (size) {
      const n = pop(); if (n === e) break;
      for (let k = 0; k < 8; k++) { const m = link[n * 8 + k]; if (m < 0) continue; const c = g[n] + (k < 4 ? CELL : CELL * 1.4142) * cost[m] + Math.abs(Y[m] - Y[n]) * 0.4; if (seen[m] === stamp && c >= g[m] - 1e-5) continue; seen[m] = stamp; g[m] = c; from[m] = n; if (size < heapN.length) push(m, c + Math.hypot(X[m] - X[e], Z[m] - Z[e])); }
    }
    if (seen[e] !== stamp) return []; const nodes = []; for (let n = e; n >= 0; n = from[n]) nodes.push(n); nodes.reverse(); const out = [];
    for (let i = 0; i < nodes.length - 1;) { let j = Math.min(nodes.length - 1, i + 40); while (j > i + 1 && !clear(nodes[i], nodes[j])) j--; i = j; out.push(new THREE.Vector3(X[nodes[i]], Y[nodes[i]], Z[nodes[i]])); } return out;
  }
  return {
    findPath, cell: CELL, count: list.length,
    randomPoint: () => { const n = list[(Math.random() * list.length) | 0]; return new THREE.Vector3(X[n], Y[n], Z[n]); },
    // Closest walkable point, null when nothing is within reach metres.
    nearest: (p, reach = 6) => { const n = near(p, reach); return n < 0 ? null : new THREE.Vector3(X[n], Y[n], Z[n]); },
    isFree: (p) => { const n = nodeIn(cellAt(p.x, p.z), p.y ?? 0, 0.6); return n >= 0 && !!open[n]; },
  };
}
