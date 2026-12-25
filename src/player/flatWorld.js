// Endless floor at y = 0 with the ctx.world functions the player needs. Used by the headless tests and when the map failed to load.
import { Vector3 } from 'three';
export function createFlatWorld() {
  return {
    raycast(o, d, max = 200) { const t = d.y < 0 ? -o.y / d.y : -1; return t >= 0 && t <= max ? { point: new Vector3(o.x + d.x * t, 0, o.z + d.z * t), normal: new Vector3(0, 1, 0), distance: t, surface: 'concrete' } : null; },
    capsuleMove(pos, vel, dt) { pos.addScaledVector(vel, dt); const grounded = pos.y <= 0; if (grounded) { pos.y = 0; vel.y = Math.max(0, vel.y); } return { pos, vel, grounded, normal: new Vector3(0, 1, 0) }; },
  };
}
