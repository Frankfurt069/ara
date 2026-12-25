// Basic cover: tries free places around the soldier and keeps the best one that the threat cannot see. Replaced by ../cover.js.
import * as THREE from 'three';
import { flatDistance } from '../geometry.js';

export function create(ai) {
  const claims = new Map(), place = new THREE.Vector3(), eye = new THREE.Vector3(), from = new THREE.Vector3(), test = new THREE.Vector3();
  const taken = (enemy, p) => { for (const [other, spot] of claims) if (other !== enemy && flatDistance(spot.pos, p) < 1.6) return true; return false; };
  const hidden = (p, height) => !ai.sight.clear(eye, from.set(p.x, p.y + height, p.z));

  return {
    find(enemy, threat, purpose) {
      eye.copy(threat);
      let best = null, bestScore = -Infinity;
      const own = flatDistance(enemy.pos, eye);
      for (let i = 0; i < 16; i++) {
        if (!ai.nav.near(enemy.pos, 1, purpose === 'retreat' ? 15 : 12, place, 2) || taken(enemy, place)) continue;
        const d = flatDistance(place, eye);
        if (d < 4 || !hidden(place, 0.7)) continue;
        const wish = purpose === 'retreat' ? own + 5 : purpose === 'advance' ? own - 8 : (enemy.kit.near + enemy.kit.far) / 2;
        const score = -flatDistance(place, enemy.pos) * 0.8 - Math.abs(d - wish) * 0.45;
        if (score > bestScore) { bestScore = score; best = { pos: place.clone(), low: false, peek: new THREE.Vector3(), stand: false }; }
      }
      if (!best) return null;
      best.low = !hidden(best.pos, 1.5);
      return best;
    },
    safe(enemy, spot, threat) { eye.copy(threat); return hidden(spot.pos, spot.low ? 0.8 : 1.4); },
    preparePeek(enemy, spot, threat) {
      eye.copy(threat);
      if (spot.low && ai.sight.clear(eye, test.set(spot.pos.x, spot.pos.y + ai.tuning.standEye, spot.pos.z))) { spot.stand = true; spot.peek.copy(spot.pos); return true; }
      const dx = eye.x - spot.pos.x, dz = eye.z - spot.pos.z, d = Math.hypot(dx, dz) || 1;
      for (const side of [0.8, -0.8, 1.5, -1.5, 2.3, -2.3]) {
        spot.peek.set(spot.pos.x + (-dz / d) * side, spot.pos.y, spot.pos.z + (dx / d) * side);
        if (ai.nav.walkable(spot.pos, spot.peek) && ai.sight.clear(eye, test.set(spot.peek.x, spot.peek.y + ai.tuning.standEye, spot.peek.z))) { spot.stand = true; return true; }
      }
      return false;
    },
    claim(enemy, spot) { claims.set(enemy, spot); },
    release(enemy) { claims.delete(enemy); },
  };
}
