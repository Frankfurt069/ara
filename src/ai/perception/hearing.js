// Ears: walls and storeys make sounds weaker and harder to place. A sound never gives the exact position.
import * as THREE from 'three';
import { HEARING } from './tuning.js';

const OWN = new Set(['shot', 'step', 'land', 'handling']); // made by the target

export function createHearing(ai, memory) {
  const { ctx, target } = ai, { senses, hear, raise } = memory, source = new THREE.Vector3();
  let surface = 'concrete';

  /** Wall between ear and sound? Remembered for a moment, a burst needs one ray. */
  function walled(enemy, s, pos) {
    if (ai.time - s.wallAt < 0.5 && s.wallFrom.distanceToSquared(pos) < 1) return s.wall;
    s.wallAt = ai.time; s.wallFrom.copy(pos);
    return (s.wall = !ai.sight.clear(enemy.eye, source.set(pos.x, pos.y + 1.1, pos.z)));
  }

  function noise(pos, radius, kind) {
    const loud = kind === 'shot' || kind === 'explosion', reach = kind === 'step' ? radius * (HEARING.surface[surface] ?? 1) : radius;
    for (const enemy of ai.enemies) {
      const { mind, pos: at } = enemy;
      let d = Math.hypot(at.x - pos.x, at.z - pos.z, (at.y - pos.y) * 2); // a floor in between counts double
      // Who is shooting hears little else.
      if (!loud && ai.time - enemy.gun.lastShotAt < 0.4) d *= 2;
      if (d > reach || mind.sees) continue;
      const s = senses(enemy);
      if (kind === 'shot' && ai.time - s.heardAt < 0.18) continue;
      const wall = walled(enemy, s, pos);
      if (wall) d *= HEARING.wall[kind] ?? HEARING.wall.other;
      if (d > reach) continue;
      const close = 1 - d / reach, again = ai.time - s.heardAt < 2 ? 0.7 : 1; // the second time it is easier to place
      s.heardAt = ai.time;
      if (OWN.has(kind)) {
        hear(enemy, pos, (0.5 + d * (loud ? 0.1 : 0.2)) * (wall ? 1.5 : 1) * again, 'heard');
        // Shots bring soldiers nearby into the fight; far away, and for steps, they come and look.
        if (kind === 'shot') raise(enemy, again < 1 ? 0.12 + close * 0.12 : 0.4 + close * 0.3, close > 0.4 ? 1 : 0.9);
        else raise(enemy, 0.1 + close * 0.28, 0.9);
      } else if (mind.alert !== 'combat') { hear(enemy, pos, 1 + d * 0.1); raise(enemy, 0.3 + close * 0.35, 0.85); }
      if (kind === 'shot' || kind === 'explosion') mind.alarm = Math.max(mind.alarm, 0.6);
      if (mind.alert === 'calm' && (loud || mind.awareness > 0.3)) mind.alert = 'suspicious';
    }
  }

  const { events } = ctx, handling = (radius) => () => { if (ctx.state === 'playing' && target.alive) ai.hooks.perception.noise(ctx.player.pos, radius, 'handling'); };
  // This runs before listeners.js reports the step as a noise.
  events?.on('player:step', (e) => { surface = e?.surface ?? 'concrete'; });
  events?.on('player:slide', handling(11));
  events?.on('player:mantle', handling(6));
  events?.on('weapon:reload', handling(5));
  events?.on('weapon:empty', handling(4));
  // A comrade is shooting: the others look where the rounds go.
  events?.on('enemy:fire', (e) => {
    if (!e?.enemy?.mind || e.enemy.ai !== ai || ctx.state !== 'playing') return;
    for (const enemy of ai.enemies) {
      if (enemy === e.enemy || enemy.mind.alert === 'combat') continue;
      const s = senses(enemy), d = enemy.pos.distanceTo(e.enemy.pos);
      if (d > HEARING.comradeFire || ai.time - s.comradeAt < 0.9) continue;
      s.comradeAt = ai.time; enemy.mind.alarm = Math.max(enemy.mind.alarm, 0.7);
      hear(enemy, e.enemy.mind.lastKnown, 3 + d * 0.12, 'told'); raise(enemy, 0.38, 0.9);
    }
  });
  return { noise };
}
