// What only the Kontor uses on top of src/map/salzwerk: white tiles, clear glass, mirror, the printed papers. And a bench whose small things are left out of sight (not drawn) when the player is far away.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { weathered, vec4 } from '../../maps/hallenbad/surface/shader.js';
import { worn } from '../../maps/hallenbad/surface/sheet.js';
import { materials, pose } from '../../salzwerk/shapes.js';
import papers from './papers.json';
const PAPERS = 'maps/salzwerk/kontor/papers', lin = (hex) => { const c = new THREE.Color(hex); return new THREE.Vector3(c.r, c.g, c.b); }, known = new WeakSet();

export function finishes(ctx) {
  const kit = materials(ctx), { assets } = ctx; if (known.has(kit.materials)) return; known.add(kit.materials);
  if (assets.library?.manifest) assets.library.manifest.files[PAPERS] = [[`${PAPERS}.webp`, 1024], [`${PAPERS}.2k.ktx2`, 2048]];
  const define = (name, tile, surface, make) => kit.materials.define(name, () => { const m = make(); m.name = name; m.userData.tile = tile; return m; }, { tile, surface });
  // tiles of 15 cm: the picture of the Hallenbad, a little warmer. tint, share of lost tiles, where broken ones begin
  for (const [name, tint, joint, miss, sound, dust] of [['koTile', 0xeeeadc, 1, 0.1, 0.62, 0.5], ['koTileFloor', 0x8a5236, 0.7, 0.05, 0.56, 0.45]]) define(name, 2.4, 'concrete', () => {
    const get = (k, o) => assets.texture(`maps/hallenbad/textures/tile/${k}.webp`, o), set = { map: get('color', { srgb: true }), normalMap: get('normal'), roughnessMap: get('orm') };
    if (ctx.mobile) { const m = new THREE.MeshStandardMaterial({ map: set.map, color: tint, roughness: 0.6 }); return m; }
    return weathered(new THREE.MeshStandardMaterial({ ...set, roughness: 1, metalness: 0 }), 'tiled', { uLeaks: Array.from({ length: 12 }, () => vec4(0, 0, 0.01, -99)), uDirt: lin(0x8c7a5c), uTint: lin(tint), uJoint: joint, uGrid: vec4(16, 0.21, 150, 1.2), uWear: vec4(miss, sound, 0.8, dust), tBed: assets.texture('maps/hallenbad/textures/screed/color.webp', { srgb: true }) });
  });
  define('koGlass', 1, 'glass', () => new THREE.MeshStandardMaterial({ color: 0xb9cbc2, roughness: 0.06, metalness: 0, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide }));
  define('koBrownGlass', 1, 'glass', () => new THREE.MeshStandardMaterial({ color: 0x3a1c0a, roughness: 0.12, metalness: 0 }));
  define('koMirror', 1, 'glass', () => new THREE.MeshStandardMaterial({ color: 0x9aa3a0, roughness: 0.14, metalness: 1 }));
  define('koEnamel', 1, 'metal', () => new THREE.MeshStandardMaterial({ color: 0xdedacb, roughness: 0.2, metalness: 0 }));
  define('koTeal', 1, 'fabric', () => new THREE.MeshStandardMaterial({ color: 0x2f5b57, roughness: 0.94, metalness: 0 }));
  define('koPapers', 1, 'fabric', () => new THREE.MeshStandardMaterial({ map: assets.texture(`${PAPERS}.webp`, { srgb: true }), color: 0xd6d0c2, roughness: 0.92, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
}

/** Printed sheets, all in one mesh. put(name, matrix or frame place, width, { curl }) lays a sheet with its face to +y (lying) or +z (hanging). */
export function sheets(ctx) {
  const pos = [], nor = [], uv = [], v = new THREE.Vector3(), rnd = ctx.map.random('papers'), S = papers.size, base = new THREE.Matrix4();
  const put = (name, M, w, { curl = 0, up = true, h } = {}) => {
    const [px, py, pw, ph] = papers.cells[name], H = h ?? (w * ph) / pw, n = curl && !ctx.mobile ? 4 : 1, q = [rnd(-1, 1), rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)], lift = (s, t) => curl * ((q[0] * s * s + q[1] * t * t + q[2] * s * t) * 0.6 + Math.max(0, q[3] * s + 0.3 * t) ** 2 + 0.6), P = [], g = new THREE.BufferGeometry(), p = [], u = [];
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const s = i / n - 0.5, t = j / n - 0.5; P.push([[s * w, t * H, lift(s * 2, t * 2)], [(px + 1 + (pw - 2) * (i / n)) / S, 1 - (py + ph - 1 - (ph - 2) * (j / n)) / S]]); }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i; for (const k of [a, a + 1, a + n + 2, a, a + n + 2, a + n + 1]) { p.push(...P[k][0]); u.push(...P[k][1]); } }
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); if (up) g.rotateX(-Math.PI / 2); g.applyMatrix4(M); g.computeVertexNormals(); pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); uv.push(...u);
  };
  return {
    size: (name, w) => [w, (w * papers.cells[name][3]) / papers.cells[name][2]],
    lay(name, f, x, y, z, turn, w = 0.21, o = {}) { put(name, base.multiplyMatrices(f.matrix ?? new THREE.Matrix4(), pose(x, y + 0.0015, z, 0, turn, 0)), w, o); },
    hang(name, f, x, y, z, w = 0.21, o = {}) { put(name, base.multiplyMatrices(f.matrix ?? new THREE.Matrix4(), pose(x, y, z + 0.0015, o.tilt ?? 0, o.turn ?? 0, o.roll ?? 0)), w, { ...o, up: false }); },
    mesh() { const g = new THREE.BufferGeometry(); for (const [k, a, i] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, i)); const m = new THREE.Mesh(g, ctx.map.material('koPapers')); m.name = 'kontor papers'; m.receiveShadow = true; m.matrixAutoUpdate = false; return m; },
  };
}

