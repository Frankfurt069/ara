// Cover for the enemies: picks a place from the cover map, finds ways to look out of it, notices when it is no longer safe.
// Interface: hooks.js, section "cover". Everything is judged with the threat position that the caller passes in, never with more.
//
// A spot carries extra fields for the animations: normal (unit vector from the wall to the soldier), top (height of the cover, up to 1.7)
// and side, set by preparePeek: 'left' | 'right' as the soldier sees it, or 'over'.
import * as THREE from 'three';
import { buildCoverMap, HIGH } from './cover-map.js';

// walk: price of a metre on foot; open: price of a metre of it in view of the threat; reach: how far it looks.
const PURPOSE = {
  fight: { walk: 0.62, open: 0.5, reach: 16 },
  retreat: { walk: 0.95, open: 1.0, reach: 18 },
  advance: { walk: 0.3, open: 0.55, reach: 20 },
};
const TOP = 12, SPACE = 1.6, RUSH = 3.2, USED = 26, BURNT = 22, PEEK_REACH = 2.3, RAYS = 70;

export function create(ai) {
  const { tuning } = ai, claims = new Map(), notes = new WeakMap(), danger = [], stats = { finds: 0, none: 0, rays: 0, ms: 0, worst: 0 };
  const a = new THREE.Vector3(), b = new THREE.Vector3(), side = new THREE.Vector3(), cells = [], options = [];
  const topPoint = new Int32Array(TOP), topScore = new Float32Array(TOP);
  let map = null, built = null, kept = 0, view = new Int8Array(0), touched = [];

  function ready() {
    const world = ai.ctx.world;
    if (built !== world) { built = world; map = buildCoverMap(world, tuning.crouchHeight - 0.25); view = new Int8Array(map?.count ?? 0); touched.length = 0; }
    return map;
  }
  if (ai.ctx.world && !ai.disabled) ready(); // while the game is loading, not in the first fight

  const note = (enemy) => { let n = notes.get(enemy); if (!n) notes.set(enemy, (n = { places: [], cell: -1, side: '', health: 0, bad: 0 })); return n; };
  /** Is a body part at height h over the cell in view of `from`? dx, dz shift it sideways. */
  const seen = (from, n, h, dx = 0, dz = 0) => { stats.rays++; return ai.sight.clear(from, b.set(map.X[n] + dx, map.Y[n] + h, map.Z[n] + dz)); };
  const cellSeen = (from, n) => { if (!view[n]) { view[n] = seen(from, n, 1.1) ? 1 : -1; touched.push(n); } return view[n] > 0; };
  const remember = (enemy, pos, weight, time) => { const { places } = note(enemy); if (places.length > 5) places.shift(); places.push({ x: pos.x, y: pos.y, z: pos.z, weight, time, at: ai.time }); };
  const addDanger = (pos, weight) => { if (danger.length > 11) danger.shift(); danger.push({ x: pos.x, y: pos.y, z: pos.z, weight, at: ai.time }); };
  ai.ctx.events?.on?.('explosion', (e) => { if (e?.pos) addDanger(e.pos, 3); });

  /** Everything that needs no ray. */
  function rate(enemy, p, eye, purpose, own, weight) {
    const { points, X, Y, Z, dist } = map, n = points.node[p], x = X[n], y = Y[n], z = Z[n], dx = eye.x - x, dz = eye.z - z, d = Math.hypot(dx, dz) || 1, { near, far } = enemy.kit;
    if (d < 4) return -Infinity;
    const facing = (points.x[p] * dx + points.z[p] * dz) / d;
    if (facing < 0.42) return -Infinity;
    const top = points.top[p], high = top >= HIGH;
    let s = (facing - 1) * 3 - dist[n] * weight.walk;
    if (top < 1.05) s -= 0.5;
    if (purpose === 'retreat') s += Math.min(8, d - own) * 0.45 + (high ? 2.2 : 0) - Math.max(0, 9 - d) * 0.8;
    else if (purpose === 'advance') s -= Math.abs(d - Math.max(near, own - 8)) * 0.6 + Math.max(0, near - d);
    else s -= Math.max(0, near - d) * 0.9 + Math.max(0, d - Math.max(far, own - 5)) * 0.35 + Math.min(12, Math.abs(d - (near + far) / 2)) * 0.09;
    // Comrades: never the same corner, not in one heap, and rather from another direction.
    let spread = Infinity;
    for (const [other, spot] of claims) {
      if (other === enemy) continue;
      const g = Math.hypot(spot.pos.x - x, spot.pos.z - z);
      if (Math.abs(spot.pos.y - y) < 1.5) { if (g < SPACE) return -Infinity; if (g < 4.5) s -= (4.5 - g) * 0.8; }
      const ox = eye.x - spot.pos.x, oz = eye.z - spot.pos.z; spread = Math.min(spread, 1 - (ox * dx + oz * dz) / ((Math.hypot(ox, oz) || 1) * d));
    }
    if (purpose !== 'retreat' && spread < Infinity) s -= (1 - Math.min(1, spread / 0.3)) * 1.8;
    // Places it has just used or been driven out of, dead comrades, explosions.
    for (const q of note(enemy).places) { const age = (ai.time - q.at) / q.time; if (age < 1 && Math.abs(q.y - y) < 1.5) { const g = Math.hypot(q.x - x, q.z - z); if (g < 2.2) s -= (1 - age) * (purpose === 'retreat' ? q.weight * 0.4 : q.weight) * (1 - g / 3.5); } }
    for (const q of danger) { const age = (ai.time - q.at) / 18; if (age < 1 && Math.abs(q.y - y) < 1.5) { const g = Math.hypot(q.x - x, q.z - z); if (g < 3.5) s -= (1 - age) * q.weight * (1 - g / 3.5); } }
    const mine = claims.get(enemy);
    if (mine && purpose !== 'retreat' && enemy.stateTime > 4 && Math.hypot(mine.pos.x - x, mine.pos.z - z) < 1.4) s -= 4;
    return s + ai.random() * 0.9;
  }

  /** Keeps the best points, one per metre. */
  function keep(p, s) {
    const { X, Y, Z, points } = map, n = points.node[p];
    let slot = -1;
    for (let i = 0; i < kept; i++) { const m = points.node[topPoint[i]]; if (Math.abs(X[m] - X[n]) + Math.abs(Z[m] - Z[n]) < 0.9 && Math.abs(Y[m] - Y[n]) < 1) { if (topScore[i] >= s) return; slot = i; break; } }
    if (slot < 0) { if (kept < TOP) slot = kept++; else if (topScore[TOP - 1] >= s) return; else slot = TOP - 1; }
    while (slot > 0 && topScore[slot - 1] < s) { topScore[slot] = topScore[slot - 1]; topPoint[slot] = topPoint[slot - 1]; slot--; }
    topScore[slot] = s; topPoint[slot] = p;
  }

  /** 0 = fully hidden, negative = parts of the body or a side step of the threat open it up, null = no cover. Sets rating.low. */
  const rating = { low: false };
  function protection(n, eye, top) {
    const head = tuning.crouchHeight - 0.25;
    if (seen(eye, n, 0.55) || seen(eye, n, head)) return null;
    const dx = eye.x - map.X[n], dz = eye.z - map.Z[n], d = Math.hypot(dx, dz) || 1, rx = -dz / d, rz = dx / d;
    // Behind something short it stays down even when a wall further away hides it for now.
    rating.low = top < 1.3 || seen(eye, n, 1.2) || seen(eye, n, 1.62);
    const h = rating.low ? head - 0.05 : 1.45;
    let s = 0;
    for (const k of [-1, 1]) {
      if (seen(eye, n, h, rx * 0.27 * k, rz * 0.27 * k)) s -= 2.4;
      if (seen(a.set(eye.x + rx * 1.6 * k, eye.y, eye.z + rz * 1.6 * k), n, h)) s -= 1.1;
    }
    return s;
  }

  /** Lists ways to fire from a cell: rise over it, or step out left or right. Each: cell, side, stand, cost. */
  function peeks(n, low, eye, enemy, one = false) {
    options.length = 0;
    const { X, Y, Z } = map, dx = eye.x - X[n], dz = eye.z - Z[n], d = Math.hypot(dx, dz) || 1, rx = -dz / d, rz = dx / d;
    let left = 0, right = 0, over = 0;
    for (const m of map.around(n, Math.ceil(PEEK_REACH / map.cell), cells)) {
      const ox = X[m] - X[n], oz = Z[m] - Z[n], way = Math.hypot(ox, oz), lateral = ox * rx + oz * rz;
      if (one && options.length) break; // find only wants to know whether there is a way at all
      if (way > Math.max(PEEK_REACH, map.cell * 1.5) || Math.abs(Y[m] - Y[n]) > 0.4) continue;
      let crowded = false;
      for (const [other, spot] of claims) if (other !== enemy && Math.hypot(spot.pos.x - X[m], spot.pos.z - Z[m]) < 1) { crowded = true; break; }
      if (crowded) continue;
      if (low && way < Math.max(0.8, map.cell * 1.1)) {
        // Crouched it must stay hidden there, or it is no way over the top.
        if (over < 3 && seen(eye, m, tuning.standEye) && !seen(eye, m, 0.75)) { over++; options.push({ cell: m, side: 'over', stand: true, cost: way * 0.6 }); }
      }
      if (Math.abs(lateral) < Math.max(0.2, way * 0.5) || (lateral < 0 ? left : right) > 1) continue;
      // The soldier stops a hand's width early, so the view must be open there as well.
      const h = low ? tuning.crouchEye : tuning.standEye, back = Math.min(0.2, way * 0.4) / way;
      if (!seen(eye, m, h) || !seen(eye, m, h, -ox * back, -oz * back)) continue;
      if (lateral < 0) left++; else right++;
      // Walking towards the threat to see it is worse than leaning out.
      options.push({ cell: m, side: lateral < 0 ? 'left' : 'right', stand: !low, cost: way + (low ? 0.5 : 0) + Math.max(0, (ox * dx + oz * dz) / d) * 0.6 });
    }
    return options;
  }

  function find(enemy, threat, purpose) {
    if (!ready()) return null;
    const t0 = performance.now(), weight = PURPOSE[purpose] ?? PURPOSE.fight, eye = side.copy(threat), start = map.at(enemy.pos), { points, order, dist, from, X, Y, Z } = map;
    stats.finds++; if (start < 0) { stats.none++; return null; }
    const own = Math.hypot(enemy.pos.x - eye.x, enemy.pos.z - eye.z);
    for (const n of touched) view[n] = 0; touched.length = kept = 0;
    // feet of the threat are about 1.5 m below its eye
    a.set(eye.x, eye.y - 1.5, eye.z); map.spread(start, weight.reach, a, 6);
    for (let i = 0; i < map.reached; i++) for (let p = points.first[order[i]]; p < points.first[order[i] + 1]; p++) { const s = rate(enemy, p, eye, purpose, own, weight); if (s > -40) keep(p, s); }
    let best = -1, bestScore = -Infinity, bestLow = false;
    // Rays only ever lower a score, so the search ends once nothing below can win. With a result in hand it also ends when it gets expensive.
    const begin = stats.rays;
    for (let i = 0; i < kept && topScore[i] > bestScore; i++) {
      if (stats.rays - begin > (best < 0 ? RAYS * 2 : RAYS)) break;
      const n = points.node[topPoint[i]], cover = protection(n, eye, points.top[topPoint[i]]);
      if (cover === null) continue;
      let s = topScore[i] + cover; const { low } = rating;
      if (s <= bestScore) continue;
      if (!peeks(n, low, eye, enemy, true).length) s -= purpose === 'retreat' ? 1.2 : 9;
      let open = 0;
      for (let m = n, last = n; m >= 0 && s - open * weight.open > bestScore; m = from[m]) if (dist[last] - dist[m] >= 1 || from[m] < 0) { if (cellSeen(eye, m)) open += dist[last] - dist[m]; last = m; }
      s -= open * weight.open;
      if (s > bestScore) { bestScore = s; best = topPoint[i]; bestLow = low; }
    }
    const ms = performance.now() - t0; stats.ms += ms; stats.worst = Math.max(stats.worst, ms);
    // Too far, too open: fighting on is better than a long run. In need it takes what there is.
    if (best < 0 || (purpose !== 'retreat' && bestScore < -13)) { stats.none++; return null; }
    const n = points.node[best], pos = new THREE.Vector3(X[n], Y[n], Z[n]);
    return { pos, low: bestLow, peek: pos.clone(), stand: false, side: '', cell: n, top: points.top[best], normal: new THREE.Vector3(-points.x[best], 0, -points.z[best]), score: bestScore };
  }

  return {
    find,

    /** False when the target sees the hidden soldier or is right on top of him. */
    safe(enemy, spot, threat) {
      if (!ready() || spot.cell === undefined) return true;
      const close = Math.hypot(threat.x - spot.pos.x, threat.z - spot.pos.z) < RUSH && Math.abs(threat.y - 1.5 - spot.pos.y) < 1.5;
      const ok = !close && !(seen(threat, spot.cell, 0.6) || seen(threat, spot.cell, spot.low ? tuning.crouchHeight - 0.3 : 1.45)), n = note(enemy);
      if (ok) n.bad = 0; else if (++n.bad === 2) remember(enemy, spot.pos, 14, BURNT);
      return ok;
    },

    /** Another way out each time, and not the one where it has just been hit. */
    preparePeek(enemy, spot, threat) {
      if (!ready() || spot.cell === undefined) return false;
      const n = note(enemy), hurt = n.cell >= 0 && (enemy.health < n.health || enemy.mind.suppression > 0.45), list = peeks(spot.cell, spot.low, threat, enemy);
      let best = null, bestCost = Infinity;
      for (const o of list) {
        let cost = o.cost + ai.random() * 0.7;
        if (o.cell === n.cell) cost += hurt ? 2.5 : 0.7;
        if (o.side === n.side) cost += hurt ? 1.4 : 0.35;
        if (cost < bestCost) { bestCost = cost; best = o; }
      }
      if (!best) return false;
      n.cell = best.cell; n.side = best.side; n.health = enemy.health;
      spot.peek.set(map.X[best.cell], map.Y[best.cell], map.Z[best.cell]); spot.stand = best.stand; spot.side = best.side;
      return true;
    },

    claim(enemy, spot) { claims.set(enemy, spot); const n = note(enemy); n.cell = -1; n.side = ''; n.bad = 0; n.since = ai.time; },

    release(enemy) {
      const spot = claims.get(enemy); claims.delete(enemy);
      if (!enemy.alive) { if (enemy.health <= 0) addDanger(enemy.pos, 5); return; }
      if (!spot) return;
      if (enemy.move.status === 'blocked') remember(enemy, spot.pos, 14, BURNT);
      else if (ai.time - (note(enemy).since ?? 0) > 3) remember(enemy, spot.pos, 5, USED);
    },

    // Beyond the interface, reachable as ai.hooks.cover.special.
    stats, claims, get map() { return ready(); },
    /** Coloured marks on every cover point: teal = standing height, orange = crouch. Remove the returned group to hide them. */
    show(scene = ai.ctx.scene) {
      if (!ready()) return null;
      const { points, X, Y, Z } = map, group = new THREE.Group(), pose = new THREE.Matrix4(), tint = new THREE.Color(), turn = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1);
      const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.34, 1, 0.05).translate(0, 0.5, 0), new THREE.MeshBasicMaterial(), points.count);
      for (let i = 0; i < points.count; i++) {
        const n = points.node[i]; turn.setFromAxisAngle(a.set(0, 1, 0), Math.atan2(points.x[i], points.z[i]));
        mesh.setMatrixAt(i, pose.compose(b.set(X[n] + points.x[i] * 0.15, Y[n], Z[n] + points.z[i] * 0.15), turn, one.set(1, points.top[i], 1)));
        mesh.setColorAt(i, tint.set(points.top[i] >= HIGH ? 0x1fb5a8 : 0xff8a1f));
      }
      mesh.frustumCulled = false; group.name = 'cover points'; group.add(mesh); scene.add(group); return group;
    },
  };
}
