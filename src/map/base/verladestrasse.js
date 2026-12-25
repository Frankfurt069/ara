import * as THREE from 'three';
// Stand-in street: worn centre line and stop bars only. Docks and doors come with the real part.
export function build(ctx, L) {
  const s = L.ground.street, paint = new THREE.MeshStandardMaterial({ color: 0xb8b4a6, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2, transparent: true, opacity: 0.65, depthWrite: false }), list = [];
  for (let x = -22; x < 42; x += 5) list.push(ctx.map.pose(x, s.y + 0.004, 19.6));
  const m = ctx.map.instanced(new THREE.PlaneGeometry(2.4, 0.14).rotateX(-Math.PI / 2), paint, list, { cast: false }); return { objects: [m], colliders: [] };
}
