// Wrapper around ctx.world.nav: path budget, smoothing, points near a place. Without a nav mesh enemies walk straight lines.
import * as THREE from 'three';

export function createNavigation(ai) {
  const nav = () => ai.ctx.world?.nav, queue = [], probe = new THREE.Vector3();
  const isFree = (p) => { const n = nav(); return n?.isFree ? !!n.isFree(p) : true; };

  /** Can a soldier walk straight from a to b? Checks the line and both shoulders. */
  function walkable(a, b) {
    const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz);
    if (Math.abs(a.y - b.y) > 0.4) return false;
    if (d < 0.01) return true;
    const sx = (-dz / d) * 0.32, sz = (dx / d) * 0.32, steps = Math.ceil(d / 0.4);
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      for (let s = -1; s <= 1; s += 2) if (!isFree(probe.set(a.x + dx * t + sx * s, a.y + (b.y - a.y) * t, a.z + dz * t + sz * s))) return false;
    }
    return true;
  }

  /** Drops waypoints that a straight walk makes useless. */
  function smooth(start, path) {
    if (path.length < 3 || !nav()?.isFree || nav().nearest) return path; // a nav with nearest() straightens by itself
    const out = [];
    let from = start, i = 0;
    while (i < path.length) {
      let far = i;
      while (far + 1 < path.length && far - i < 14 && walkable(from, path[far + 1])) far++;
      out.push(path[far]); from = path[far]; i = far + 1;
    }
    return out;
  }

  const api = {
    isFree, walkable,
    /** Asks for a path; done(path) is called in one of the next frames, with [] when there is none. */
    request(enemy, to, done) {
      const old = queue.findIndex((q) => q.enemy === enemy);
      const job = { enemy, to: to.clone(), done };
      if (old >= 0) queue[old] = job; else queue.push(job);
    },
    cancel(enemy) { const i = queue.findIndex((q) => q.enemy === enemy); if (i >= 0) queue.splice(i, 1); },
    update(budget) {
      while (budget-- > 0 && queue.length) {
        const { enemy, to, done } = queue.shift();
        if (!enemy.alive) continue;
        let path = null;
        const n = nav();
        try { path = n?.findPath ? n.findPath(enemy.pos, to) : [to]; } catch (error) { console.error('[ai path]', error); }
        done(path?.length ? smooth(enemy.pos, path) : []);
      }
    },
    random(out) { const p = nav()?.randomPoint?.(); return p ? out.copy(p) : out.set((ai.random() - 0.5) * 20, 0, (ai.random() - 0.5) * 20); },
    /** A free point between min and max metres from centre. Returns false when none was found. */
    near(centre, min, max, out, tries = 12) {
      const n = nav();
      for (let i = 0; i < tries; i++) {
        const a = ai.random() * Math.PI * 2, r = min + (max - min) * Math.sqrt(ai.random());
        out.set(centre.x + Math.cos(a) * r, centre.y, centre.z + Math.sin(a) * r);
        if (!ai.ctx.world) return true;
        // Storeys: snap to the floor that is closest in height. The map's nav returns a fresh point or null.
        if (n?.nearest) { const p = n.nearest(out, 1.2); if (p) { out.copy(p); return true; } continue; }
        if (isFree(out)) return true;
      }
      return false;
    },
    get pending() { return queue.length; },
  };
  return api;
}
