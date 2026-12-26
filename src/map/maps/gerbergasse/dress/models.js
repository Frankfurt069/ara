// The scanned props of the quarter (public/maps/gerbergasse/props, made by tools/maps/gerbergasse/models.py and models.mjs): one GLB with a node per object, one common atlas.
// They go through the builder of the map like every other piece, so a hundred objects cost a few draws. Materials: props and props2 (upper and lower half of the atlas), green (plants with holes).
import * as THREE from 'three';
import { cellOf } from '../blockout/materials.js';
import { ktx2Loader } from '../../../../core/compressed.js';
const DIR = 'maps/gerbergasse/props/', BASE = import.meta.env?.BASE_URL ?? '/', NAMES = ['props', 'props2', 'green'];
const SPARE = /^(goblet|bowl|trash|broom|spade|basket2?)$/; // small things a phone leaves out
const cache = new WeakMap();
/** Resolves to { put(b, name, matrix, tint), has(name) }. The pictures follow later, nothing waits for them. */
export function models(ctx) { const key = ctx.map.materials; if (!cache.has(key)) cache.set(key, load(ctx)); return cache.get(key); }

async function load(ctx) {
  const kit = ctx.map, forms = new Map(), light = new Map(), read = (scene, into) => { scene.updateMatrixWorld(true); scene.traverse((o) => { if (o.isMesh) { const name = o.name || o.parent.name; into.set(name.replace(/^([a-z]+\d?)(\d)$/, (s, a, n) => (/^(fern|flowers|grass|nettles|weeds)$/.test(a) ? `${a}.${n}` : s)), split(o)); } }); };
  const [scene, far] = await Promise.all([kit.model(`${DIR}props.glb`), kit.model(`${DIR}props.lo.glb`)]); if (!scene) return { put: () => false, has: () => false, flush() {} }; read(scene, forms); if (far) read(far, light);
  for (const name of NAMES) kit.materials.set(name, surface(ctx, name), name === 'green' ? 'dirt' : 'wood'); for (const name of ['props', 'props2']) kit.materials.set(`${name}.far`, kit.materials.get(name), 'wood');
  let core = null, fine = kit.builder(); const cells = new WeakMap(), foot = new THREE.BufferGeometry(); // both versions of an object share the cell of its foot, else one could be hidden while the other is not there
  foot.setAttribute('position', new THREE.Float32BufferAttribute(9, 3));
  return {
    /** Adds the batches of all models placed so far to `out`. */
    flush(out) {
      const all = new Map(); for (const [key, list] of fine.batches) for (const g of list) { const mat = key.split('|')[0], k = `${mat}|${cells.get(g) ?? cellOf(g, ctx.mobile)}|${mat === 'green' ? 0 : 1}`; if (!all.has(k)) all.set(k, []); all.get(k).push(g); }
      for (const [k, list] of all) out.set(k, list); fine = kit.builder();
    },
    has: (name) => forms.has(name), names: () => [...forms.keys()],
    // Two versions lie at the same place: the full one near the eye, `.far` with a third of the triangles beyond (dress/seen.js). Phones only get the light one.
    put(b, name, matrix, tint = [1, 1, 1], o = {}) {
      const list = forms.get(name), lo = light.get(name); if (!list) return false; if (name === 'barrel') b.add('timber', (core ??= inside(lo ?? list)), { collide: false, matrix, shadow: false, tint: [0.8, 0.62, 0.45] }); if (ctx.mobile) return SPARE.test(name) || place(lo ?? list, matrix, tint, o); if (lo) place(lo.map(([mat, geo]) => [`${mat}.far`, geo]), matrix, tint, o); return place(list, matrix, tint, o);
    },
  };
  function place(list, matrix, tint, o) {
      const e = matrix.elements, f = foot.attributes.position; for (let i = 0; i < 3; i++) f.setXYZ(i, e[12], e[13], e[14]); foot.boundingBox = foot.boundingSphere = null; const cell = cellOf(foot, ctx.mobile);
      for (const [mat, geo] of list) { const g = fine.add(mat, geo, { collide: false, uv: false, matrix, ...o }); cells.set(g, cell); const n = g.attributes.position.count, c = new Uint8Array(n * 4), v = [...tint.map((x) => Math.max(0, Math.min(255, Math.round(x * 127)))), 255]; for (let i = 0; i < n; i++) c.set(v, i * 4); g.setAttribute('color', new THREE.BufferAttribute(c, 4, true)); }
      return true;
  }
}

