import * as THREE from 'three';
// Stand-in quay: wall, parapets, bollards, rails, crane base, moving water.
export function build(ctx, L) {
  const b = ctx.map.builder(), k = L.kai, r = L.ground.rails, c = k.crane;
  b.box('concrete', k.edgeX - 0.35, -5, 0, 0.7, 5.02, 70.4, { bevel: 0.05 }); for (const [x, z] of k.parapets) b.box('concrete', x, 0, z, 0.55, 1.05, 3.6, { bevel: 0.08 });
  for (const [x, z] of k.bollards) b.lathe('rust', x - 0.7, L.groundY(x, z), z, [[0, 0], [0.26, 0], [0.24, 0.1], [0.17, 0.16], [0.16, 0.5], [0.26, 0.58], [0.26, 0.68], [0.2, 0.75], [0, 0.77]]);
  for (const s of [-1, 1]) for (const [z0, z1] of [[r.z0, 11], [11, r.z1]]) b.box('steel', r.x + s * r.gauge / 2, L.groundY(0, (z0 + z1) / 2) - 0.1, (z0 + z1) / 2, 0.07, 0.115, z1 - z0, { bevel: 0.01, collide: false });
  b.box('concrete', c.x, 0, c.z, c.size, 0.7, c.size, { bevel: 0.08 }); b.lathe('paintTeal', c.x, 0.7, c.z, [[0, 0], [0.85, 0], [0.85, 0.12], [0.6, 0.2], [0.5, 5], [0.75, 5.1], [0.75, 5.4], [0, 5.4]], { seg: 40 });
  const waves = ctx.assets.texture('textures/Rock058/normal.webp').clone(); waves.repeat.set(40, 40);
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(500, 900), new THREE.MeshStandardMaterial({ color: 0x1c3a40, roughness: 0.12, metalness: 0.1, normalMap: waves, normalScale: new THREE.Vector2(0.35, 0.35) }));
  sea.name = 'sea'; sea.rotation.x = -Math.PI / 2; sea.position.set(k.edgeX + 250 - 0.2, k.waterY, 0);
  return b.result({ objects: [sea], update(dt) { waves.offset.x += dt * 0.006; waves.offset.y += dt * 0.01; } });
}
