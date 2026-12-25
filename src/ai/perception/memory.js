// What a soldier believes about the target, and how sure it is.
import * as THREE from 'three';
import { MEMORY } from './tuning.js';

export function createMemory(ai) {
  const spot = new THREE.Vector3(), step = new THREE.Vector3();

  /** Private scratch data of this folder, made on first use. */
  function senses(enemy) {
    const { mind } = enemy;
    if (mind.senses) return mind.senses;
    mind.glimpse = false; mind.source = ''; mind.error = MEMORY.maxError; mind.alarm = 0;
    return (mind.senses = {
      lock: 0, hiddenFor: 0, emptyFor: 0, guessed: false, vel: new THREE.Vector3(), newsAt: -Infinity, written: new THREE.Vector3(NaN, 0, 0),
      angle: ai.random() * Math.PI * 2, heardAt: -Infinity, comradeAt: -Infinity, wall: false, wallAt: -Infinity, wallFrom: new THREE.Vector3(),
      toldAt: -Infinity, calledAt: -Infinity, corpse: 0, found: new WeakSet(),
    });
  }

  /** Present error of the belief in metres. Infinite when a state has put something else into lastKnown. */
  function errorOf(enemy) {
    const s = senses(enemy);
    return enemy.mind.lastKnown.equals(s.written) ? Math.min(MEMORY.maxError, enemy.mind.error + (ai.time - s.newsAt) * MEMORY.growth) : Infinity;
  }
  function write(enemy, pos) { enemy.mind.lastKnown.copy(pos); enemy.mind.senses.written.copy(pos); }

  /** News about the target. Ignored when the present belief is better. Returns true when it was taken. */
  function note(enemy, pos, error, source) {
    const s = senses(enemy), { mind } = enemy;
    if (source !== 'seen' && error >= errorOf(enemy)) return false;
    if (mind.lastKnown.distanceToSquared(pos) > 1 || source === 'seen') mind.reachedLastKnown = false;
    write(enemy, pos); mind.error = error; mind.source = source; s.newsAt = ai.time;
    if (source !== 'guess') s.guessed = false;
    if (mind.alert === 'combat') engaged(enemy);
    return true;
  }
  /** lastSeenAt tells the states how old the contact is; good news that was not seen counts as three seconds old. */
  function engaged(enemy) { const { mind } = enemy; mind.known = true; mind.lastSeenAt = Math.max(mind.lastSeenAt, ai.time - 3); }

  /** An estimate of pos that is up to `error` metres off, on walkable ground. The same soldier keeps erring to the same side for a while. */
  function estimate(enemy, pos, error, out) {
    const s = senses(enemy), world = ai.ctx.world?.nav;
    s.angle += (ai.random() - 0.5) * 0.9;
    for (let part = 1; part > 0.2; part -= 0.35) {
      const r = error * part * (0.55 + ai.random() * 0.45);
      out.set(pos.x + Math.cos(s.angle) * r, pos.y, pos.z + Math.sin(s.angle) * r);
      if (world?.nearest) { const p = world.nearest(out, 1.5); if (p) { out.copy(p); return out; } } else if (ai.nav.isFree(out)) return out;
    }
    return out.copy(pos);
  }

  /** Something worth a look at about pos. With a source it is also news about the target. */
  function hear(enemy, pos, error, source = '') {
    const { mind } = enemy;
    estimate(enemy, pos, error, spot);
    mind.noisePos.copy(spot); mind.noiseAt = ai.time;
    return source ? note(enemy, spot, error, source) : false;
  }

  function raise(enemy, amount, cap = 1) {
    const { mind } = enemy;
    if (mind.awareness < cap) mind.awareness = Math.min(cap, mind.awareness + amount);
    if (mind.awareness >= 1) { if (mind.alert !== 'combat') { mind.alert = 'combat'; mind.alarm = 1; mind.reachedLastKnown = false; engaged(enemy); } }
    else if (mind.awareness > 0.35 && mind.alert === 'calm') mind.alert = 'suspicious';
  }

  function calm(enemy, dt) {
    const { mind } = enemy;
    mind.awareness = Math.max(0, mind.awareness - dt * MEMORY.decay * (1 - mind.alarm * 0.45));
    if (mind.awareness < 0.2 && mind.alert === 'suspicious') mind.alert = 'calm';
  }

  /** Right after losing sight the belief runs on in the direction the target was moving, as far as a body can go there. */
  function follow(enemy, s, dt) {
    const { mind } = enemy;
    if (mind.source !== 'seen' || ai.time - s.newsAt > MEMORY.followTime || s.vel.lengthSq() < 0.5 || !mind.lastKnown.equals(s.written)) return;
    step.copy(mind.lastKnown); step.x += s.vel.x * dt; step.z += s.vel.z * dt;
    if (ai.nav.walkable(mind.lastKnown, step)) write(enemy, step);
  }

  /** First idea about an empty place: it went on the way it was running. False when there is no such idea (left). */
  function guess(enemy, s) {
    const speed = Math.hypot(s.vel.x, s.vel.z), { mind } = enemy;
    if (s.guessed || speed < 1) return false;
    s.guessed = true;
    const from = mind.lastKnown, far = 5 + ai.random() * 4;
    step.set(from.x + (s.vel.x / speed) * far, from.y, from.z + (s.vel.z / speed) * far);
    estimate(enemy, step, 2, spot);
    if (spot.distanceToSquared(from) < 4) return false;
    write(enemy, spot); mind.error = 5; mind.source = 'guess'; s.newsAt = ai.time; mind.reachedLastKnown = false;
    return true;
  }

  return { senses, errorOf, write, note, estimate, hear, raise, calm, follow, guess };
}
