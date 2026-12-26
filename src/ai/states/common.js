// Actions shared by several states.
import * as THREE from 'three';

const point = new THREE.Vector3(), spot = new THREE.Vector3();

/** Pulls the trigger when everybody agrees: token, facing, no comrade in the way, rounds left. Call every frame. Returns true while shooting is allowed. */
export function shootAt(ai, enemy, aim, dt) {
  const { gun } = enemy, { combat, squad } = ai.hooks;
  if (gun.reloading || ai.sides?.peace) return false;
  if (gun.ammo <= 0) { reload(ai, enemy); return false; }
  if (enemy.facingError > 0.3 || !(squad.mayFire(enemy) || ai.target.who)) return false; // tokens protect the player, not other soldiers
  let rounds = combat.trigger(enemy, dt, aim);
  if (rounds > 0 && ai.shooting.comradeInLine(enemy, aim)) return false;
  while (rounds-- > 0 && gun.ammo > 0) ai.shooting.fireAt(enemy, aim);
  return true;
}

export function reload(ai, enemy) {
  if (enemy.gun.reloading || enemy.gun.ammo >= enemy.kit.magazine) return;
  ai.hooks.combat.reload(enemy); enemy.body.play('reload');
  ai.ctx.events?.emit('enemy:reload', { enemy, pos: enemy.pos, weapon: enemy.weapon });
}

/** Where to aim: the visible target, or chest height at the place where it was last seen. */
export function aimPoint(ai, enemy) {
  const { mind } = enemy, { target } = ai;
  if (mind.sees) return ai.sight.clear(enemy.eye, target.chest) ? point.copy(target.chest) : point.copy(target.eye);
  return point.copy(mind.lastKnown).setY(mind.lastKnown.y + 1.15);
}

/** Slow look around while standing. */
export function lookAround(ai, enemy, centreYaw, range = 0.9) { enemy.lookYaw(centreYaw + Math.sin(enemy.stateTime * 0.9 + enemy.id) * range); }

/** Short side step at about the same distance to the threat. */
export function sideStep(ai, enemy, threat) {
  const dx = enemy.pos.x - threat.x, dz = enemy.pos.z - threat.z, d = Math.hypot(dx, dz) || 1, { near, far } = enemy.kit;
  for (let i = 0; i < 4; i++) {
    const side = (ai.random() < 0.5 ? -1 : 1) * (1.4 + ai.random() * 2), radial = d < near ? 1.6 : d > far ? -2.6 : (ai.random() - 0.5) * 1.6;
    spot.set(enemy.pos.x + (-dz / d) * side + (dx / d) * radial, enemy.pos.y, enemy.pos.z + (dx / d) * side + (dz / d) * radial);
    if (ai.nav.walkable(enemy.pos, spot)) { ai.locomotion.goTo(enemy, spot, ai.tuning.jog * 0.85); return true; }
  }
  return false;
}

export const halted = (enemy) => enemy.move.status === 'arrived' || enemy.move.status === 'blocked' || enemy.move.status === 'idle';
