// The soldiers this match has sent: spawning through ctx.ai, counting who is left, and telling them where to look for the player.
// Every access to the AI system is optional, a missing function only makes the soldiers less keen.
import * as THREE from 'three';

export function createSquad(match, report) {
  const { ctx } = match, alive = [], hint = new THREE.Vector3();
  const alert = (enemy, pos, amount) => ctx.ai?.hooks?.perception?.alert?.(enemy, pos, amount);
  return {
    alive,
    get count() { return alive.length; },
    /** options: those of ai.spawn plus toughness (factor on health). Returns the enemy or null. */
    spawn({ toughness = 1, point, ...options } = {}) {
      const place = point ?? match.spawns.enemy(match.time);
      const enemy = place ? report.guard('ai.spawn', () => ctx.ai?.spawn?.(place, options) ?? null, null) : null;
      if (!enemy) return null;
      if (toughness !== 1 && enemy.maxHealth) enemy.health = enemy.maxHealth = Math.round(enemy.maxHealth * toughness);
      alive.push(enemy); return enemy;
    },
    /** Drops the fallen, no matter who or what brought them down. */
    sweep() { for (let i = alive.length - 1; i >= 0; i--) if (alive[i].alive === false) { alive[i] = alive[alive.length - 1]; alive.pop(); } },
    /** Soldiers who know nothing get a rough idea of where the player is; exact = they get the position and attack. */
    urge(exact = false) {
      const target = ctx.player;
      if (!target?.pos || target.alive === false) return;
      for (const enemy of alive) {
        if (exact ? enemy.mind?.sees : enemy.mind?.alert !== 'calm') continue;
        hint.copy(target.pos);
        if (!exact) { hint.x += (match.random() - 0.5) * 12; hint.z += (match.random() - 0.5) * 12; }
        alert(enemy, hint, exact ? 1 : 0.5);
      }
    },
    /** Someone who has got stuck far away starts again from a fresh place. */
    relocate(enemy) {
      const place = match.spawns.enemy(match.time, { ideal: Math.min(20, match.ctx.world?.layout?.play?.ideal ?? 20) });
      if (!place || !enemy?.pos?.copy) return false;
      ctx.ai?.nav?.cancel?.(enemy); enemy.pos.copy(place.pos); enemy.home?.copy?.(place.pos); enemy.vel?.set?.(0, 0, 0); ctx.ai?.go?.(enemy, 'patrol'); return true;
    },
  };
}
