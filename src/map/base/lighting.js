import * as THREE from 'three';
// Stand-in light: plain point lights at the indoor lamps.
export function build(ctx, L) {
  return { objects: L.lamps.filter((l) => l.intensity).map((l) => { const p = new THREE.PointLight(l.color, l.intensity, 26, 2); p.position.set(l.x, l.y - 0.2, l.z); return p; }), colliders: [] };
}
