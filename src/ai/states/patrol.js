// Calm: walks a given route or wanders around its spawn, stops, looks around.
import * as THREE from 'three';
import { halted, lookAround, reload } from './common.js';

const next = new THREE.Vector3();

export const patrol = {
  enter(ai, enemy) { enemy.crouched = false; enemy.lookFree(); ai.locomotion.stop(enemy); enemy.memo.wait = 0.4 + ai.random() * 1.6; enemy.memo.yaw = enemy.yaw; },
  update(ai, enemy, dt) {
    const { memo } = enemy;
    if (ai.sides) { ai.go(enemy, 'advance'); return; } // team fight
    if (memo.walking) {
      if (!halted(enemy)) return;
      memo.walking = false; memo.wait = 1.6 + ai.random() * 3.4; memo.yaw = enemy.yaw;
      if (enemy.gun.ammo < enemy.kit.magazine * 0.7) reload(ai, enemy);
      return;
    }
    lookAround(ai, enemy, memo.yaw);
    if ((memo.wait -= dt) > 0) return;
    if (enemy.patrol?.length) { memo.leg = enemy.leg = ((enemy.leg ?? -1) + 1) % enemy.patrol.length; next.copy(enemy.patrol[memo.leg]); }
    else if (!ai.nav.near(enemy.home, 5, 22, next)) ai.nav.random(next);
    enemy.lookFree(); ai.locomotion.goTo(enemy, next, ai.tuning.walk); memo.walking = true;
  },
};
