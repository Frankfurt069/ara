import * as THREE from 'three';
// Stand-in salt heaps. A coarser copy of the height field is the collision.
export function build(ctx, L) {
  const b = ctx.map.builder();
  const heap = ({ x, z, r, h }, n) => {
    const g = new THREE.PlaneGeometry(2 * r, 2 * r, n, n).rotateX(-Math.PI / 2), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const px = p.getX(i), pz = p.getZ(i), a = Math.atan2(pz, px), d = Math.hypot(px, pz) / (r * (0.86 + 0.09 * Math.sin(a * 3 + x) + 0.05 * Math.sin(a * 7)));
      p.setY(i, d < 1 ? h * (1 - d) ** 0.85 * (1 + 0.1 * Math.sin(px * 2.3 + z) * Math.cos(pz * 2.9)) + 0.05 * Math.sin(px * 9) * Math.sin(pz * 8) * (1 - d) : -0.15);
    }
    g.computeVertexNormals(); return g;
  };
  for (const h of L.heaps) { const matrix = ctx.map.pose(h.x, 0, h.z); b.add('salt', heap(h, ctx.mobile ? 40 : 84), { matrix, collide: false }); b.collider(heap(h, 26), 'salt', { matrix }); }
  return b.result();
}
