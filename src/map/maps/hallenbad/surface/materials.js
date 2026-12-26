// Materials that only the Hallenbad uses. Every part calls materials(ctx) before it builds; the first call registers them, later ones do nothing.
// Pictures: public/maps/hallenbad/textures/<set>/{color,normal,orm}, made by tools/maps/hallenbad/{textures.py,encode.mjs}; sources in docs/credits/hallenbad-arch.md.
import * as THREE from 'three';
import { layout } from '../layout.js';
import { weathered, vec4 } from './shader.js';
import sizes from './sizes.json';
const DIR = 'maps/hallenbad/textures/', lin = (hex) => { const c = new THREE.Color(hex); return new THREE.Vector3(c.r, c.g, c.b); }, DIRT = lin(0x8c7a5c);
// tiled: [set, metres per picture, tiles per picture, colour of the glaze, { miss: share of fallen tiles, sound: 0..1 where broken tiles begin (1 = never), grime, dust, basin }]
const TILED = {
  tileWhite: ['tile', 2.4, 16, 0xf0f5f2, { miss: 0.17, sound: 0.56, grime: 0.75, dust: 0.8 }], tileTeal: ['tile', 2.4, 16, 0x2f8f8b, { miss: 0.14, sound: 0.6, grime: 0.7, dust: 0.7 }], tileBrown: ['tile', 2.4, 16, 0x7d4a30, { miss: 0.12, sound: 0.52, grime: 0.8, dust: 1 }],
  tilePool: ['mosaic', 1.6, 32, 0xa4d6d2, { miss: 0.15, sound: 0.52, grime: 0.7, dust: 0.75, basin: true }], tileDark: ['mosaic', 1.6, 32, 0x123f4c, { miss: 0.13, sound: 0.55, grime: 0.7, dust: 0.75, basin: true }],
  tilePoolWall: ['tile', 2.4, 16, 0xc4e6e2, { miss: 0.16, sound: 0.55, grime: 0.7, dust: 0.75, basin: true }],
};
// layered: [set, metres, colour of the coat, set below, metres, brightness below, { lost, grime, dado: [colour, height] }]
const LAYERED = {
  hbPaint: ['paint', 3, [1.12, 1.14, 1.1], 'flake', 2.4, 1.25, { lost: 0.37, grime: 0.8 }], hbDado: ['paint', 3, [1.12, 1.13, 1.08], 'flake', 2.4, 1.2, { lost: 0.36, grime: 0.85, dado: [0x5f9f98, 1.42] }],
  hbCeil: ['paint', 3, [1.05, 1.08, 1.06], 'form', 3, 1.1, { lost: 0.42, grime: 0.9 }], hbForm: ['form', 3, [1.12, 1.13, 1.12], null, 1, 1, { lost: 0, grime: 0.8 }], hbFloor: ['floor', 3, [1.35, 1.4, 1.42], null, 1, 1, { lost: 0, grime: 0.6 }],
};
const PLAIN = {
  hbTube: [{ color: 0xe8f2f4, emissive: 0xdcefff, emissiveIntensity: 3.2, roughness: 0.4 }, 'glass'], hbDead: [{ color: 0x9aa3a2, roughness: 0.32 }, 'glass'], hbWarm: [{ color: 0xffd9a0, emissive: 0xff9a3c, emissiveIntensity: 5, roughness: 0.4 }, 'glass'],
  hbPlastic: [{ color: 0xc9cbc2, roughness: 0.46 }, 'concrete'], hbRubber: [{ color: 0x131516, roughness: 0.82 }, 'dirt'], hbAlu: [{ color: 0x9da3a4, roughness: 0.38, metalness: 0.85 }, 'metal'], hbShadow: [{ color: 0x08090a, roughness: 1 }, 'concrete'],
  hbSteel: [{ color: 0xaeb3b4, roughness: 0.27, metalness: 0.95 }, 'metal'], hbBoard: [{ color: 0xa8855a, roughness: 0.85 }, 'wood'],
};
const done = new WeakMap();

export function materials(ctx) {
  const kit = ctx.map, { assets } = ctx; if (done.has(kit.materials)) return kit; done.set(kit.materials, true);
  if (assets.library?.manifest) Object.assign(assets.library.manifest.files, sizes); // the library now knows the 2K and 4K files of this map
  const texture = (set, tile) => (url, o = {}) => assets.texture(DIR + set + '/' + url.split('/').pop(), { ...o, repeat: +((assets.tile?.('concrete') ?? 3.5) / tile).toFixed(4) });
  const three = (get) => ({ map: get('color.webp', { srgb: true }), normalMap: get('normal.webp'), roughnessMap: get('orm.webp') }), put = (name, m, surface) => { m.name = name; m.userData.tile = assets.tile?.('concrete') ?? 3.5; kit.materials.set(name, m, surface); };
  // On a phone the simple material of src/mobile/surface.js: colour and relief only.
  const phone = (name, set, tile, color) => { const get = texture(set, tile), m = assets.hooks?.call?.('materials', 'build', name, { set, tile, metalness: 0 }, { ...assets, texture: get }) ?? new THREE.MeshStandardMaterial(three(get)); color.isColor ? m.color.copy(color) : m.color.setRGB(...color); return m; };
  const leaks = layout.leaks.map((l) => vec4(l.x, l.z, l.r, layout.groundY(l.x, l.z))), shared = { uLeaks: leaks, uDirt: DIRT };
  for (const [name, [set, tile, count, tint, o]] of Object.entries(TILED)) {
    if (ctx.mobile) { put(name, phone(name, set, tile, new THREE.Color(tint)), 'concrete'); continue; }
    put(name, weathered(new THREE.MeshStandardMaterial({ ...three(texture(set, tile)), roughness: 1, metalness: 0 }), 'tiled', { ...shared, uTint: lin(tint), uGrid: vec4(count, count === 16 ? 0.21 : 0.085, tile / count * 1000, tile / 2), uWear: vec4(o.miss, o.sound, o.grime, o.dust), tBed: texture('screed', 1)('color.webp', { srgb: true }) }, o.basin ? { BASIN: '' } : {}), 'concrete');
  }
  for (const [name, [set, tile, coat, below, tile2, bright, o]] of Object.entries(LAYERED)) {
    if (ctx.mobile) { put(name, phone(name, set, tile, coat), 'concrete'); continue; }
    const second = below ? three(texture(below, tile)) : {}, [dado, height] = o.dado ?? [0, 0], d = lin(dado);
    put(name, weathered(new THREE.MeshStandardMaterial({ ...three(texture(set, tile)), roughness: 1, metalness: 0 }), 'layered', { ...shared, uCoat: new THREE.Vector3(...coat), uLayer: vec4(o.lost, o.grime, tile / tile2, bright), uDado: vec4(d.x, d.y, d.z, height), ...(below && { tColor2: second.map, tNormal2: second.normalMap, tOrm2: second.roughnessMap }) }, below ? { COAT: '' } : {}), 'concrete');
  }
  for (const [name, [o, surface]] of Object.entries(PLAIN)) put(name, new THREE.MeshStandardMaterial(o), surface);
  return kit;
}
