// Plain ceramic tiles until parts/tiles.js brings scanned ones: tileWhite, tileTeal, tileBrown 15 cm, tilePool 5 cm mosaic,
// tileDark for the lane lines in the basin. Colour and relief are drawn once into two pairs of small pictures. parts/tiles.js must register the same names.
// The builder spreads pictures of names it does not know every ctx.assets.tile(name) metres, so the repeat below corrects that to the real size.
import * as THREE from 'three';
const N = 512;
function pictures(count, seed, repeat) {
  const color = new Uint8Array(N * N * 4), relief = new Uint8Array(N * N * 4), cell = N / count, hash = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7 + seed) * 43758.5453; return s - Math.floor(s); };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = Math.floor(x / cell), j = Math.floor(y / cell), u = x - i * cell, v = y - j * cell, edge = Math.min(u, cell - u, v, cell - v), k = (y * N + x) * 4, joint = Math.min(1, Math.max(0, edge - 0.2) / 0.9), tone = 0.93 + 0.07 * hash(i, j), c = joint * tone + (1 - joint) * 0.5;
    for (let q = 0; q < 3; q++) color[k + q] = 255 * c; color[k + 3] = 255;
    const bend = (a) => (a < 2 ? -(2 - a) / 2 : a > cell - 2 ? (a - cell + 2) / 2 : 0), tilt = 0.035; relief[k] = 127.5 + 127.5 * (bend(u) * 0.4 + (hash(i + 9, j) - 0.5) * tilt); relief[k + 1] = 127.5 - 127.5 * (bend(v) * 0.4 + (hash(i, j + 9) - 0.5) * tilt); relief[k + 2] = 245; relief[k + 3] = 255;
  }
  const make = (data, name, srgb) => { const t = new THREE.DataTexture(data, N, N); t.name = name; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.repeat.setScalar(repeat); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
  return { map: make(color, `tiles ${count} colour`, true), normalMap: make(relief, `tiles ${count} relief`) };
}
export function build(ctx) {
  const spread = ctx.assets.tile?.('tileWhite') ?? 2, large = pictures(20, 3, spread / (20 * 0.15)), small = pictures(40, 11, spread / (40 * 0.05)), set = (name, color, roughness, p) => { const m = new THREE.MeshStandardMaterial({ color, roughness, metalness: 0, ...p }); m.name = name; ctx.map.materials.set(name, m, 'concrete'); };
  set('tileWhite', 0xe3e8e4, 0.28, large); set('tileTeal', 0x3f908c, 0.24, large); set('tileBrown', 0x7c5a45, 0.42, large);
  set('tilePool', 0xa9d3cf, 0.26, small); set('tileDark', 0x1f4a55, 0.26, small);
  return {};
}
