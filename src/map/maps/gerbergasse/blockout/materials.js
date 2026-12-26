// Materials that only the Gerbergasse uses. Every part calls materials(ctx) before it builds; the first call registers them, later ones do nothing.
// Pictures: public/maps/gerbergasse/textures/<set>/{color,normal,orm}: WebP 1K, KTX2 2K and 4K (tools/maps/gerbergasse/{textures.py,encode.mjs}, docs/credits/gerbergasse.md).
// The layout names them like the shared ones: wall('limeOchre', ...).
//
// Many names, few draws: the names below MIX share one material each. What differs is a colour per vertex, so ten colours of plaster are one draw call.
//   b.add/box/cyl/lathe(name, ..., { tint: [r, g, b] })          multiplies the colour of that name, 1 = unchanged
//   b.add(..., { paint: (x, y, z, nx, ny, nz) => [r, g, b, dirt] })   per vertex, world space; dirt 0..1 brings damp, moss and crumbling plaster
import * as THREE from 'three';
import { buildSurface } from '../../../../core/assets/surface.js';
import { build as buildOld } from '../arch/surface.js';
import { ktx2Loader } from '../../../../core/compressed.js';

const OWN = 'maps/gerbergasse/textures/', BUILDER_TILE = 3.5; // the builder lays unknown materials out for 3.5 m, the rest is texture.repeat
const RANGE = 2.4; // brightest tint a vertex colour can hold
const LARGE = { plaster: 2, brick: 2, rooftile: 2, fieldstone: 2, sandstone: 2, timber: 2, planks: 2, boards: 2, paint: 2, cobble: 2, paving: 2, linen: 2 }; // KTX2 files that exist, in K
// material: { set, tile in metres, kind of surface, sides }. kind: lime (damage down to the brick), stone (moss in the joints), roof, plain. Tiles are the size of the scan or a little more.
const BASE = {
  lime: { set: 'plaster', tile: 2.3, kind: 'lime' }, soft: { set: 'leather', tile: 0.8, kind: 'plain', side: THREE.DoubleSide }, cloth: { set: 'linen', tile: 1, kind: 'plain', side: THREE.DoubleSide }, stripe: { set: 'ticking', tile: 0.9, kind: 'plain', side: THREE.DoubleSide }, jute: { set: 'jute', tile: 0.42, kind: 'plain', side: THREE.DoubleSide }, glazed: { set: 'plaster', tile: 1.1, kind: 'plain' }, brickwork: { set: 'brick', tile: 1.9, kind: 'wall' }, cobble: { set: 'cobble', tile: 2.4, kind: 'stone' }, paving: { set: 'paving', tile: 2.9, kind: 'stone' },
  rooftile: { set: 'rooftile', tile: 3.4, kind: 'roof' }, fieldstone: { set: 'fieldstone', tile: 2, kind: 'wall' }, sandstone: { set: 'sandstone', tile: 1.7, kind: 'wall' }, timber: { set: 'timber', tile: 0.9, kind: 'plain' }, paint: { set: 'paint', tile: 0.9, kind: 'plain' }, planks: { set: 'planks', tile: 2, kind: 'plain' }, boards: { set: 'boards', tile: 2.2, kind: 'plain' }, quarry: { set: 'quarry', tile: 1.2, kind: 'plain' }, walltile: { set: 'walltile', tile: 1.2, kind: 'plain' },
};
// name in the layout: [material, colour (multiplies the scan), what a boot or a bullet hits]
const MIX = {
  limeOchre: ['lime', [1.8, 1.24, 0.66], 'concrete'], limeSand: ['lime', [1.8, 1.46, 0.98], 'concrete'], limeWhite: ['lime', [1.86, 1.72, 1.42], 'concrete'], limeRose: ['lime', [1.72, 1.06, 0.76], 'concrete'], limeSage: ['lime', [1.38, 1.36, 0.95], 'concrete'], limeBlue: ['lime', [1.12, 1.24, 1.16], 'concrete'],
  leather: ['soft', [0.62, 0.42, 0.25], 'fabric'], cloth: ['cloth', [1.62, 1.54, 1.36], 'fabric'], quarry: ['quarry', [0.95, 1.02, 0.95], 'concrete'], walltile: ['walltile', [1.1, 1.08, 1.02], 'concrete'], ticking: ['stripe', [1.25, 1.2, 1.1], 'fabric'], sacking: ['jute', [1.2, 1.1, 0.95], 'fabric'], clothBlue: ['cloth', [0.2, 0.36, 0.72], 'fabric'], clothRed: ['cloth', [0.95, 0.15, 0.1], 'fabric'], glaze: ['glazed', [0.13, 0.36, 0.24], 'concrete'],
  sandstone: ['sandstone', [1.42, 1.18, 0.86], 'concrete'], fieldstone: ['fieldstone', [1.25, 1.14, 0.98], 'concrete'], cobble: ['cobble', [1.32, 1.24, 1.14], 'concrete'], paving: ['paving', [1.5, 1.38, 1.22], 'concrete'], rooftile: ['rooftile', [1.62, 1.36, 1.16], 'concrete'],
  brick: ['brickwork', [1.25, 1.12, 1.02], 'concrete'], brickOld: ['brickwork', [1.0, 0.94, 0.9], 'concrete'], timber: ['timber', [0.78, 0.6, 0.46], 'wood'], planks: ['planks', [1.55, 1.38, 1.06], 'wood'], boards: ['boards', [1.24, 1.24, 0.98], 'wood'], shutter: ['paint', [0.16, 0.3, 0.2], 'wood'], paint: ['paint', [1.5, 1.42, 1.24], 'wood'],
};
// Own materials without a mix: [set, metres per tile, colour, surface, own folder]
const SETS = { earth: ['Ground103', 2.6, [1.15, 0.98, 0.8], 'dirt'], silt: ['silt', 2.4, [2.1, 1.75, 1.35], 'dirt', 1], leaf: ['plaster', 1.2, [0.42, 0.66, 0.12], 'dirt', 1] };
const PLAIN = { pane: { color: 0x141b1f, roughness: 0.12, metalness: 0.2 }, dark: { color: 0x050506, roughness: 1 }, glow: { color: 0xffe2b0, emissive: 0xffc070, emissiveIntensity: 3, roughness: 0.6 }, iron: { color: 0x26241f, roughness: 0.58, metalness: 0.55 } };
const DETAIL = /^(=(paint|sandstone|timber|soft|cloth|stripe|jute|glazed)|iron|leaf|foliage|posters|bottle|hoop|rubber|castiron|steel|brass|copper|enamelin|cheese|sausage|paint(White|Ochre|Grey)|lamp(Red|Amber)|plate|pane)$/;
/** Cell of a piece, as the middle part of a batch key. */
export const cellOf = (g, mobile) => { if (!g.boundingBox) g.computeBoundingBox(); const { min, max } = g.boundingBox, size = mobile ? 20 : 15, c = (a, b, o, n) => Math.min(n - 1, Math.max(0, Math.floor(((a + b) / 2 + o) / size))); return `m${c(min.x, max.x, 30, 60 / size)}|m${c(min.z, max.z, 22.5, mobile ? 3 : 3)}`; };
const done = new WeakSet();

