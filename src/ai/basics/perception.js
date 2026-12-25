// Basic perception: view cone with a line of sight, sound radius, shouting. Replaced by ../perception.js where that defines a function.
import { flatDistance, wrapAngle, yawTo } from '../geometry.js';

const RANGE = 60, HALF_CONE = 1.05, NEAR = 2.5, SHOUT = 22;

export function create(ai) {
  const { target } = ai;
  const contact = (enemy) => { const { mind } = enemy; mind.known = true; mind.reachedLastKnown = false; mind.lastKnown.copy(target.pos); };
  function raise(enemy, amount) {
    const { mind } = enemy;
    mind.awareness = Math.min(1, mind.awareness + amount);
    if (mind.awareness >= 1) mind.alert = 'combat'; else if (mind.awareness > 0.35 && mind.alert === 'calm') mind.alert = 'suspicious';
  }
  function hear(enemy, pos) { enemy.mind.noisePos.copy(pos); enemy.mind.noiseAt = ai.time; }

  return {
    update(enemy, dt) {
      const { mind } = enemy, d = enemy.eye.distanceTo(target.eye), fighting = mind.alert === 'combat';
      let visible = false;
      if (target.alive && d < RANGE) {
        const angle = Math.abs(wrapAngle(yawTo(enemy.pos, target.pos) - enemy.yaw));
        if (d < NEAR || angle < HALF_CONE * (fighting ? 1.35 : 1)) visible = ai.sight.clear(enemy.eye, target.eye) || ai.sight.clear(enemy.eye, target.chest);
      }
      if (visible) {
        // Full attention after 0.15 s at arm's length, about 1.5 s at 40 m; slower for a crouching target.
        raise(enemy, (dt * ai.difficulty.notice * (target.height < 1.4 ? 0.65 : 1)) / (0.12 + (d / 33) ** 1.3));
        if (mind.alert !== 'calm') hear(enemy, target.pos);
        mind.sees = mind.alert === 'combat';
        if (mind.sees) { mind.seenFor += dt; mind.lastSeenAt = ai.time; contact(enemy); }
      } else {
        mind.sees = false; mind.seenFor = 0;
        if (!fighting) { mind.awareness = Math.max(0, mind.awareness - dt * 0.09); if (mind.awareness < 0.2 && mind.alert === 'suspicious') mind.alert = 'calm'; }
      }
    },
    noise(pos, radius, kind) {
      for (const enemy of ai.enemies) {
        const d = flatDistance(enemy.pos, pos);
        if (d > radius) continue;
        hear(enemy, pos);
        const close = 1 - d / radius;
        if (kind === 'shot') { raise(enemy, 0.4 + close * 0.25); if (enemy.mind.alert === 'combat') { enemy.mind.lastKnown.copy(pos); enemy.mind.reachedLastKnown = false; } }
        else raise(enemy, enemy.mind.awareness < 0.7 ? 0.12 + close * 0.3 : 0);
        if (enemy.mind.alert === 'calm') enemy.mind.alert = 'suspicious';
      }
    },
    alert(enemy, pos, amount) {
      hear(enemy, pos); raise(enemy, amount);
      if (enemy.mind.alert === 'combat') { enemy.mind.known = true; enemy.mind.reachedLastKnown = false; enemy.mind.lastKnown.copy(pos); if (enemy.mind.lastSeenAt === -Infinity) enemy.mind.lastSeenAt = ai.time; }
    },
    share(enemy, pos) {
      for (const other of ai.enemies) if (other !== enemy && other.mind.alert !== 'combat' && flatDistance(other.pos, enemy.pos) < SHOUT) ai.hooks.perception.alert(other, pos, 0.55);
    },
  };
}
