// What soldiers tell each other. A shout needs a moment, the radio longer: whoever drops the speaker in time stays undiscovered.
import * as THREE from 'three';
import { COMMS } from './tuning.js';

export function createComms(ai, memory, vision) {
  const { senses, hear, raise, errorOf } = memory, { events } = ai.ctx, queue = [], news = new THREE.Vector3();
  let nextUpdate = 0;
  const between = ([a, b]) => a + ai.random() * (b - a);
  const say = (enemy, kind, radio = false) => events?.emit('enemy:callout', { enemy, pos: enemy.pos, kind, radio });
  const send = (speaker, kind, radio, delay) => queue.push({ speaker, kind, radio, at: ai.time + delay });

  function deliver({ speaker, kind, radio }) {
    if (!speaker.alive || !ai.target.alive || speaker.mind.alert !== 'combat') return;
    const error = Math.min(20, errorOf(speaker)) + (radio ? 3 : 1);
    if (!Number.isFinite(speaker.mind.lastKnown.x)) return;
    news.copy(speaker.mind.lastKnown);
    if (kind !== 'contact' || radio) say(speaker, kind, radio); // the shout itself was announced when it began
    for (const other of ai.enemies) {
      if (other === speaker || other.mind.sees) continue;
      const range = radio ? COMMS.radio : COMMS.shout;
      let d = other.pos.distanceTo(speaker.pos);
      if (d > range) continue;
      if (!radio && !ai.sight.clear(other.eye, speaker.eye) && (d *= COMMS.wall) > range) continue;
      const s = senses(other), { mind } = other;
      s.toldAt = ai.time; mind.alarm = 1;
      if (mind.alert === 'combat') { hear(other, news, error, 'told'); continue; }
      hear(other, news, error, 'told');
      // Next to the speaker one call is enough, farther away they come and look first.
      raise(other, radio ? 0.45 : 0.5 + (1 - d / range) * 0.75);
    }
  }

  // Comrades who see somebody fall know that something is wrong, though not where it came from.
  events?.on('kill', (e) => {
    const fallen = e?.enemy; if (!fallen?.pos || (fallen.ai && fallen.ai !== ai)) return;
    let told = false;
    for (const enemy of ai.enemies) {
      if (enemy === fallen || !vision.inView(enemy, fallen.pos, 1, 24)) continue;
      const first = !senses(enemy).found.has(fallen);
      find(enemy, fallen, 0.75); if (first && !told) { told = true; say(enemy, 'mandown'); }
    }
  });
  function find(enemy, fallen, amount) {
    const s = senses(enemy); if (s.found.has(fallen)) return;
    s.found.add(fallen); enemy.mind.alarm = 1;
    if (enemy.mind.alert === 'combat') return;
    hear(enemy, fallen.pos, 1.5); raise(enemy, amount, 0.9);
  }

  return {
    say,
    clear() { queue.length = 0; },
    pending: () => queue.length,
    /** Somebody has just started to fight. Whoever only repeats what it was told keeps quiet. */
    contact(enemy) {
      const s = senses(enemy);
      if (ai.time - s.calledAt < COMMS.echo || (enemy.mind.source === 'told' && ai.time - s.toldAt < COMMS.echo)) return;
      s.calledAt = ai.time;
      const k = 1 / Math.sqrt(ai.difficulty.notice);
      say(enemy, 'contact'); send(enemy, 'contact', false, between(COMMS.shoutDelay) * k); send(enemy, 'contact', true, between(COMMS.radioDelay) * k);
    },
    /** During a fight one of those who see the target keeps the others up to date. */
    keepTalking(enemy) {
      if (ai.time < nextUpdate || ai.enemies.length < 2 || enemy.mind.seenFor < 0.6) return;
      nextUpdate = ai.time + between(COMMS.updateEvery); send(enemy, 'update', false, 0.25);
    },
    /** Looks at one of the fallen per turn. */
    lookForFallen(enemy, s) {
      if (!ai.corpses.length) return;
      const fallen = ai.corpses[s.corpse++ % ai.corpses.length];
      if (!s.found.has(fallen) && vision.inView(enemy, fallen.pos, 0.3, 22)) { find(enemy, fallen, 0.6); say(enemy, 'mandown'); }
    },
    update() {
      for (let i = queue.length - 1; i >= 0; i--) if (ai.time >= queue[i].at) { const m = queue[i]; queue.splice(i, 1); deliver(m); }
    },
  };
}
