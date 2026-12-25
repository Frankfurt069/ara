// Keeps a few enemies on the map as long as nobody else does. The first spawn() or round:start from a game mode turns it off for good.
export function createSkirmish(ai) {
  const { ctx } = ai;
  let active = !ai.disabled && !!ctx.world && ctx.params?.get?.('skirmish') !== '0', wait = 2.5, own = false;
  const spawn = ai.spawn;
  ai.spawn = (point, options) => { if (!own) active = false; return spawn(point, options); };
  ctx.events?.on('round:start', () => { active = false; });
  return {
    get active() { return active; }, count: Number(ctx.params?.get?.('skirmish')) || 5,
    stop() { active = false; },
    update(dt) {
      if (!active || ctx.mode?.spawnsEnemies || ai.enemies.length >= this.count || (wait -= dt) > 0) return;
      const points = ctx.world?.spawns?.enemy;
      if (!points?.length) return;
      // Out of sight and not too close; of three tries the farthest.
      let best = null, far = 18;
      for (let i = 0; i < 3; i++) { const p = points[(ai.random() * points.length) | 0], d = p.pos.distanceTo(ai.target.pos); if (d > far && !ai.sight.clearFrom(p.pos, 1.5, ai.target.eye)) { best = p; far = d; } }
      wait = 0.6;
      if (best) { own = true; try { ai.spawn(best); } finally { own = false; } wait = ai.stats.spawned < this.count ? 0.4 : 4; }
    },
  };
}
