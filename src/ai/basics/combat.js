// Basic shooting: reaction time, bursts, aim error that settles, reload. Replaced by ../combat.js.
import * as THREE from 'three';

const between = (ai, [a, b]) => a + ai.random() * (b - a);

export function create(ai) {
  const up = new THREE.Vector3(0, 1, 0), right = new THREE.Vector3(), lift = new THREE.Vector3();
  return {
    init(enemy) { Object.assign(enemy.gun, { ammo: enemy.kit.magazine, reloading: false, reloadLeft: 0, readyAt: 0, sawTarget: false, cooldown: 0, burstLeft: 0, heat: 0, settle: 1 }); },
    update(enemy, dt) {
      const { gun, mind } = enemy;
      gun.cooldown = Math.max(-0.02, gun.cooldown - dt); gun.heat = Math.max(0, gun.heat - dt * 1.8);
      gun.settle = mind.sees ? Math.max(0, gun.settle - dt / 1.3) : Math.min(1, gun.settle + dt / 1.5);
      if (gun.reloading && (gun.reloadLeft -= dt) <= 0) { gun.reloading = false; gun.ammo = enemy.kit.magazine; gun.burstLeft = 0; }
      // A new sighting starts the reaction time.
      if (mind.sees && !gun.sawTarget) { gun.sawTarget = true; gun.readyAt = Math.max(gun.readyAt, ai.time + between(ai, ai.difficulty.reaction)); gun.burstLeft = 0; }
      if (!mind.sees && ai.time - mind.lastSeenAt > 1.2) gun.sawTarget = false;
    },
    trigger(enemy) {
      const { gun, kit } = enemy;
      if (gun.reloading || ai.time < gun.readyAt || gun.cooldown > 0) return 0;
      if (gun.burstLeft <= 0) gun.burstLeft = Math.round(between(ai, kit.burst));
      gun.cooldown += 60 / kit.rpm; gun.heat = Math.min(1, gun.heat + 0.12);
      if (--gun.burstLeft <= 0) gun.readyAt = ai.time + between(ai, kit.pause);
      return 1;
    },
    aim(enemy, point, out) {
      const { gun, kit, mind } = enemy, moving = Math.min(1, Math.hypot(enemy.vel.x, enemy.vel.z) / 4), targetMoving = Math.min(1, Math.hypot(ai.target.vel.x, ai.target.vel.z) / 7);
      const error = ai.difficulty.error * kit.spread * (0.6 + gun.settle * 1.6 + gun.heat * 0.7 + moving * 0.8 + targetMoving * 0.7 + mind.suppression * 1.2) * (enemy.crouched ? 0.8 : 1);
      out.subVectors(point, enemy.eye).normalize();
      right.crossVectors(out, up).normalize(); lift.crossVectors(right, out);
      const a = ai.random() * Math.PI * 2, r = error * Math.sqrt(ai.random());
      return out.addScaledVector(right, Math.cos(a) * r).addScaledVector(lift, Math.sin(a) * r * 0.7).normalize();
    },
    damage(enemy, distance, part) {
      const [near, far, low] = enemy.kit.falloff, k = Math.min(1, Math.max(0, (distance - near) / (far - near)));
      return enemy.kit.damage * (1 + (low - 1) * k) * ai.difficulty.damage * (part === 'head' ? 1.4 : 1);
    },
    reload(enemy) { enemy.gun.reloading = true; enemy.gun.reloadLeft = enemy.kit.reload; },
  };
}
