// Perception of the soldiers: what they see, hear, remember and tell each other. Interface in hooks.js.
//   perception/vision.js   how fast somebody is noticed: cone, distance, cover, movement, light, smoke, windows
//   perception/hearing.js  how far sounds carry through walls and storeys, and how well they can be located
//   perception/memory.js   one belief about the target's place whose error grows with time; worse news never replaces better
//   perception/comms.js    shouts and radio calls that take time and end with the life of the speaker
//
// Nobody gets the true position for free: it comes from sight, from an estimate, or from somebody who had one of the two.
// Added to enemy.mind for the other files: glimpse (visible, but no clear shot: a window, a shoulder), source ('seen' | 'heard' | 'told' | 'guess'),
// error (metres, at the time of the last news), alarm (0..1, fades over about a minute; alarmed soldiers notice faster).
// Emits enemy:callout { enemy, pos, kind: 'contact' | 'update' | 'lost' | 'mandown', radio }.
import { createMemory } from './perception/memory.js';
import { createVision } from './perception/vision.js';
import { createHearing } from './perception/hearing.js';
import { createComms } from './perception/comms.js';
import { wrapAngle, yawTo } from './geometry.js';
import { SIGHT, MEMORY } from './perception/tuning.js';

export function create(ai) {
  const { target } = ai, { events } = ai.ctx;
  const memory = createMemory(ai), vision = createVision(ai), hearing = createHearing(ai, memory), comms = createComms(ai, memory, vision);
  const { senses, note, hear, raise } = memory;
  let frame = -1;

  function shared() { if (frame !== ai.time) { frame = ai.time; vision.refresh(); comms.update(); } }

  /** In a fight a target that shows itself again is not seen at once: distance and an unexpected direction cost time. */
  function reacquire(enemy, s, look, dt) {
    const off = Math.abs(wrapAngle(yawTo(enemy.pos, target.pos) - yawTo(enemy.pos, enemy.mind.lastKnown))), surprise = enemy.mind.known ? Math.min(1, off / 1.2) : 1;
    const time = SIGHT.reacquire + look.distance / 220 + surprise * SIGHT.surprise;
    s.lock = Math.min(1, s.lock + (dt * Math.sqrt(Math.min(2, look.quality) * ai.difficulty.notice)) / time);
    return s.lock >= 1;
  }

  function seen(enemy, s, look, dt) {
    const { mind } = enemy;
    s.hiddenFor = 0; s.emptyFor = 0;
    if (mind.alert !== 'combat') {
      raise(enemy, dt * look.rate * (1 + mind.alarm * 0.6 + (mind.alert === 'suspicious' ? 0.35 : 0)));
      // Not sure yet: something moved over there.
      if (mind.alert === 'suspicious') { if (ai.time - mind.noiseAt > 0.5) hear(enemy, target.pos, 0.4 + look.distance * 0.08); }
      if (mind.alert !== 'combat') return;
      s.lock = 1;
    } else if (!mind.sees && !reacquire(enemy, s, look, dt)) return;
    mind.sees = look.shot; mind.glimpse = !look.shot; mind.seenFor += dt; mind.lastSeenAt = ai.time; mind.alarm = 1;
    note(enemy, target.pos, look.shot ? 0 : 0.5, 'seen'); s.vel.copy(target.vel); s.guessed = false;
    comms.keepTalking(enemy);
  }

  function unseen(enemy, s, dt) {
    const { mind } = enemy;
    s.hiddenFor += dt;
    // One look past the target, for example a lamp post between the two, does not end the contact.
    if ((mind.sees || mind.glimpse) && s.hiddenFor < SIGHT.linger && mind.lastKnown.distanceTo(target.pos) < 2.5) { memory.write(enemy, target.pos); return; }
    mind.sees = mind.glimpse = false; mind.seenFor = 0; s.lock = Math.max(0, s.lock - dt * 1.4);
    if (mind.alert !== 'combat') { memory.calm(enemy, dt); return; }
    memory.follow(enemy, s, dt);
    if (ai.time - s.newsAt < MEMORY.disproveAfter) { s.emptyFor = 0; return; }
    // The place can be seen and nobody is there: guess once where the target went, then admit that it is gone.
    s.emptyFor = vision.empty(enemy, mind.lastKnown) ? s.emptyFor + dt : 0;
    if (s.emptyFor < 0.35 || mind.reachedLastKnown) return;
    s.emptyFor = 0;
    if (!memory.guess(enemy, s)) { mind.reachedLastKnown = true; comms.say(enemy, 'lost'); }
  }

  events?.on('player:respawn', () => { comms.clear(); for (const enemy of ai.enemies) { const s = senses(enemy); s.lock = 0; s.vel.set(0, 0, 0); } });

  return {
    update(enemy, dt) {
      shared();
      const s = senses(enemy), { mind } = enemy, look = target.alive ? vision.look(enemy) : null;
      mind.alarm = Math.max(0, mind.alarm - dt / MEMORY.alarmTime);
      if (look) seen(enemy, s, look, dt); else unseen(enemy, s, dt);
      if (mind.alert !== 'combat') comms.lookForFallen(enemy, s);
    },
    noise: hearing.noise,
    /** Hit, or a round passed: the direction is clear, the distance is a guess. */
    alert(enemy, pos, amount) {
      const { mind } = enemy;
      if (mind.sees) return;
      const error = 0.6 + enemy.pos.distanceTo(pos) * (amount >= 0.9 ? 0.07 : 0.13);
      const s = senses(enemy), calm = mind.alert !== 'combat';
      mind.alarm = 1; hear(enemy, pos, error, 'heard'); raise(enemy, amount); s.lock = 0;
      if (calm && mind.alert === 'combat') comms.contact(enemy); // whoever staggers from the hit still calls out
    },
    share: (enemy) => comms.contact(enemy),
    // Beyond the interface, reachable as ai.hooks.perception.special:
    /** Smoke that nobody can see through. Also done by the event smoke { pos, radius, seconds }. */
    addSmoke: vision.addSmoke,
    /** For tests: what one soldier sees right now, or null. */
    look: (enemy) => { vision.refresh(true); return target.alive ? vision.look(enemy) : null; },
    pending: comms.pending,
  };
}
