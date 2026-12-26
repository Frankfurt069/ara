// Decides which state a soldier should be in. States carry the decision out and ask again when they are done.
import * as THREE from 'three';
import { flatDistance } from './geometry.js';

const CALM = new Set(['patrol', 'advance', 'investigate', 'search']);

export function createBrain(ai) {
  const { hooks, target, tuning } = ai, eye = new THREE.Vector3();

  /** Runs after every perception update: turns calm soldiers into fighting ones and back. */
  function react(enemy) {
    const { mind, state } = enemy;
    if (!target.alive) { if (!CALM.has(state)) calmDown(enemy); return; }
    if (!CALM.has(state)) return;
    if (mind.alert === 'combat') {
      enemy.body.play('alert'); hooks.perception.share(enemy, mind.lastKnown);
      ai.ctx.events?.emit('enemy:alert', { enemy, pos: enemy.pos });
      decide(enemy);
    } else if (mind.alert === 'suspicious' && (state === 'patrol' || state === 'advance') && ai.time - mind.noiseAt < 3) ai.go(enemy, 'investigate');
  }

  function calmDown(enemy) {
    const { mind } = enemy;
    mind.alert = 'calm'; mind.awareness = 0; mind.known = mind.sees = false; mind.seenFor = 0; mind.lastSeenAt = -Infinity;
    ai.go(enemy, 'patrol');
  }

  /** Picks the next combat state. `skip` names a state that has just failed. */
  function decide(enemy, skip = '') {
    if (!ai.sides) return choose(enemy, skip);
    const before = target.who; ai.sides.focus(ai, enemy); choose(enemy, skip); target.refresh(before); // the squad may ask between two turns
  }
  function choose(enemy, skip) {
    const { mind, gun, kit } = enemy;
    enemy.decideAt = ai.time + 1.4 + ai.random() * 1.2;
    if (!target.alive) return calmDown(enemy);
    const unseen = ai.time - mind.lastSeenAt, distance = flatDistance(enemy.pos, mind.lastKnown);
    if (!mind.sees && (unseen > (ai.sides ? 3.5 : tuning.forgetAfter) || mind.reachedLastKnown) && ai.time - mind.noiseAt > 2.5) return ai.go(enemy, 'search');
    const threat = mind.sees ? target.eye : eye.copy(mind.lastKnown).setY(mind.lastKnown.y + 1.5);
    const weak = enemy.health < enemy.maxHealth * 0.4, empty = gun.reloading || gun.ammo <= 0;

    if (skip !== 'cover' && (weak || empty || mind.suppression > 0.55) && takeCover(enemy, threat, 'retreat')) return;
    if (skip !== 'grenade' && !mind.sees && unseen > 1.2 && unseen < 7 && canThrow(enemy, distance)) return ai.go(enemy, 'grenade');
    const order = hooks.squad.order(enemy);
    if (order === 'flank' && skip !== 'flank') return ai.go(enemy, 'flank');
    if (order === 'suppress' && skip !== 'suppress' && !empty) return ai.go(enemy, 'suppress');
    const bold = ai.sides && ai.random() < ai.sides.bold; // a team fight must not freeze behind walls
    if (order !== 'push' && !bold && skip !== 'cover' && distance > kit.near * 0.6 && takeCover(enemy, threat, 'fight')) return;
    if (order === 'push' && skip !== 'cover' && distance > kit.far && takeCover(enemy, threat, 'advance')) return;
    ai.go(enemy, 'engage', order);
  }

  function takeCover(enemy, threat, purpose) {
    const spot = hooks.cover.find(enemy, threat, purpose);
    if (!spot) return false;
    ai.go(enemy, 'cover', { spot, purpose });
    return true;
  }

  function canThrow(enemy, distance) {
    const g = tuning.grenade;
    if (enemy.grenades <= 0 || distance < g.min || distance > g.max) return false;
    for (const other of ai.enemies) if (other !== enemy && flatDistance(other.pos, enemy.mind.lastKnown) < g.radius) return false;
    return hooks.squad.mayThrow(enemy);
  }

  return { react, decide, calmDown };
}
