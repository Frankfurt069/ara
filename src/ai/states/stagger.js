// Short break after a heavy hit; the player gets something back for a good shot.
export const stagger = {
  enter(ai, enemy, part) { ai.locomotion.stop(enemy); enemy.memo.time = part === 'head' ? 0.55 : 0.38; enemy.body.play('stagger', enemy.lastHit); },
  update(ai, enemy) { if (enemy.stateTime > enemy.memo.time) { if (enemy.mind.alert === 'combat') ai.brain.decide(enemy); else ai.go(enemy, 'investigate'); } },
};
