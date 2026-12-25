// arg: { spot, purpose }. Runs to the spot, hides, comes out to fire, hides again; leaves when flanked or after a few rounds of this.
import * as THREE from 'three';
import { flatDistance } from '../geometry.js';
import { aimPoint, halted, reload, shootAt } from './common.js';

const aside = new THREE.Vector3();

export const cover = {
  enter(ai, enemy, { spot = null, purpose = 'fight' } = {}) {
    const { memo } = enemy;
    enemy.cover = spot; memo.purpose = purpose; memo.phase = 'run'; memo.peeks = 0; memo.maxPeeks = 2 + ((ai.random() * 3) | 0);
    if (!spot) return;
    ai.hooks.cover.claim(enemy, spot); enemy.crouched = false; 
    // Short way, healthy, target in view: goes there firing. Otherwise a sprint.
    const calm = purpose === 'fight' && enemy.mind.sees && enemy.mind.suppression < 0.4 && flatDistance(enemy.pos, spot.pos) < 7;
    ai.locomotion.goTo(enemy, spot.pos, calm ? ai.tuning.jog : ai.tuning.run);
  },
  exit(ai, enemy) { ai.hooks.cover.release(enemy); enemy.cover = null; enemy.crouched = false; },
  update(ai, enemy, dt) {
    const { memo, mind, cover: spot, gun } = enemy;
    if (!spot) { ai.brain.decide(enemy, 'cover'); return; }
    const aim = aimPoint(ai, enemy);
    if (memo.phase === 'run') return run(ai, enemy, spot, aim, dt);
    enemy.lookAt(aim, true);
    // A side or back that is open to the target means: out of here.
    if (ai.time > (memo.checkAt ?? 0)) {
      memo.checkAt = ai.time + 0.4;
      if (memo.phase === 'hide' && mind.sees && !ai.hooks.cover.safe(enemy, spot, ai.target.eye)) { memo.exposed = (memo.exposed ?? 0) + 1; if (memo.exposed > 1) { ai.brain.decide(enemy); return; } } else memo.exposed = 0;
    }
    if (memo.phase === 'hide') hide(ai, enemy, spot, gun); else peek(ai, enemy, spot, aim, dt);
  },
};

function run(ai, enemy, spot, aim, dt) {
  const { memo, mind } = enemy;
  enemy.lookAt(aim, enemy.move.speed <= ai.tuning.jog);
  // Fires on the way only when slow or close, never at full sprint.
  if (mind.sees && enemy.move.speed <= ai.tuning.jog) shootAt(ai, enemy, aim, dt);
  if (enemy.move.status === 'blocked' || enemy.stateTime > 9) { ai.brain.decide(enemy, 'cover'); return; }
  if (halted(enemy) && enemy.move.status !== 'pending' && flatDistance(enemy.pos, spot.pos) < 0.8) startHiding(ai, enemy, spot, memo.purpose === 'retreat' ? 1.5 : 0.3);
}

function startHiding(ai, enemy, spot, time) {
  const { memo } = enemy;
  memo.phase = 'hide'; memo.until = ai.time + time * (0.8 + ai.random() * 0.6) + enemy.mind.suppression * 0.8;
  enemy.crouched = !!spot.low; ai.locomotion.goTo(enemy, spot.pos, ai.tuning.jog);
}

function hide(ai, enemy, spot, gun) {
  const { memo, kit } = enemy;
  if (gun.ammo < kit.magazine * 0.45) reload(ai, enemy);
  if (ai.time < memo.until || gun.reloading || enemy.mind.suppression > 0.7) return;
  if (memo.peeks >= memo.maxPeeks) { ai.brain.decide(enemy); return; }
  if (!ai.hooks.cover.preparePeek(enemy, spot, enemy.mind.sees ? ai.target.eye : aside.copy(enemy.mind.lastKnown).setY(enemy.mind.lastKnown.y + 1.5))) { memo.peeks++; if (memo.peeks > 1) ai.brain.decide(enemy, 'cover'); else memo.until = ai.time + 0.5; return; }
  memo.phase = 'peek'; memo.peeks++; memo.until = ai.time + 1.5 + ai.random() * 1.6; memo.quiet = 0;
  if (spot.stand) enemy.crouched = false;
  ai.locomotion.goTo(enemy, spot.peek, ai.tuning.jog);
}

function peek(ai, enemy, spot, aim, dt) {
  const { memo, mind, gun } = enemy;
  if (mind.sees) { memo.quiet = 0; shootAt(ai, enemy, aim, dt); } else memo.quiet += dt;
  const done = ai.time > memo.until || gun.reloading || gun.ammo <= 0 || mind.suppression > 0.75 || memo.quiet > 1.4;
  if (done) startHiding(ai, enemy, spot, 0.7);
}
