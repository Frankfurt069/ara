// Fights in the open: shoots while side-stepping, or closes in on the last known position when the target is hidden.
import { flatDistance } from '../geometry.js';
import { aimPoint, halted, reload, shootAt, sideStep } from './common.js';

export const engage = {
  enter(ai, enemy, order) { enemy.memo.push = order === 'push'; enemy.memo.stepAt = 0; enemy.crouched = false; ai.locomotion.stop(enemy); },
  update(ai, enemy, dt) {
    const { memo, mind, kit } = enemy, aim = aimPoint(ai, enemy), distance = flatDistance(enemy.pos, mind.lastKnown);
    enemy.lookAt(aim, mind.sees);
    if (mind.sees) {
      memo.lost = 0;
      if (memo.closing && distance < (memo.push ? kit.near * 1.3 : kit.far)) { memo.closing = false; ai.locomotion.stop(enemy); }
      const shooting = shootAt(ai, enemy, aim, dt);
      if (!memo.closing && ai.time > memo.stepAt && halted(enemy)) {
        memo.stepAt = ai.time + 0.7 + ai.random() * 1.5;
        if (distance > (memo.push ? kit.near * 1.3 : kit.far)) { memo.closing = true; ai.locomotion.goTo(enemy, mind.lastKnown, ai.tuning.jog); } else sideStep(ai, enemy, mind.lastKnown);
      }
      // Far away and steady: a kneeling soldier is harder to hit and shoots better.
      enemy.crouched = shooting && distance > 16 && halted(enemy) && enemy.id % 2 === 0;
      if (ai.time > enemy.decideAt) ai.brain.decide(enemy);
      return;
    }
    enemy.crouched = false; memo.lost = (memo.lost ?? 0) + dt;
    if (enemy.gun.ammo < kit.magazine * 0.35) reload(ai, enemy);
    if (memo.lost > 0.5 && !memo.closing) { memo.closing = true; ai.locomotion.goTo(enemy, mind.lastKnown, memo.push ? ai.tuning.run : ai.tuning.jog); return; }
    if (memo.closing && halted(enemy)) { mind.reachedLastKnown = true; ai.brain.decide(enemy, 'engage'); return; }
    if (memo.lost > 2.5 && ai.time > enemy.decideAt) ai.brain.decide(enemy);
  },
};
