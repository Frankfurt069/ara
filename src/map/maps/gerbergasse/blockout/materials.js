// Materials that only the Gerbergasse uses. Every part calls materials(ctx) before it builds; the first call registers them, later ones do nothing.
// Pictures: public/maps/gerbergasse/textures/<set>/{color,normal,orm}.webp (CC0, docs/credits/gerbergasse.md) or a set of the Salzwerk.
// The layout names them like the shared ones: wall('limeOchre', ...).
import * as THREE from 'three';
import { buildSurface } from '../../../../core/assets/surface.js';

const OWN = 'maps/gerbergasse/textures/', BUILDER_TILE = 3.5; // the builder lays unknown materials out for 3.5 m, the rest is texture.repeat
// name: [set, metres per tile, colour, surface, own folder]
const SETS = {
  cobble: ['cobble', 2, 0xe6ddd0, 'concrete', 1], paving: ['paving', 2.1, [1.75, 1.68, 1.55], 'concrete', 1], fieldstone: ['fieldstone', 2, 0xf4ece0, 'concrete', 1], rooftile: ['rooftile', 2.5, [0.62, 0.72, 0.85], 'concrete', 1],
  limeOchre: ['plaster', 2.6, [1.12, 0.78, 0.4], 'concrete', 1], limeSand: ['plaster', 2.6, [1.12, 0.96, 0.7], 'concrete', 1], limeWhite: ['plaster', 2.6, [1.25, 1.18, 1.04], 'concrete', 1], limeRose: ['plaster', 2.6, [0.98, 0.55, 0.34], 'concrete', 1], limeSage: ['plaster', 2.6, [0.74, 0.78, 0.55], 'concrete', 1], limeBlue: ['plaster', 2.6, [0.62, 0.72, 0.68], 'concrete', 1],
  boards: ['boards', 2.2, [0.52, 0.56, 0.6], 'wood', 1], planks: ['planks', 2, [2.1, 1.85, 1.6], 'wood', 1], timber: ['Wood095', 1.8, [0.3, 0.33, 0.36], 'wood'], sandstone: ['plaster', 2.2, [1.02, 0.86, 0.64], 'concrete', 1], earth: ['Ground103', 2.6, [1.15, 0.98, 0.8], 'dirt'], silt: ['silt', 2.4, [2.1, 1.75, 1.35], 'dirt', 1], leather: ['plaster', 1.6, [0.52, 0.27, 0.13], 'fabric', 1], glaze: ['plaster', 1.2, [0.16, 0.34, 0.25], 'concrete', 1], shutter: ['Wood094', 1.8, 0x5f7a62, 'wood'],
  cloth: ['plaster', 1.4, [1.3, 1.28, 1.22], 'fabric', 1], clothBlue: ['plaster', 1.4, [0.2, 0.32, 0.6], 'fabric', 1], clothRed: ['plaster', 1.4, [0.75, 0.16, 0.12], 'fabric', 1], leaf: ['plaster', 1.2, [0.3, 0.46, 0.09], 'dirt', 1],
};
const PLAIN = { pane: { color: 0x141b1f, roughness: 0.12, metalness: 0.2 }, dark: { color: 0x050506, roughness: 1 }, glow: { color: 0xffe2b0, emissive: 0xffc070, emissiveIntensity: 3, roughness: 0.6 } };
const done = new WeakSet();

export function materials(ctx) {
  const kit = ctx.map, { assets } = ctx; if (done.has(kit.materials)) return kit; done.add(kit.materials); if (kit.builder) kit.builder = frugal(kit.builder, ctx.mobile);
  for (const [name, [set, tile, color, surface, own]] of Object.entries(SETS)) {
    const texture = (url, o = {}) => assets.texture(own ? url.replace('textures/', OWN) : url, { ...o, repeat: +(BUILDER_TILE / tile).toFixed(3) }), def = { set, tile, metalness: 0 };
    const m = assets.hooks?.call?.('materials', 'build', name, def, { ...assets, texture }) ?? buildSurface(name, def, { texture });
    if (Array.isArray(color)) m.color.setRGB(...color); else m.color.set(color); m.name = name; if (name === 'leaf') m.side = THREE.DoubleSide; assets.hooks?.call?.('materials', 'finish', m, name, def); kit.materials.set(name, m, surface);
  }
  for (const [name, o] of Object.entries(PLAIN)) { const m = new THREE.MeshStandardMaterial(o); m.name = name; kit.materials.set(name, m, name === 'pane' ? 'glass' : 'concrete'); }
  return kit;
}

// The houses reach a little over the edge of the map. Without this every material would get extra 30 m cells out there, so four quarters hold everything.
// On a phone edges stay square and one batch carries both the pieces with and without a shadow.
const frugal = (make, mobile) => () => {
  const b = make(), { box, result } = b; if (mobile) b.box = (mat, x, y, z, w, h, d, o) => box.call(b, mat, x, y, z, w, h, d, { ...o, bevel: 0 });
  b.result = (extra) => { const all = new Map(); for (const [key, list] of b.batches) { const [mat, x, z, cast] = key.split('|'), k = `${mat}|${x < 0 ? -1 : 0}|${z < 0 ? -1 : 0}|${mobile ? 1 : cast}`; all.set(k, [...(all.get(k) ?? []), ...list]); } b.batches = all; return result.call(b, extra); };
  return b;
};