export function materials(ctx) {
  const kit = ctx.map, { assets } = ctx; if (done.has(kit.materials)) return kit; done.add(kit.materials); compressed(ctx);
  const own = (tile) => (url, o = {}) => assets.texture(url.replace('textures/', OWN), { ...o, repeat: +(BUILDER_TILE / tile).toFixed(3) }), shared = {};
  for (const [name, { set, tile, kind, side }] of Object.entries(BASE)) {
    const texture = own(tile), def = { set, tile, metalness: 0 }, under = kind === 'lime' && (([color, normal]) => ({ color, normal }))(['color', 'normal'].map((f) => assets.texture(`${OWN}brick/${f}.webp`, { srgb: f === 'color', repeat: +(BUILDER_TILE / BASE.brickwork.tile).toFixed(3) })));
    const m = ctx.mobile ? assets.hooks?.call?.('materials', 'build', name, def, { ...assets, texture }) ?? buildSurface(name, def, { texture }) : buildOld({ set, kind, texture, under, ratio: tile / BASE.brickwork.tile, detail: ctx.tier?.detail !== false });
    if (ctx.mobile && /^(soft|cloth|stripe|jute|boards|paint|planks|timber|glazed|rooftile)$/.test(name)) m.normalMap = null; // phone: saves 12 MB, the grain is in the colour
    m.name = `alt ${name}`; m.vertexColors = true; m.color.setScalar(RANGE); if (side) m.side = side; shared[name] = m; kit.materials.set(`=${name}`, m, 'concrete');
  }
  // ctx.map.material(name) is for own meshes, which have no colour per vertex: the same surface with the colour in the material.
  const single = new Map(), known = kit.material; for (const [name, [base, , surface]] of Object.entries(MIX)) kit.materials.set(name, shared[base], surface);
  kit.material = (name) => { const mix = MIX[name]; if (!mix) return known(name); if (!single.has(name)) { const from = shared[mix[0]], m = from.clone(); Object.assign(m, { name: `alt ${name}`, vertexColors: false, onBeforeCompile: from.onBeforeCompile, customProgramCacheKey: from.customProgramCacheKey }); m.color.setRGB(...mix[1]); single.set(name, m); } return single.get(name); };
  for (const [name, [set, tile, color, surface, mine]] of Object.entries(SETS)) {
    const texture = mine ? own(tile) : (url, o = {}) => assets.texture(url, { ...o, repeat: +(BUILDER_TILE / tile).toFixed(3) }), def = { set, tile, metalness: 0 }, m = assets.hooks?.call?.('materials', 'build', name, def, { ...assets, texture }) ?? buildSurface(name, def, { texture });
    m.color.setRGB(...color); m.name = name; if (name === 'leaf') m.side = THREE.DoubleSide; if (ctx.mobile && mine) m.normalMap = null; assets.hooks?.call?.('materials', 'finish', m, name, def); kit.materials.set(name, m, surface);
  }
  for (const [name, o] of Object.entries(PLAIN)) { const m = new THREE.MeshStandardMaterial(o); m.name = name; kit.materials.set(name, m, name === 'pane' ? 'glass' : name === 'iron' ? 'metal' : 'concrete'); }
  // Window glass: a thin film of sky over whatever lies behind it. On a phone the dark pane does the same job without blending.
  const glass = ctx.mobile ? kit.material('pane') : new THREE.MeshStandardMaterial({ color: 0xb8c4c8, metalness: 0.9, roughness: 0.07, transparent: true, opacity: 0.32, depthWrite: false }); if (!ctx.mobile) glass.name = 'window glass'; kit.materials.set('glazing', glass, 'glass');
  if (kit.builder) kit.builder = frugal(kit.builder, ctx.mobile); return kit;
}

