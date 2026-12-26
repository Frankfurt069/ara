// Team fights: runs to the place the mode names (sides.goal) and keeps moving until somebody turns up. Takes the place of "patrol" there.
import * as THREE from 'three';
import { flatDistance } from '../geometry.js';
import { halted, lookAround, reload } from './common.js';

const place = new THREE.Vector3();

export const advance = {
  enter(ai, enemy) { enemy.crouched = false; enemy.lookFree(); ai.locomotion.stop(enemy); enemy.memo.wait = 0.1 + ai.random() * 0.4; enemy.memo.yaw = enemy.yaw; },
  update(ai, enemy, dt) {
    const { memo } = enemy, { sides } = ai;
    if (!sides) { ai.go(enemy, 'patrol'); return; }
    if (enemy.gun.ammo < enemy.kit.magazine * 0.55) reload(ai, enemy);
    if (sides.peace) { if (memo.walking) { ai.locomotion.stop(enemy); memo.walking = false; memo.yaw = enemy.yaw; } lookAround(ai, enemy, memo.yaw, 0.4); return; }
    if (memo.walking) {
      // Runs in the open country behind the lines, walks fast with the weapon up where somebody may be.
      enemy.move.speed = ai.time - enemy.mind.noiseAt > 4 && flatDistance(enemy.pos, enemy.move.dest) > 9 ? ai.tuning.run * 0.92 : ai.tuning.jog * 1.15;
      if (!halted(enemy) && enemy.stateTime < memo.until) return;
      memo.walking = false; memo.wait = 0.4 + ai.random() * 1.3; memo.yaw = enemy.yaw; ai.locomotion.stop(enemy);
    }
    lookAround(ai, enemy, memo.yaw, 1.1);
    if ((memo.wait -= dt) > 0) return;
    if (!sides.goal?.(enemy, place) && !ai.nav.near(enemy.pos, 6, 20, place)) ai.nav.random(place);
    enemy.lookFree(); ai.locomotion.goTo(enemy, place, ai.tuning.jog); memo.walking = true; memo.until = enemy.stateTime + 14;
  },
};
