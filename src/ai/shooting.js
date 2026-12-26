// Carries out enemy rounds: ray against level and player, damage, events, effects. When and where to shoot is decided elsewhere.
import * as THREE from 'three';
import { rayCapsule, rayPointDistance } from './geometry.js';

const RANGE = 120;

export function createShooting(ai) {
  const { ctx, target } = ai, dir = new THREE.Vector3(), pellet = new THREE.Vector3(), end = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), eject = new THREE.Vector3();

  function round(enemy, d, muzzle) {
    const wall = ctx.world?.raycast?.(enemy.eye, d, RANGE) ?? null, wallDist = wall?.distance ?? RANGE, met = ai.sides?.hit(ai, enemy.eye, d, wallDist) ?? null;
    if (met?.soldier) { // team fight: a soldier of the other side
      const amount = ai.hooks.combat.damage(enemy, met.distance, met.part) * ai.sides.botDamage;
      end.copy(met.point); ctx.fx?.blood?.(met.point, met.normal); ctx.fx?.tracer?.(muzzle, end); ai.stats.hits++; ai.stats.shots++;
      met.soldier.damage(amount, { part: met.part, dir: d.clone(), point: met.point, weapon: enemy.weapon, source: 'bot', by: enemy });
      return;
    }
    const hit = ai.sides ? met?.distance ?? -1 : target.raycast(enemy.eye, d);
    if (hit >= 0 && hit < wallDist) {
      const part = met?.part ?? target.hitPart, amount = ai.hooks.combat.damage(enemy, hit, part);
      end.copy(enemy.eye).addScaledVector(d, hit);
      ctx.player?.damage?.(amount, enemy.pos, { enemy, weapon: enemy.weapon, part });
      ai.stats.hits++;
    } else {
      end.copy(enemy.eye).addScaledVector(d, wallDist);
      if (wall) ctx.fx?.impact?.(wall.point, wall.normal, wall.surface);
      if (target.alive && !target.who && rayPointDistance(enemy.eye, d, target.eye, wallDist) < 1.3) ctx.events?.emit('bullet:flyby', { pos: end.clone(), from: enemy.pos });
    }
    ctx.fx?.tracer?.(muzzle, end);
    ai.stats.shots++;
  }

  return {
    /** Fires one round (all pellets of a shell) at a point. */
    fireAt(enemy, point) {
      const { kit, gun } = enemy, muzzle = enemy.body.muzzle(new THREE.Vector3());
      ai.hooks.combat.aim(enemy, point, dir);
      for (let i = 0; i < (kit.pellets ?? 1); i++) {
        pellet.copy(dir);
        if (i) { const s = kit.pelletSpread; pellet.x += (ai.random() - 0.5) * 2 * s; pellet.y += (ai.random() - 0.5) * 2 * s; pellet.z += (ai.random() - 0.5) * 2 * s; pellet.normalize(); }
        round(enemy, pellet, muzzle);
      }
      ai.sides?.fired(ai, enemy, dir, ai.sight.distance(enemy.eye, dir, 90));
      gun.ammo = Math.max(0, gun.ammo - 1); gun.lastShotAt = ai.time;
      const s = Math.sin(enemy.yaw), c = Math.cos(enemy.yaw);
      ctx.fx?.muzzle?.(muzzle, dir, enemy.weapon);
      ctx.fx?.shell?.(end.copy(muzzle).addScaledVector(dir, -0.4), eject.set(c * 2.4, 1.8, -s * 2.4), enemy.weapon);
      ctx.events?.emit('enemy:fire', { pos: muzzle, dir: dir.clone(), weapon: enemy.weapon, enemy });
    },
    /** Would a round towards the point pass through a comrade? */
    comradeInLine(enemy, point) {
      dir.subVectors(point, enemy.eye);
      const d = dir.length(); dir.multiplyScalar(1 / Math.max(d, 1e-4));
      if (ai.sides?.inWay(ai, enemy, dir, d)) return true;
      for (const other of ai.enemies) {
        if (other === enemy) continue;
        const t = rayCapsule(enemy.eye, dir, a.set(other.pos.x, other.pos.y + 0.3, other.pos.z), b.set(other.pos.x, other.pos.y + other.height - 0.3, other.pos.z), 0.42);
        if (t >= 0 && t < d) return true;
      }
      return false;
    },
  };
}