/** The light barrel has small cracks between its staves: a plain body just inside keeps the light from shining through. */
function inside(list) { const box = new THREE.Box3(); for (const [, g] of list) { g.computeBoundingBox(); box.union(g.boundingBox); } const h = box.max.y - box.min.y, r = Math.min(box.max.x - box.min.x, box.max.z - box.min.z) / 2, y = box.min.y, g = new THREE.LatheGeometry([[0, 0.04], [0.74, 0.04], [0.88, 0.28], [0.92, 0.5], [0.88, 0.72], [0.74, 0.93], [0, 0.93]].map(([k, v]) => new THREE.Vector2(k * r, y + v * h)), 10); g.translate((box.min.x + box.max.x) / 2, 0, (box.min.z + box.max.z) / 2); return g; }

/** Plain float triangles in metres, cut into the halves of the atlas. */
function split(mesh) {
  const src = mesh.geometry, idx = src.index, p = src.attributes.position, q = src.attributes.normal, t = src.attributes.uv, m = mesh.matrixWorld, nm = new THREE.Matrix3().getNormalMatrix(m), out = {}, green = mesh.material.name === 'green', v = new THREE.Vector3(), count = idx?.count ?? p.count, at = (i) => (idx ? idx.getX(i) : i);
  for (let i = 0; i < count; i += 3) {
    const low = !green && (t.getY(at(i)) + t.getY(at(i + 1)) + t.getY(at(i + 2))) / 3 > 0.5, o = (out[green ? 'green' : low ? 'props2' : 'props'] ??= { p: [], n: [], u: [] });
    for (let k = i; k < i + 3; k++) { const j = at(k); v.fromBufferAttribute(p, j).applyMatrix4(m); o.p.push(v.x, v.y, v.z); v.fromBufferAttribute(q, j).applyMatrix3(nm); const l = v.length(); if (l > 1e-5) v.multiplyScalar(1 / l); else v.set(0, 1, 0); o.n.push(v.x, v.y, v.z); o.u.push(t.getX(j), green ? t.getY(j) : t.getY(j) * 2 - (low ? 1 : 0)); }
  }
  return Object.entries(out).map(([mat, o]) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(o.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(o.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(o.u, 2)); return [mat, g]; });
}

function surface(ctx, name) {
  const green = name === 'green', m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: green ? 0 : 1, vertexColors: true }); m.name = `alt ${name}`; m.color.setScalar(255 / 127); if (green) { m.alphaTest = 0.45; m.side = THREE.DoubleSide; } if (!ctx.renderer) return m;
  // 1 x 1 pictures until the real ones are there: the shader stays the same and nothing flashes white.
  const dot = (r, g, b, srgb) => { const t = new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; }, plain = !!ctx.mobile;
  m.map = dot(96, 78, 60, true); m.roughnessMap = m.metalnessMap = dot(255, 200, 0); if (!plain) { m.aoMap = m.roughnessMap; m.normalMap = dot(128, 128, 255); }
  const set = async (map, use) => {
    const file = `${DIR}${name}.${map}`; let t; if (!plain) try { t = await ktx2Loader(ctx.renderer).loadAsync(`${BASE}${file}.ktx2`); } catch (e) { console.warn(`[map] ${file}: ${e?.message ?? e}`); }
    if (!t) { t = await new THREE.TextureLoader().loadAsync(`${BASE}${file}.webp`); t.flipY = false; } if (map === 'color') t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = plain ? 2 : 8; t.name = file; t.needsUpdate = true; use(t);
  };
  const jobs = [set('color', (t) => { m.map = t; }), set('orm', (t) => { m.roughnessMap = m.metalnessMap = t; if (!plain) m.aoMap = t; })]; if (!plain) jobs.push(set('normal', (t) => { m.normalMap = t; })); for (const j of jobs) j.catch((e) => console.warn(`[map] picture of ${name}: ${e?.message ?? e}`)); return m;
}
