// Chooses where soldiers and the player appear: not in sight, not too close, not twice at the same place, and only where the nav grid leads out.
import * as THREE from 'three';

const REUSE = 4; // seconds before a point is used again
const FALLBACK = { pos: new THREE.Vector3(0, 0.05, 14), yaw: 0 };

export function createSpawns(ctx, random) {
  const from = new THREE.Vector3(), dir = new THREE.Vector3(), reachable = new Map(), usedAt = new Map();
  const list = (kind) => ctx.world?.spawns?.[kind] ?? [];

  /** Distances of a new opponent to the player, in metres; every map has its own in layout.play. */
  const play = () => ({ near: 15, ideal: 32, ...ctx.world?.layout?.play });

  function sees(a, b) {
    if (typeof ctx.world?.raycast !== 'function') return false;
    from.set(a.x, a.y + 1.5, a.z); dir.set(b.x, b.y + 1.5, b.z).sub(from);
    const d = dir.length();
    if (d < 0.5) return true;
    return !ctx.world.raycast(from, dir.multiplyScalar(1 / d), d);
  }
  /** Checked once per point, when it is about to be used. */
  function connected(point) {
    if (reachable.has(point)) return reachable.get(point);
    const goal = list('player')[0], nav = ctx.world?.nav;
    let ok = true;
    if (goal && nav?.findPath && goal.pos.distanceTo(point.pos) > 4) { try { ok = (nav.findPath(point.pos, goal.pos)?.length ?? 0) > 0; } catch { ok = true; } }
    if (!ok) console.warn('[mode] enemy spawn without a way out is skipped:', point.pos.toArray().map((n) => +n.toFixed(1)));
    reachable.set(point, ok); return ok;
  }

  return {
    sees,
    /** Place for an opponent, or null when nothing fits at the moment. now: clock of the match. */
    enemy(now, { near = play().near, ideal = play().ideal, points = list('enemy') } = {}) {
      const target = ctx.player?.pos ?? FALLBACK.pos;
      let best = null, bestScore = -Infinity;
      for (const point of points) {
        if (now - (usedAt.get(point) ?? -REUSE) < REUSE) continue;
        const d = point.pos.distanceTo(target);
        if (d < near) continue;
        const score = -Math.abs(d - ideal) + random() * 16 - (sees(point.pos, target) ? 60 : 0);
        if (score > bestScore && connected(point)) { best = point; bestScore = score; }
      }
      if (best) usedAt.set(best, now);
      return best;
    },
    /** Place for the player: the first one at the start, later the one farthest from danger. */
    player(first = false, enemies = ctx.ai?.enemies ?? []) {
      const points = list('player');
      if (!points.length) return FALLBACK;
      if (first || !enemies.length) return points[0];
      let best = points[0], bestScore = -Infinity;
      for (const point of points) {
        let danger = 60;
        for (const e of enemies) if (e.pos) danger = Math.min(danger, e.pos.distanceTo(point.pos) - (sees(e.pos, point.pos) ? 30 : 0));
        const score = danger + random() * 4;
        if (score > bestScore) { best = point; bestScore = score; }
      }
      return best;
    },
  };
}
