import * as THREE from 'three';
// Stand-in ground: two slabs, the kerb, building floors and the land outside the walls.
export function build(ctx, L) {
  const b = ctx.map.builder(), { yard, street, kerb } = L.ground;
  for (const a of [yard, street]) { const x1 = Math.min(a.x1, L.kai.edgeX); b.box(a.mat, (a.x0 + x1) / 2, a.y - 0.6, (a.z0 + a.z1) / 2, x1 - a.x0, 0.6, a.z1 - a.z0, { bevel: 0 }); }
  b.box('concrete', (yard.x0 + L.kai.edgeX) / 2, -0.4, kerb.z, L.kai.edgeX - yard.x0, 0.4 + kerb.y, kerb.width, { bevel: 0.03 });
  for (const h of Object.values(L.buildings)) { const [x0, x1, z0, z1] = h.footprint; b.box(h.floorMat, (x0 + x1) / 2, -0.4, (z0 + z1) / 2, x1 - x0 - 0.3, 0.4 + h.floorY, z1 - z0 - 0.3, { bevel: 0 }); }
  // Four strips around the level, so nothing outside overlaps the ground inside.
  const o = L.outside.apron, y = o.y, W = L.bounds, strip = (x0, x1, z0, z1) => b.add('dirt', new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, y, (z0 + z1) / 2), { collide: false, shadow: false });
  strip(o.x0, W.x0, o.z0, o.z1); strip(W.x0, o.x1, o.z0, W.z0); strip(W.x0, o.x1, W.z1, o.z1);
  return b.result();
}
