// Lines of sight against the level.
import * as THREE from 'three';

export function createSight(ctx) {
  const dir = new THREE.Vector3(), from = new THREE.Vector3();
  const sight = {
    /** True when nothing solid is between a and b. */
    clear(a, b) {
      if (!ctx.world?.raycast) return true;
      dir.subVectors(b, a);
      const d = dir.length();
      if (d < 0.05) return true;
      return !ctx.world.raycast(a, dir.multiplyScalar(1 / d), d - 0.05);
    },
    /** Same, from a point `height` above the feet position. */
    clearFrom(feet, height, b) { return sight.clear(from.set(feet.x, feet.y + height, feet.z), b); },
    distance(origin, unitDir, max) { return ctx.world?.raycast?.(origin, unitDir, max)?.distance ?? max; },
  };
  return sight;
}
