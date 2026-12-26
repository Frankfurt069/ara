// Collision of the floors, and the rain water in the deep end: shots splash on it and steps sound wet, one walks on the floor below. parts/ground.js draws both.
import * as THREE from 'three';
import { ground } from '../../shared/blockout.js';
export function build(ctx, L) {
  const r = ground(ctx, L), { x1, z0, z1, shallow, deep, x0 } = L.basin, top = 0.17, long = top * (x1 - x0) / (shallow - deep), geometry = new THREE.PlaneGeometry(long, z1 - z0).rotateX(-Math.PI / 2).translate(x1 - long / 2, deep + top, 0);
  return { ...r, colliders: [...(r.colliders ?? []), { geometry, surface: 'water', only: 'shot' }] };
}
