// Where the two teams of "Schichtwechsel" start and come back: out of sight of every opponent, away from the fight, near the own people.
// Uses all spawn points of the map, whoever they were made for, so it works on every map without extra data.
import * as THREE from 'three';

const REUSE = 3, ROOM = 1.3;

export function createTeamSpawns(match) {
  const { ctx } = match, { world } = ctx, { sees } = match.spawns, near = world?.layout?.play?.near ?? 15, usedAt = new Map(), centre = new THREE.Vector3(), probe = new THREE.Vector3();
  const first = world?.spawns?.player?.[0] ?? { pos: new THREE.Vector3(), yaw: 0 };
  const way = (a, b) => { try { return world?.nav?.findPath?.(a, b) ?? [b]; } catch { return []; } };
  const points = [...(world?.spawns?.player ?? []), ...(world?.spawns?.enemy ?? [])].filter((p) => p.pos.distanceTo(first.pos) < 3 || way(p.pos, first.pos).length > 0);
  const lanes = Object.values(world?.layout?.lanes ?? {}).map((lane) => lane.map(([x, z]) => new THREE.Vector3(x, (world.layout.groundY?.(x, z) ?? 0) + 0.05, z)));

  const dangers = (team) => { const list = team === 'own' ? [...(ctx.ai?.enemies ?? [])] : [...(ctx.ai?.friends?.enemies ?? [])]; if (team === 'foe' && ctx.player?.alive !== false) list.push(ctx.player); return list; };
  const mates = (team) => { const list = team === 'own' ? [...(ctx.ai?.friends?.enemies ?? [])] : [...(ctx.ai?.enemies ?? [])]; if (team === 'own' && ctx.player?.alive !== false) list.push(ctx.player); return list; };

  /** Yaw that looks along the way to a place, not into the next wall. */
  function facing(from, to) {
    const path = way(from, to); let next = to; for (const p of path) if (Math.hypot(p.x - from.x, p.z - from.z) > 2) { next = p; break; }
    return Math.atan2(from.x - next.x, from.z - next.z);
  }
  /** Places side by side around a point, all on the same floor and in view of it. */
  function around(point, count) {
    const out = [point.pos.clone()], nav = world?.nav;
    for (let r = 1.5; r < 7 && out.length < count; r += 1.1) for (let i = 0; i < 10 && out.length < count; i++) {
      const a = (i / 10) * Math.PI * 2 + r; probe.set(point.pos.x + Math.cos(a) * r, point.pos.y, point.pos.z + Math.sin(a) * r);
      const p = nav?.nearest ? nav.nearest(probe, 0.6) : nav?.isFree?.(probe) === false ? null : probe;
      if (p && Math.abs(p.y - point.pos.y) < 0.8 && out.every((q) => q.distanceTo(p) > ROOM) && sees(point.pos, p)) out.push(p.clone());
    }
    while (out.length < count) out.push(point.pos.clone());
    return out;
  }

  function rate(point, team, foes, own) {
    let close = 60, seen = 0;
    for (const e of foes) { const d = e.pos.distanceTo(point.pos); if (d < close) close = d; if (sees(e.pos, point.pos)) seen++; }
    let score = Math.min(close, 34) * 0.8 - seen * 60 - (close < near ? (near - close) * 5 : 0);
    if (own.length) score -= centre.distanceTo(point.pos) * 0.45;
    if (team === 'own' && ctx.player?.alive !== false && sees(ctx.player.pos, point.pos)) score -= 12; // comrades do not appear out of thin air either
    return { score: score + match.random() * 7 - (match.time - (usedAt.get(point) ?? -99) < REUSE ? 25 : 0), seen, close };
  }

  let spare = null; // more places beside the spawn points, made at the start, looked at only when every spawn point is in view
  const spares = () => (spare ??= points.flatMap((p) => around(p, 5).slice(1).map((pos) => ({ pos, yaw: p.yaw ?? 0 }))));

  return {
    points, dangers,
    /** The two ends of the map: { own: [{ pos, yaw } x count], foe: [...] }. */
    start(count) {
      let far = null, best = -Infinity; spares();
      for (const p of points) { const d = p.pos.distanceTo(first.pos) - (sees(first.pos, p.pos) ? 40 : 0); if (d > best) { best = d; far = p; } }
      far ??= first; const put = (from, to) => around(from, count).map((pos) => ({ pos, yaw: facing(pos, to.pos) })), own = put(first, far);
      return { own, foe: put(far, first) };
    },
    /** A place to come back, or null when every one is in view. waited: seconds he has been waiting, after a few he may come back closer to the fight, but never in view. Only the player always gets a place. */
    find(team, waited = 0, player = false) {
      const foes = dangers(team), own = mates(team); let best = null, r = null, safe = null, s = null;
      centre.set(0, 0, 0); for (const m of own) centre.addScaledVector(m.pos, 1 / own.length);
      const look = (p) => { const x = rate(p, team, foes, own); if (!r || x.score > r.score) { r = x; best = p; } if (!x.seen && (!s || x.score > s.score)) { s = x; safe = p; } };
      points.forEach(look); if (!safe) spares().forEach(look);
      if (safe) { best = safe; r = s; }
      if (!best || (!player && (r.seen || (r.close < near * 0.8 && waited < 3)))) return null;
      usedAt.set(best, match.time); let target = null, d = Infinity; for (const e of foes) { const x = e.pos.distanceTo(best.pos); if (x < d) { d = x; target = e; } }
      return { pos: best.pos.clone(), yaw: target ? facing(best.pos, target.pos) : best.yaw ?? 0 };
    },
    /** Is somebody of the other team, or the player, looking at this place? */
    watched: (team, pos) => dangers(team).some((e) => sees(e.pos, pos)) || (ctx.player?.alive !== false && sees(ctx.player.pos, pos)),
    /** A point of one of the lanes a bit further on, so that all three ways through the map are used. */
    onLane(pos) {
      if (!lanes.length) return null;
      for (let i = 0; i < 6; i++) { const lane = lanes[(match.random() * lanes.length) | 0], p = lane[(match.random() * lane.length) | 0], d = p.distanceTo(pos); if (d > 8 && d < 30) return p; }
      return null;
    },
  };
}
