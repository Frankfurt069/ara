import * as THREE from 'three';
import { buildWeapon, finishOf, CATEGORIES } from '../../weapons/attachments/index.js';
// Weapon models for the loadout. Each one is a clone that shares geometry and materials with the first-person model, so it costs no extra texture memory.
const MAPS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap'], REST = { ads: 0, sight: null, on: false };

export function createModels(ctx) {
  const cache = new Map();
  /** The same assembly as in the hand: sockets, finish and attachments come from src/weapons/attachments. view 'third' is the light version for the rack. */
  async function build(id, view = 'menu') {
    const saved = ctx.settings.loadout, w = await buildWeapon(ctx, id, { attachments: saved?.attachments?.[id], finish: finishOf(ctx.settings, id), view }), root = w.root;
    root.traverse((o) => { if (o.isMesh) { o.frustumCulled = false; for (const m of [o.material].flat()) for (const k of MAPS) if (m?.[k]) m[k].anisotropy = Math.max(m[k].anisotropy, 8); } });
    const box = boundsOf(root), size = box.getSize(new THREE.Vector3()), center = box.getCenter(new THREE.Vector3()), at = {}, read = (kind) => { const v = w.anchor(kind); (at[kind] ??= new THREE.Vector3()).copy(v ?? center); };
    const places = () => { for (const k in CATEGORIES) read(k); boundsOf(root).getSize(size); boundsOf(root).getCenter(center); root.position.copy(center).negate(); };
    const model = { id, root, weapon: w, placeholder: w.placeholder, box, size, center, anchors: at, equip(list) { const p = w.equip(list); places(); return p.then(places).catch((e) => console.warn('[loadout] attachments', e)); }, anchor: (a, kind) => at[kind] ?? center, update(dt) { w.update(dt, REST); } };
    const pivot = new THREE.Group(); pivot.add(root); model.pivot = pivot; model.dispose = () => {}; places(); return model;
  }
  return { get: (id) => { if (!cache.has(id)) { const p = build(id); cache.set(id, p); p.then((m) => m.placeholder && cache.delete(id), () => cache.delete(id)); } return cache.get(id); }, shape: (id) => cache.get(id) ?? build(id, 'third') };
}
/** Box of the visible meshes only, in the space of the model root. */
function boundsOf(root) {
  const box = new THREE.Box3(), b = new THREE.Box3(), back = new THREE.Matrix4(), m = new THREE.Matrix4(); root.updateWorldMatrix(true, true); back.copy(root.matrixWorld).invert();
  const walk = (o) => { if (!o.visible) return; if (o.isMesh) { o.geometry.boundingBox ?? o.geometry.computeBoundingBox(); box.union(b.copy(o.geometry.boundingBox).applyMatrix4(m.multiplyMatrices(back, o.matrixWorld))); } o.children.forEach(walk); }; walk(root); return box;
}