/** 2K and 4K pictures of this map as KTX2, 1 byte per pixel on the card. The library tries them first and falls back to WebP by itself. */
function compressed(ctx) {
  const library = ctx.assets?.library; if (!library || ctx.mobile) return; const { files } = library.manifest; if (!files) return;
  for (const [set, k] of Object.entries(LARGE)) for (const map of ['color', 'normal', 'orm']) { const f = `${OWN}${set}/${map}`; files[f] = [[`${f}.webp`, 1024], [`${f}.2k.ktx2`, 2048], ...(k > 2 && map !== 'orm' ? [[`${f}.4k.ktx2`, 4096]] : [])]; }
  const { ktx2 } = library, plain = ktx2.loadAsync.bind(ktx2); ktx2.loadAsync = (url, progress) => (url.includes(OWN) ? ktx2Loader(ctx.renderer).loadAsync(url, progress) : plain(url, progress));
}

/** Normals in 4 (phone) or 8 bytes instead of 12: a fifth less memory for the walls and props. */
function pack(g, mobile) { const n = g.attributes.normal, F = mobile ? 127 : 32767; if (n.itemSize !== 3) return; const a = new (mobile ? Int8Array : Int16Array)(n.count * 4); for (let i = 0; i < n.count; i++) { a[i * 4] = Math.round(n.getX(i) * F); a[i * 4 + 1] = Math.round(n.getY(i) * F); a[i * 4 + 2] = Math.round(n.getZ(i) * F); } g.setAttribute('normal', new THREE.BufferAttribute(a, 4, true)); if (mobile) share(g); }
/** Phone: two triangles in a row that form a quad share their corners, a third fewer points. */
function share(g) {
  if (g.index) return; const A = Object.values(g.attributes), n = A[0].count, index = new Uint32Array(n), keep = [], same = (i, j) => A.every((t) => { for (let k = 0; k < t.itemSize; k++) if (t.array[i * t.itemSize + k] !== t.array[j * t.itemSize + k]) return false; return true; });
  for (let i = 0; i < n; i++) { let at = -1; if (i % 6 > 2) for (let j = i - i % 6, e = j + 3; j < e && at < 0; j++) if (same(i, j)) at = index[j]; if (at < 0) { at = keep.length; keep.push(i); } index[i] = at; }
  for (const [name, t] of Object.entries(g.attributes)) { const S = t.itemSize, out = new t.array.constructor(keep.length * S); for (let i = 0; i < keep.length; i++) for (let k = 0; k < S; k++) out[i * S + k] = t.array[keep[i] * S + k]; g.setAttribute(name, new THREE.BufferAttribute(out, S, t.normalized)); }
  g.setIndex(new THREE.BufferAttribute(index, 1));
}

