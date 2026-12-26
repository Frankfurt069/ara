// Notices, bills and framed prints: 4 x 2 cells of public/maps/gerbergasse/posters.webp (tools/maps/gerbergasse/posters.py). One material, one draw per cell of the map.
import * as THREE from 'three';
export const CELL = { market: 0, notice: 1, concert: 2, leather: 3, print1: 4, print2: 5, cat: 6, inn: 7 };
export function posterMaterial(ctx) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0 }); m.name = 'posters'; if (ctx.renderer) { const t = new THREE.TextureLoader().load(`${import.meta.env?.BASE_URL ?? '/'}maps/gerbergasse/posters.webp`); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; m.map = t; } ctx.map.materials.set('posters', m, 'fabric');
}
/** Middle of the lower edge at (x, y, z), looking along ry. radius: pasted on a column around (x, z). */
export function poster(K, name, x, y, z, ry, w = 0.42, { radius = 0, tilt = 0 } = {}) {
  const i = CELL[name], h = w * 1.5, n = radius ? 8 : 1, g = new THREE.PlaneGeometry(1, 1, n, 1), p = g.attributes.position, u = g.attributes.uv;
  for (let k = 0; k < p.count; k++) { const s = p.getX(k) * w, v = (p.getY(k) + 0.5) * h; if (radius) { const a = s / radius; p.setXYZ(k, Math.sin(a) * radius, v, Math.cos(a) * radius); } else p.setXYZ(k, s, v, 0); u.setXY(k, (i % 4 + 0.008 + u.getX(k) * 0.984) / 4, 1 - (Math.floor(i / 4) + 1 - (0.006 + u.getY(k) * 0.988)) / 2); }
  g.computeVertexNormals(); const at = new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z); if (tilt) at.multiply(new THREE.Matrix4().makeRotationZ(tilt)); K.add('posters', g, { uv: false, at, shadow: false });
}
