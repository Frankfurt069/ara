// Keeps the last known position under fire so that others can move.
import * as THREE from 'three';
import { aimPoint, shootAt } from './common.js';

const spread = new THREE.Vector3(), probe = new THREE.Vector3();

export const suppress = {
  enter(ai, enemy) {
    ai.locomotion.stop(enemy); enemy.memo.until = 2 + ai.random() * 1.6;
    // Pointless when a wall right in front of the muzzle takes every round.
    const aim = aimPoint(ai, enemy), d = enemy.eye.distanceTo(aim);
    enemy.memo.blocked = ai.sight.distance(enemy.eye, probe.subVectors(aim, enemy.eye).normalize(), d) < d * 0.55;
  },
  update(ai, enemy, dt) {
    const { memo } = enemy;
    if (memo.blocked) { ai.brain.decide(enemy, 'suppress'); return; }
    const aim = aimPoint(ai, enemy);
    enemy.lookAt(aim, true);
    if (!enemy.mind.sees) aim.add(spread.set(Math.sin(ai.time * 2.1 + enemy.id) * 0.7, Math.sin(ai.time * 3.3) * 0.25, Math.cos(ai.time * 1.7) * 0.7));
    shootAt(ai, enemy, aim, dt);
    if (enemy.stateTime > memo.until || enemy.gun.reloading || enemy.mind.suppression > 0.7) ai.brain.decide(enemy, 'suppress');
  },
};
