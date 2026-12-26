// Cover points of the level, found once from navigation cells and rays, plus walking distances between cells.
// Works on any ctx.world: nothing is placed by hand, so props can move without touching this file.
import * as THREE from 'three';

const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [-1, -1], [1, -1]].map(([x, z]) => { const l = Math.hypot(x, z); return [x, z, x / l, z / l, l]; });
const HEIGHTS = [1.05, 1.2, 1.35, 1.5, 1.7], STEP = 0.46, KEY = 65536;
const built = new WeakMap();
export const HIGH = 1.5; // from here on a soldier can stand behind it

/** lowest: cover shorter than this hides nobody. Null when the world has no navigation or no raycast. */
export function buildCoverMap(world, lowest = 0.95) {
  if (typeof world !== 'object' || !world) return null;
  const known = built.get(world)?.[lowest]; if (known) return known; // both teams of a team fight use one map; every search is finished before the next begins
  const map = build(world, lowest); if (map) built.set(world, { ...built.get(world), [lowest]: map });
  return map;
}

function build(world, lowest) {
  const nav = world?.nav, seed = nav && world.raycast && (nav.nearest?.(world.spawns?.player?.[0]?.pos ?? { x: 0, y: 0, z: 0 }) ?? nav.randomPoint?.());
  if (!seed || !(nav.nearest || nav.isFree)) return null;
  const t0 = performance.now(), size = nav.cell ?? 1, X = [], Y = [], Z = [], next = [], links = [], first = new Map(), probe = new THREE.Vector3(), dir = new THREE.Vector3();
  const key = (x, z) => (Math.round((x - seed.x) / size) + KEY / 2) * KEY + Math.round((z - seed.z) / size) + KEY / 2;
  const find = (x, y, z, reach) => { let best = -1, d = reach; for (let n = first.get(key(x, z)) ?? -1; n >= 0; n = next[n]) { const e = Math.abs(Y[n] - y); if (e <= d) { d = e; best = n; } } return best; };
  const add = (x, y, z) => { const n = X.length, k = key(x, z); X.push(x); Y.push(y); Z.push(z); next.push(first.get(k) ?? -1); first.set(k, n); links.push(-1, -1, -1, -1, -1, -1, -1, -1); return n; };
  // Floor height of the cell at x, z when a step from height y leads there, else NaN.
  function floorAt(x, y, z) {
    probe.set(x, y, z);
    if (!nav.nearest) return nav.isFree(probe) ? y : NaN;
    if (nav.isFree && !nav.isFree(probe)) return NaN;
    const p = nav.nearest(probe, 0.01);
    return p && Math.abs(p.x - x) < size * 0.4 && Math.abs(p.z - z) < size * 0.4 && Math.abs(p.y - y) < STEP ? p.y : NaN;
  }
  add(seed.x, seed.y, seed.z);
  for (let n = 0; n < X.length && n < 200000; n++) for (let k = 0; k < 4; k++) {
    const x = X[n] + DIRS[k][0] * size, z = Z[n] + DIRS[k][1] * size;
    let m = find(x, Y[n], z, STEP);
    if (m < 0) { const y = floorAt(x, Y[n], z); if (y === y) m = add(x, y, z); }
    links[n * 8 + k] = m;
  }
  const count = X.length, link = Int32Array.from(links), floodMs = performance.now() - t0;
  for (let n = 0; n < count; n++) for (let k = 0; k < 4; k++) {
    const a = link[n * 8 + k], b = link[n * 8 + ((k + 1) % 4)];
    if (a >= 0 && b >= 0) { const c = link[a * 8 + ((k + 1) % 4)]; if (c >= 0 && c === link[b * 8 + k]) link[n * 8 + 4 + k] = c; }
  }

  // Cover points: up to two walls per border cell. node, wall direction (x, z), height of the cover.
  const reach = size + 0.75, pNode = [], pX = [], pZ = [], pTop = [], firstPoint = new Int32Array(count + 1), hits = [];
  const ray = (n, h, x, z, max) => world.raycast(probe.set(X[n], Y[n] + h, Z[n]), dir.set(x, 0, z), max);
  let rays = 0;
  for (let n = 0; n < count; n++) {
    firstPoint[n] = pNode.length; hits.length = 0;
    for (let k = 0; k < 8; k++) {
      if (link[n * 8 + k] >= 0) continue;
      const [, , dx, dz] = DIRS[k], hit = ray(n, 0.6, dx, dz, reach * (k < 4 ? 1 : 1.2)); rays++;
      if (!hit) continue;
      const l = Math.hypot(hit.normal.x, hit.normal.z);
      if (l < 0.5) continue; // a slope, not a wall
      hits.push({ x: -hit.normal.x / l, z: -hit.normal.z / l, d: hit.distance });
    }
    hits.sort((a, b) => a.d - b.d);
    let one = null;
    for (const h of hits) {
      if (one && h.x * one.x + h.z * one.z > 0.6) continue;
      if (one === false) break;
      let top = 0;
      for (const y of [lowest, ...HEIGHTS]) { rays++; if (!ray(n, y, h.x, h.z, reach)) break; top = y; }
      if (!top) continue;
      pNode.push(n); pX.push(h.x); pZ.push(h.z); pTop.push(top);
      if (one) break;
      one = h;
    }
  }
  firstPoint[count] = pNode.length;

  // Bounded search for walking distances. Buckets of 0.25 m; the arrays are reused, results are valid until the next call.
  const dist = new Float32Array(count), from = new Int32Array(count), seen = new Uint32Array(count), done = new Uint32Array(count), buckets = [], order = new Int32Array(count);
  let stamp = 0;
  const map = {
    X, Y, Z, link, cell: size, count, from, dist, order, reached: 0, points: { count: pNode.length, node: Int32Array.from(pNode), x: Float32Array.from(pX), z: Float32Array.from(pZ), top: Float32Array.from(pTop), first: firstPoint },
    info: { cells: count, points: pNode.length, rays, floodMs: Math.round(floodMs), ms: 0 },
    /** Cell below a feet position, or the closest one within two cells, or -1. */
    at(p) {
      const own = find(p.x, p.y, p.z, 1.2);
      if (own >= 0) return own;
      let best = -1, bd = Infinity;
      for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const n = find(p.x + i * size, p.y, p.z + j * size, 1.2); if (n >= 0) { const d = (X[n] - p.x) ** 2 + (Z[n] - p.z) ** 2; if (d < bd) { bd = d; best = n; } } }
      return best;
    },
    /** Fills dist/from for every cell within `max` metres of walking; order[0..reached) lists them. Cells close to `avoid` cost extra. */
    spread(start, max, avoid = null, radius = 0) {
      stamp++; map.reached = 0; dist[start] = 0; from[start] = -1; seen[start] = stamp;
      const last = Math.ceil(max * 4); for (let i = 0; i <= last; i++) (buckets[i] ??= []).length = 0;
      buckets[0].push(start);
      for (let b = 0; b <= last; b++) for (let i = 0; i < buckets[b].length; i++) {
        const n = buckets[b][i]; if (done[n] === stamp) continue; done[n] = stamp; order[map.reached++] = n;
        for (let k = 0; k < 8; k++) {
          const m = link[n * 8 + k]; if (m < 0 || done[m] === stamp) continue;
          let c = dist[n] + DIRS[k][4] * size + Math.abs(Y[m] - Y[n]) * 0.4;
          if (avoid && Math.abs(Y[m] - avoid.y) < 2) { const d = Math.hypot(X[m] - avoid.x, Z[m] - avoid.z); if (d < radius) c += (1 - d / radius) * 3 * size; }
          if (c > max || (seen[m] === stamp && c >= dist[m])) continue;
          seen[m] = stamp; dist[m] = c; from[m] = n; buckets[Math.floor(c * 4)].push(m);
        }
      }
    },
    /** Cells within `steps` links of a cell, nearest first, the cell itself included. */
    around(start, steps, out) {
      out.length = 0; out.push(start);
      for (let i = 0, end = 1; steps-- > 0; end = out.length) for (; i < end; i++) for (let k = 0; k < 8; k++) { const m = link[out[i] * 8 + k]; if (m >= 0 && !out.includes(m)) out.push(m); }
      return out;
    },
  };
  map.info.ms = Math.round(performance.now() - t0);
  return map;
}
