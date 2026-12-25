// Runs to a place at the side of the target, away from its view if the squad hook finds one, then attacks.
import * as THREE from 'three';
import { flatDistance } from '../geometry.js';
import { aimPoint, halted, shootAt } from './common.js';

const goal = new THREE.Vector3();

export const flank = {
  enter(ai, enemy) {
    enemy.crouched = false; enemy.lookFree();
    if (!ai.hooks.squad.flankPoint(enemy, enemy.mind.lastKnown, goal)) { enemy.memo.failed = true; return; }
    ai.locomotion.goTo(enemy, goal, ai.tuning.run);
  },
  update(ai, enemy, dt) {
    const { memo, mind } = enemy;
    if (memo.failed || enemy.move.status === 'blocked') { ai.brain.decide(enemy, 'flank'); return; }
    // Caught in the open at close range: fight at once.
    if (mind.sees && enemy.stateTime > 0.8 && flatDistance(enemy.pos, mind.lastKnown) < enemy.kit.near * 1.2) { ai.go(enemy, 'engage', 'push'); return; }
    if (mind.sees && enemy.stateTime > 2.2) { enemy.move.speed = ai.tuning.jog; const aim = aimPoint(ai, enemy); enemy.lookAt(aim, true); shootAt(ai, enemy, aim, dt); } else { enemy.move.speed = ai.tuning.run; enemy.lookFree(); }
    if (halted(enemy) || enemy.stateTime > 11) { if (mind.sees) ai.go(enemy, 'engage', 'push'); else ai.brain.decide(enemy, 'flank'); }
  },
};