// The builder of this map. Names of MIX become their shared material plus a colour per vertex. The houses reach a little over the edge of the map: without the four quarters
// every material would get extra 30 m cells out there. On a phone edges stay square and one batch carries both the pieces with and without a shadow.
const frugal = (make, mobile) => () => {
  const b = make(), { add, box, result } = b, mats = b.materials;
  b.add = (name, geo, o = {}) => {
    const mix = MIX[name]; if (!mix) return add.call(b, name, geo, o);
    const g = add.call(b, `=${mix[0]}`, geo, { ...o, surface: o.surface ?? mats.surface(name) }), n = g.attributes.position.count, c = new Uint8Array(n * 4), { position: p, normal: q } = g.attributes, t = o.tint ?? [1, 1, 1], put = (v) => Math.max(0, Math.min(255, Math.round(v * 255 / RANGE)));
    if (o.paint) for (let i = 0; i < n; i++) { const [r, s, u, dirt = 0] = o.paint(p.getX(i), p.getY(i), p.getZ(i), q.getX(i), q.getY(i), q.getZ(i)); c[i * 4] = put(mix[1][0] * t[0] * r); c[i * 4 + 1] = put(mix[1][1] * t[1] * s); c[i * 4 + 2] = put(mix[1][2] * t[2] * u); c[i * 4 + 3] = Math.max(0, Math.min(255, dirt * 255)); }
    else { const v = [put(mix[1][0] * t[0]), put(mix[1][1] * t[1]), put(mix[1][2] * t[2]), (t[3] ?? 0) * 255]; for (let i = 0; i < n; i++) c.set(v, i * 4); }
    g.setAttribute('color', new THREE.BufferAttribute(c, 4, true)); g.userData = {};
    // A light twin without chamfers for the far view. Whole cells change between both versions (dress/seen.js), so twins only exist where they save a lot.
    if (!mobile && !o.paint && o.uv === false && geo.userData.lo && !(o.matrix?.determinant() < 0)) { const f = geo.userData.lo(), k = f.attributes.position.count, e = new Uint8Array(k * 4); if (o.matrix) f.applyMatrix4(o.matrix); for (let i = 0; i < k; i++) e.set([c[0], c[1], c[2], c[3]], i * 4); f.setAttribute('color', new THREE.BufferAttribute(e, 4, true)); g.userData.far = f; }
    return g;
  };
  if (mobile) b.box = (mat, x, y, z, w, h, d, o) => box.call(b, mat, x, y, z, w, h, d, { ...o, bevel: 0 });
  // Details go into cells of their own ("m<column>|m<row>"), which dress/seen.js hides where walls stand in front of them; walls and floors stay in four quarters.
  b.result = (extra) => { const all = new Map(); for (const [key, list] of b.batches) { const [mat, x, z, cast] = key.split('|'), put = (k, g) => { if (!all.has(k)) all.set(k, []); all.get(k).push(...g); }; if (DETAIL.test(mat) || (!mobile && mat === '=rooftile')) for (const g of list) put(`${mat}|${cellOf(g, mobile)}|1`, [g]); else put(`${mat}|${x < 0 ? -1 : 0}|${z < 0 ? -1 : 0}|${mobile ? 1 : cast}`, list); } for (const [key, list] of [...all]) { if (mobile || key[0] !== '=' || !DETAIL.test(key.split('|')[0])) continue; const n = (l) => l.reduce((t, g) => t + g.attributes.position.count, 0), far = list.map((g) => g.userData.far ?? g), saved = n(list) - n(far); if (saved > 5000 && saved > n(list) * 0.35) { const mat = key.split('|')[0]; mats.set(`${mat}.far`, mats.get(mat), 'wood'); all.set(key.replace('|', '.far|'), far); } }
    const packed = new Set(); for (const list of all.values()) for (const g of list) if (!packed.has(g)) { packed.add(g); pack(g, mobile); }
    b.batches = all; return result.call(b, extra); };
  return b;
};
