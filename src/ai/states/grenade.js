// Throws one grenade at the last known position. The wind-up is visible and audible, so the player has time to move.
import * as THREE from 'three';

const hand = new THREE.Vector3(), velocity = new THREE.Vector3();
const handOf = (enemy) => hand.set(enemy.pos.x + Math.cos(enemy.yaw) * 0.25, enemy.pos.y + 1.85, enemy.pos.z - Math.sin(enemy.yaw) * 0.25);

export const grenade = {
  enter(ai, enemy) {
    const { mind, memo } = enemy;
    ai.locomotion.stop(enemy); enemy.crouched = false; enemy.lookAt(mind.lastKnown, true);
    // Scattered a little: it should drive the player out, not land in the pocket.
    const a = ai.random() * Math.PI * 2, r = 0.8 + ai.random() * 1.6;
    memo.to = mind.lastKnown.clone(); memo.to.x += Math.cos(a) * r; memo.to.z += Math.sin(a) * r;
    memo.ok = ai.grenades.solve(handOf(enemy), memo.to, velocity);
    if (memo.ok) { enemy.body.play('throw'); ai.ctx.events?.emit('enemy:throw', { enemy, pos: enemy.pos }); }
  },
  update(ai, enemy) {
    const { memo } = enemy, t = ai.tuning.grenade;
    if (!memo.ok) { ai.brain.decide(enemy, 'grenade'); return; }
    if (!memo.thrown && enemy.stateTime > t.windUp && enemy.facingError < 0.35) {
      memo.thrown = true; handOf(enemy);
      if (ai.grenades.solve(hand, memo.to, velocity)) { ai.grenades.throw(enemy, hand, velocity); enemy.grenades--; ai.hooks.squad.threw(enemy); }
    }
    if (enemy.stateTime > t.total + (memo.thrown ? 0 : 1)) ai.brain.decide(enemy, 'grenade');
  },
};