// ---------------------------------------------------------------- few draw calls: one mesh per material and floor, and two shared materials
// koPalette: everything without a picture (metals, rubber, paper, enamel); its uv points into a strip of colours. koEnamels: all coats of worn paint, the colour comes from the vertices.
const FLAT = ['swSteel', 'swAlu', 'swBrass', 'swRubber', 'swBakelite', 'swPlastic', 'swPaper', 'swDial', 'swShadow', 'swFabric', 'swLampOff', 'koEnamel', 'koTeal', 'koBrownGlass', 'koMirror'], COATS = { swTeal: 0x3f8783, swOchre: 0xc48a34, swRed: 0x98291d, swWhite: 0xe2e0d4, swGrey: 0x8a9088, swGreen: 0x4f6b57, swCream: 0xd3c6a0, swBlack: 0x23262a, swBlue: 0x33506b };
const CAST = new Set(['koEnamels', 'swOak', 'swVeneer', 'swTimber', 'swPly', 'swCarton', 'swCeil', 'swPanel', 'swOffice', 'swOfficeOchre', 'swPlaster', 'swWallpaper', 'koTile', 'swCanvas', 'swLeather']);
function shared(ctx) {
  const kit = ctx.map.materials, plain = !!ctx.mobile, names = plain ? [...FLAT, ...Object.keys(COATS)] : FLAT, n = 32, color = new Uint8Array(n * 4).fill(255), orm = new Uint8Array(n * 4).fill(255), c = new THREE.Color();
  names.forEach((name, i) => { const m = COATS[name] ? { color: c.set(COATS[name]), roughness: 0.55, metalness: 0 } : kit.get(name), q = m.color.clone().convertLinearToSRGB(); color.set([q.r, q.g, q.b].map((v) => Math.round(Math.min(1, v) * 255)), i * 4); orm.set([255, Math.round(m.roughness * 255), Math.round(m.metalness * 255)], i * 4); });
  const strip = (data, space) => { const t = new THREE.DataTexture(data, n, 1); t.magFilter = t.minFilter = THREE.NearestFilter; t.colorSpace = space; t.needsUpdate = true; return t; }, o = strip(orm, THREE.NoColorSpace);
  kit.define('koPalette', () => { const m = new THREE.MeshStandardMaterial({ map: strip(color, THREE.SRGBColorSpace), roughnessMap: o, metalnessMap: o, roughness: 1, metalness: 1 }); m.name = 'koPalette'; return m; }, { surface: 'metal' });
  kit.define('koEnamels', () => {
    const get = (k, q) => ctx.assets.texture(`maps/hallenbad/textures/paint/${k}.webp`, q), m = worn(new THREE.MeshStandardMaterial({ map: get('color', { srgb: true }), normalMap: get('normal'), roughnessMap: get('orm'), roughness: 0.6, metalness: 0, vertexColors: true }), 0.6), before = m.onBeforeCompile; m.name = 'koEnamels';
    // the colour of the coat has to be known before the rust is laid over it; fewer scratches than on machines
    m.onBeforeCompile = (s, r) => { before(s, r); s.fragmentShader = s.fragmentShader.replace('float pl = dot(', 'diffuseColor.rgb *= vColor.rgb;\nfloat pl = dot(').replace('#include <color_fragment>', '').replace('scratch * .45);', 'scratch * .12);'); }; m.customProgramCacheKey = () => 'kontor-enamels'; return m;
  }, { surface: 'metal' });
  return new Map(names.map((name, i) => [name, (i + 0.5) / n]));
}
const strips = new WeakMap();
/** [[mesh of the ground floor ...], [mesh of the upper floor ...]] out of everything a bench has collected. `split`: height between the floors. */
export function meshesOf(ctx, b, name, split) {
  const kit = ctx.map.materials; if (!strips.has(kit)) strips.set(kit, shared(ctx)); const strip = strips.get(kit), all = [new Map(), new Map()], c = new THREE.Color();
  for (const [key, list] of b.batches) { const mat = key.split('|')[0], u = strip.get(mat), coat = COATS[mat], to = u !== undefined ? 'koPalette' : coat !== undefined ? 'koEnamels' : mat; for (const g of list) {
    const n = g.attributes.position.count; if (u !== undefined) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2).map((_, i) => (i % 2 ? 0.5 : u)), 2)); else if (coat !== undefined) { c.set(coat); const a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); }
    const at = all[(g.boundingBox.min.y + g.boundingBox.max.y) / 2 > split ? 1 : 0]; if (!at.has(to)) at.set(to, []); at.get(to).push(g); } }
  return all.map((floor, i) => [...floor].map(([mat, list]) => { const m = new THREE.Mesh(mergeGeometries(list), ctx.map.material(mat)); m.geometry.userData = { pieces: list.map((x) => x.attributes.position.count) }; m.name = `${name} ${i} ${mat}`; m.castShadow = CAST.has(mat); m.receiveShadow = true; m.matrixAutoUpdate = false; if (m.material.transparent) m.renderOrder = 2; return m; }));
}
