// Basic squad: everyone in one group, fire tokens, one flanker, one suppressor. Replaced by ../squad.js.
import { flatDistance } from '../geometry.js';

export function create(ai) {
  const tokens = new Map(); // enemy -> time until which it may fire
  let nextGrenade = 6;
  const doing = (enemy, state) => ai.enemies.some((e) => e !== enemy && e.state === state);

  return {
    join(enemy) { enemy.squad.role = 'member'; },
    leave(enemy) { tokens.delete(enemy); },
    update() { for (const [enemy, until] of tokens) if (ai.time > until) tokens.delete(enemy); },
    order(enemy) {
      const fighting = ai.enemies.reduce((n, e) => n + (e.mind.alert === 'combat' ? 1 : 0), 0);
      if (enemy.kit.near < 6 && enemy.health > enemy.maxHealth * 0.5) return 'push';
      if (fighting > 1 && !doing(enemy, 'flank') && ai.random() < 0.35) return 'flank';
      if (!enemy.mind.sees && doing(enemy, 'flank') && !doing(enemy, 'suppress')) return 'suppress';
      return fighting >= 3 && ai.random() < 0.3 ? 'push' : 'hold';
    },
    mayFire(enemy) {
      if (tokens.has(enemy)) return true;
      if (tokens.size >= ai.difficulty.tokens) return false;
      tokens.set(enemy, ai.time + 1.6 + ai.random()); return true;
    },
    mayThrow() { return ai.time > nextGrenade && ai.grenades.live === 0; },
    threw() { nextGrenade = ai.time + 11 + ai.random() * 8; },
    flankPoint(enemy, threat, out) {
      const base = Math.atan2(enemy.pos.z - threat.z, enemy.pos.x - threat.x), side = ai.random() < 0.5 ? 1 : -1, r = Math.max(6, Math.min(16, flatDistance(enemy.pos, threat) * 0.7));
      for (const angle of [1.6, 1.2, 2.1, -1.6, -1.2, -2.1]) {
        const a = base + angle * side;
        out.set(threat.x + Math.cos(a) * r, enemy.pos.y, threat.z + Math.sin(a) * r);
        if (ai.nav.isFree(out)) return true;
      }
      return false;
    },
  };
}
