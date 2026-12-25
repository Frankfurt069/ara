// Turns game events into noises and near misses. Radii are how far a sound carries for an enemy.
import * as THREE from 'three';
import { rayPointDistance } from './geometry.js';

export function listen(ai) {
  const { events } = ai.ctx, { hooks, target } = ai, dir = new THREE.Vector3();
  if (!events) return;
  const noise = (pos, radius, kind) => { if (pos && ai.ctx.state === 'playing') hooks.perception.noise(pos, radius, kind); };
  events.on('weapon:fire', (e) => {
    target.refresh(); noise(target.pos, e?.suppressed ? 14 : 60, 'shot');
    const origin = e?.origin ?? target.eye;
    if (!e?.dir || !ai.enemies.length) return;
    dir.copy(e.dir).normalize();
    let reach = -1;
    for (const enemy of ai.enemies) {
      if (rayPointDistance(origin, dir, enemy.eye) > 1.5) continue;
      if (reach < 0) reach = ai.sight.distance(origin, dir, 120);
      if (rayPointDistance(origin, dir, enemy.eye, reach) > 1.5) continue;
      enemy.mind.suppression = Math.min(1, enemy.mind.suppression + 0.22);
      hooks.perception.alert(enemy, target.pos, 0.5);
    }
  });
  events.on('player:step', (e) => { const p = ai.ctx.player; noise(p?.pos, p?.stance === 'crouch' ? 2.5 : (e?.speed ?? 4) > 5.2 ? 13 : 7, 'step'); });
  events.on('player:land', () => noise(ai.ctx.player?.pos, 11, 'land'));
  events.on('explosion', (e) => noise(e?.pos, 55, 'explosion'));
  // Whoever changes the difficulty in the menu starts to matter at once.
  events.on('settings:changed', () => ai.setDifficulty(ai.ctx.settings?.difficulty));
  events.on('ui:quit', () => ai.clear());
}
