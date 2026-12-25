// Ways around the target: a search over the cells of the cover map in which every metre in view of the threat is expensive.
// It ends at a corner from which the threat can be shot at from the side. Spread over several frames, one search at a time.
import * as THREE from 'three';

const RAYS = 24, POPS = 500; // per frame
const LIMIT = { cost: 110, away: 42, short: 7, walk: 48, open: 9 }; // short, walk, open: metres of the finished route
const OPEN = 4.5, OPEN_NEAR = 3.5, CLOSE = 5, BUCKET = 2; // price of a metre in view, extra when close; buckets per unit of cost
const BODY = 1.15, WANTED = [1.4, 2.4]; // angle at the threat between the others and the flanker, radians

export function createRoutes(ai) {
  const queue = [], buckets = [], eye = new THREE.Vector3(), chest = new THREE.Vector3(), a = new THREE.Vector3(), stats = { searches: 0, found: 0, rays: 0, frames: 0, ms: 0, worst: 0 };
  let map = null, cost, from, seen, done, shown, block, view, viewStamp, first, stamp = 0, sight = 0, job = null; // stamps: one per pass, one per search

  function ready() {
    const next = ai.hooks.cover?.special?.map ?? null;
    if (next === map) return map;
    map = next; job = null;
    if (!map) return null;
    const n = map.count, ids = new Map();
    cost = new Float32Array(n); from = new Int32Array(n); seen = new Uint32Array(n); done = new Uint32Array(n); shown = new Float32Array(n); block = new Int32Array(n);
    // Sight is judged per square metre and storey, by its first cell.
    const reps = [];
    for (let i = 0; i < n; i++) {
      const key = `${Math.floor(map.X[i])},${Math.floor(map.Z[i])},${Math.round(map.Y[i] / 1.4)}`;
      let id = ids.get(key); if (id === undefined) { id = reps.length; ids.set(key, id); reps.push(i); }
      block[i] = id;
    }
    first = Int32Array.from(reps); view = new Uint8Array(reps.length); viewStamp = new Uint32Array(reps.length); stamp = 0;
    return map;
  }

  const inView = (n) => {
    const id = block[n];
    if (viewStamp[id] !== sight) { const r = first[id]; viewStamp[id] = sight; job.rays++; stats.rays++; view[id] = ai.sight.clear(eye, a.set(map.X[r], map.Y[r] + BODY, map.Z[r])) ? 1 : 0; }
    return view[id] === 1;
  };

  /** Angle at the threat between the cell and the comrades, signed: the sign is the side. */
  function bearing(n) {
    const bx = job.base.x - job.threat.x, bz = job.base.z - job.threat.z, x = map.X[n] - job.threat.x, z = map.Z[n] - job.threat.z;
    return Math.atan2(bx * z - bz * x, bx * x + bz * z);
  }

  function begin() {
    job = queue.shift(); sight++; stats.searches++; job.rays = 0; job.pass = 0;
    eye.copy(job.threat); eye.y += 1.6; chest.copy(job.threat); chest.y += 1.05;
    job.start = map.at(job.enemy.pos);
    if (job.start < 0) finish(null); else restart();
  }

  function restart() {
    const { start } = job;
    for (const b of buckets) if (b) b.length = 0;
    stamp++; job.at = 0; job.index = 0; job.goal = -1; job.score = Infinity;
    cost[start] = 0; from[start] = -1; seen[start] = stamp; shown[start] = 9; (buckets[0] ??= []).push(start);
  }

  function judge(n) {
    const { kit } = job.enemy, d = Math.hypot(map.X[n] - job.threat.x, map.Z[n] - job.threat.z), low = Math.max(4.5, kit.near * 0.7), high = Math.min(26, kit.far);
    if (d < low || d > high) return;
    const angle = bearing(n), size = Math.abs(angle);
    if (size < 1.05 || Math.hypot(map.X[n] - job.origin.x, map.Z[n] - job.origin.z) < LIMIT.short * 0.8) return;
    let s = cost[n] + Math.abs(d - Math.min(14, (low + high) / 2)) * 0.5;
    s += size < WANTED[0] ? (WANTED[0] - size) * 22 : size > WANTED[1] ? (size - WANTED[1]) * 4 : 0;
    if (Math.sign(angle) === job.usedSide) s += 6;
    for (const p of job.avoid) { const g = Math.hypot(p.x - map.X[n], p.z - map.Z[n]); if (g < 6) s += (6 - g) * 3; }
    if (s >= job.score) return;
    job.rays++; stats.rays++;
    if (ai.sight.clear(a.set(map.X[n], map.Y[n] + ai.tuning.standEye, map.Z[n]), chest)) { job.score = s; job.goal = n; }
  }

  function search() {
    let rays = job.rays + RAYS, pops = POPS;
    for (; job.at <= LIMIT.cost * BUCKET; job.at++, job.index = 0) {
      const list = buckets[job.at];
      if (job.at / BUCKET > job.score) break; // nothing better can follow
      if (!list) continue;
      while (job.index < list.length) {
        if (job.rays >= rays || pops <= 0) return false;
        const n = list[job.index++];
        if (done[n] === stamp) continue;
        done[n] = stamp; pops--;
        if (shown[n] > 0 && shown[n] <= 2.6) judge(n);
        for (let k = 0; k < 8; k++) {
          const m = map.link[n * 8 + k];
          if (m < 0 || done[m] === stamp) continue;
          const step = Math.hypot(map.X[m] - map.X[n], map.Z[m] - map.Z[n]), d = Math.hypot(map.X[m] - job.threat.x, map.Z[m] - job.threat.z), level = Math.abs(map.Y[m] - job.threat.y) < 2;
          if (d > LIMIT.away || (level && d < 3)) continue;
          const open = inView(m), rise = Math.abs(map.Y[m] - map.Y[n]);
          let c = cost[n] + step * (1 + (open ? OPEN + Math.max(0, 1 - d / 16) * OPEN_NEAR : 0) + (level && d < CLOSE ? 3 : 0)) + rise * (rise > 0.38 ? 20 : 0.5); // a high step can stop a body, although the navigation allows it
          if (c > LIMIT.cost || (seen[m] === stamp && c >= cost[m])) continue;
          seen[m] = stamp; cost[m] = c; from[m] = n; shown[m] = open ? shown[n] + step : 0;
          (buckets[Math.max(job.at, Math.floor(c * BUCKET))] ??= []).push(m);
        }
      }
    }
    return true;
  }

  /** Looks at every cell of the result. When the rough picture was wrong, the search runs again with what is known now (few new rays). */
  function confirmed() {
    if (job.goal < 0 || job.pass++ >= 2) return true;
    let wrong = 0;
    for (let n = from[job.goal], last = job.goal; n >= 0; last = n, n = from[n]) {
      if (view[block[n]] === 1) continue;
      stats.rays++;
      if (ai.sight.clear(eye, a.set(map.X[n], map.Y[n] + BODY, map.Z[n]))) { view[block[n]] = 1; if (shown[last] === 0) wrong++; }
    }
    if (wrong < 2) return true;
    restart(); return false;
  }

  /** Straight walk without cutting through a place in view that the search went around. */
  function direct(i, j, cells) {
    const p = cells[i], q = cells[j], dx = map.X[q] - map.X[p], dz = map.Z[q] - map.Z[p], dy = map.Y[q] - map.Y[p], d = Math.hypot(dx, dz), steps = Math.ceil(d / 0.22);
    if (Math.abs(dy) > 0.25) return false;
    const sx = (-dz / d) * 0.14, sz = (dx / d) * 0.14;
    for (let s = 1; s < steps; s++) { const t = s / steps; for (const e of [-1, 1]) if (!ai.nav.isFree(a.set(map.X[p] + dx * t + sx * e, map.Y[p] + dy * t, map.Z[p] + dz * t + sz * e))) return false; }
    for (let k = i; k <= j; k++) if (view[block[cells[k]]] === 1) return true;
    const checks = Math.ceil(d / 1.5);
    for (let s = 1; s < checks; s++) { const t = s / checks; stats.rays++; if (ai.sight.clear(eye, a.set(map.X[p] + dx * t, map.Y[p] + dy * t + BODY, map.Z[p] + dz * t))) return false; }
    return true;
  }

  function build() {
    if (job.goal < 0) return null;
    const cells = [], points = []; let walk = 0, open = 0;
    for (let n = job.goal; n >= 0; n = from[n]) cells.push(n);
    cells.reverse();
    // The start may lie in the open, that is not the fault of the route: the first metres in view count half.
    for (let i = 1; i < cells.length; i++) { const d = Math.hypot(map.X[cells[i]] - map.X[cells[i - 1]], map.Z[cells[i]] - map.Z[cells[i - 1]]); walk += d; if (view[block[cells[i]]] === 1) open += walk < 6 ? d * 0.5 : d; }
    if (walk < LIMIT.short || walk > LIMIT.walk || open > LIMIT.open) return null;
    for (let i = 0; i < cells.length - 1;) { let j = i + 1; while (j + 1 < cells.length && j - i < 22 && direct(i, j + 1, cells)) j++; i = j; const n = cells[i]; points.push(new THREE.Vector3(map.X[n], map.Y[n], map.Z[n])); }
    const angle = bearing(job.goal);
    return { points, goal: points[points.length - 1].clone(), start: job.origin, threat: job.threat, walk, open, angle: Math.abs(angle), side: Math.sign(angle), at: ai.time };
  }

  function finish(route) { const { done: tell } = job; job = null; if (route) stats.found++; tell(route); }

  return {
    stats,
    /** False while the level has no cover map; the caller then has to do without. */
    get available() { return !!ready(); },
    /** done(route | null) comes some frames later. threat and base are feet positions; avoid: goals of other flankers; usedSide: -1 | 0 | 1. */
    find({ enemy, threat, base, avoid = [], usedSide = 0 }, tell) { queue.push({ enemy, threat: threat.clone(), base: base.clone(), origin: enemy.pos.clone(), avoid, usedSide, done: tell }); },
    cancel(enemy) { for (let i = queue.length - 1; i >= 0; i--) if (queue[i].enemy === enemy) queue.splice(i, 1); if (job?.enemy === enemy) job = null; },
    update() {
      if (!job && !queue.length) return;
      const t0 = performance.now();
      if (!ready()) { while (queue.length) queue.shift().done(null); return; }
      if (!job) begin();
      if (job) { stats.frames++; if (search() && confirmed()) finish(build()); }
      const ms = performance.now() - t0; stats.ms += ms; stats.worst = Math.max(stats.worst, ms);
    },
    /** The rest of the route for a soldier who stands at pos, joined at its closest point. Null when no way leads there. */
    ahead(route, pos) {
      const { points } = route; let k = 0, best = Infinity;
      for (let i = 0; i < points.length; i++) { const d = Math.hypot(points[i].x - pos.x, points[i].z - pos.z) + Math.abs(points[i].y - pos.y) * 3; if (d < best) { best = d; k = i; } }
      // The next one, when nothing is lost by it.
      if (k + 1 < points.length && Math.abs(points[k + 1].y - pos.y) < 0.3 && points[k + 1].distanceTo(pos) < points[k + 1].distanceTo(points[k]) + 0.5 && free(pos, points[k + 1])) return points.slice(k + 1);
      if (Math.abs(points[k].y - pos.y) < 0.3 && free(pos, points[k])) return points.slice(k);
      let join = null; try { join = ai.ctx.world?.nav?.findPath?.(pos, points[k]); } catch { /* no way */ }
      return join?.length ? [...join, ...points.slice(k + 1)] : null;
    },
  };

  function free(p, q) {
    const d = Math.hypot(q.x - p.x, q.z - p.z), steps = Math.ceil(d / 0.22);
    for (let s = 1; s < steps; s++) { const t = s / steps; if (!ai.nav.isFree(a.set(p.x + (q.x - p.x) * t, p.y + (q.y - p.y) * t, p.z + (q.z - p.z) * t))) return false; }
    return true;
  }
}
