// Runs away from something that is about to explode. arg: { pos, radius }
import * as THREE from 'three';
import { flatDistance } from '../geometry.js';
import { halted } from './common.js';

const place = new THREE.Vector3(), best = new THREE.Vector3();

export const evade = {
  enter(ai, enemy, danger) {
    enemy.memo.danger = danger; enemy.crouched = false; enemy.lookFree();
    let far = -1;
    for (let i = 0; i < 6; i++) if (ai.nav.near(enemy.pos, 3, 8, place, 3)) { const d = flatDistance(place, danger.pos) - flatDistance(place, enemy.pos) * 0.3; if (d > far) { far = d; best.copy(place); } }
    if (far > 0) ai.locomotion.goTo(enemy, best, ai.tuning.run * 1.1);
    ai.ctx.events?.emit('enemy:evade', { enemy, pos: enemy.pos });
  },
  update(ai, enemy) { if (enemy.stateTime > 2.2 || (halted(enemy) && enemy.stateTime > 1.2)) { if (enemy.mind.alert === 'combat') ai.brain.decide(enemy); else ai.go(enemy, 'search'); } },
};
