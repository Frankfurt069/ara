// Lost the target: checks a few places around the last known position, then goes back to patrol.
import * as THREE from 'three';
import { halted, lookAround, reload } from './common.js';

const place = new THREE.Vector3();

export const search = {
  enter(ai, enemy) {
    enemy.crouched = false; enemy.lookFree(); ai.locomotion.stop(enemy); enemy.memo.left = ai.sides ? 1 : 3 + (enemy.id % 2); enemy.memo.wait = 0.3; enemy.memo.yaw = enemy.yaw;
    const { mind } = enemy;
    mind.alert = 'suspicious'; mind.awareness = Math.min(mind.awareness, 0.6); mind.reachedLastKnown = false;
    if (enemy.gun.ammo < enemy.kit.magazine * 0.6) reload(ai, enemy);
  },
  update(ai, enemy, dt) {
    const { memo, mind } = enemy;
    if (memo.walking) { if (!halted(enemy)) return; memo.walking = false; memo.wait = 1 + ai.random() * 1.5; memo.yaw = enemy.yaw; return; }
    lookAround(ai, enemy, memo.yaw, 1.3);
    if ((memo.wait -= dt) > 0) return;
    if (memo.left-- <= 0) { mind.alert = 'calm'; mind.known = false; enemy.home.copy(enemy.pos); ai.go(enemy, 'patrol'); return; }
    if (memo.first) { if (!ai.nav.near(mind.lastKnown, 3, 13, place)) ai.nav.random(place); } else { memo.first = true; place.copy(mind.lastKnown); }
    enemy.lookFree(); ai.locomotion.goTo(enemy, place, ai.tuning.jog); memo.walking = true;
  },
};
