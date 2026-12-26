// Heard or glimpsed something: turns to it, then goes there with the weapon ready.
import { flatDistance, yawTo } from '../geometry.js';
import { halted, lookAround } from './common.js';

export const investigate = {
  enter(ai, enemy) { ai.locomotion.stop(enemy); enemy.lookYaw(yawTo(enemy.pos, enemy.mind.noisePos)); enemy.memo.heardAt = enemy.mind.noiseAt; enemy.body.play('notice'); },
  update(ai, enemy) {
    const { memo, mind } = enemy;
    if (enemy.stateTime < 0.9) return;
    if (!memo.going || (mind.noiseAt > memo.heardAt + 1 && flatDistance(enemy.move.dest, mind.noisePos) > 3)) { memo.going = true; memo.heardAt = mind.noiseAt; memo.arrived = 0; enemy.lookFree(); ai.locomotion.goTo(enemy, mind.noisePos, ai.tuning.jog * 0.8); return; }
    if (!halted(enemy)) return;
    if (!memo.arrived) { memo.arrived = ai.time; memo.yaw = enemy.yaw; }
    lookAround(ai, enemy, memo.yaw, 1.5);
    if (ai.time - memo.arrived > (ai.sides ? 1.2 : 3.5)) { mind.lastKnown.copy(enemy.pos); ai.go(enemy, 'search'); }
  },
};
