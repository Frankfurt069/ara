import * as THREE from 'three';
// Weapon models for the loadout. Each one is a clone that shares geometry and materials with the first-person model, so it costs no extra texture memory.
const BASE = import.meta.env.BASE_URL, MAPS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap'];
const plain = new URLSearchParams(location.search).has('nomodels');

export function createModels(ctx) {
  const cache = new Map();
  /** Resolves to the source object and says whether it is only a stand-in. */
  async function source(id) {
    const rig = ctx.weapons?.rig;
    if (rig?.load) try { await rig.load(id); const m = rig.models.get(id); if (m) return { root: m.root, placeholder: m.placeholder }; } catch (e) { console.warn('[loadout] weapon rig', e); }
    const urls = ctx.settings.quality === 'ultra' ? [`${id}.glb`] : [`${id}.2k.glb`, `${id}.glb`];
    if (!plain) for (const u of urls) try { return { root: await gltf(`models/weapons/${u}`), placeholder: false }; } catch { /* not made yet */ }
    const [{ buildPlaceholder }, { WEAPONS }] = await Promise.all([import('../../weapons/placeholder.js'), import('../../weapons/data.js')]);
    return { root: buildPlaceholder(WEAPONS[id], ctx.assets), placeholder: true };
  }
  async function gltf(url) {
    if (ctx.assets?.gltf) return (await ctx.assets.gltf(url)).scene;
    const [{ GLTFLoader }, { MeshoptDecoder }] = await Promise.all([import('three/examples/jsm/loaders/GLTFLoader.js'), import('three/examples/jsm/libs/meshopt_decoder.module.js')]);
    return (await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(BASE + url)).scene;
  }
  async function build(id) {
    const { root: from, placeholder } = await source(id), root = from.clone(true), a = [], b = []; from.traverse((o) => a.push(o)); root.traverse((o) => b.push(o));
    root.visible = true; root.position.set(0, 0, 0); root.quaternion.identity(); root.scale.setScalar(1);
    b.forEach((o, i) => { // the first-person view may be in the middle of a reload: go back to the rest pose
      const rest = a[i].userData.rest; if (rest?.pos?.isVector3) { o.position.copy(rest.pos); o.quaternion.copy(rest.quat); o.scale.copy(rest.scale); }
      if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; for (const m of [o.material].flat()) for (const k of MAPS) if (m[k]) m[k].anisotropy = Math.max(m[k].anisotropy, 8); }
    });
    const { WEAPONS } = await import('../../weapons/data.js'), fallback = WEAPONS[id].nodes ?? {}, parts = {}, attachments = []; for (const o of b) { if (o.name.startsWith('att_')) attachments.push(o); else if (o.name && !parts[o.name]) parts[o.name] = o; }
    const node = (name) => { const v = new THREE.Vector3(); if (parts[name]) return parts[name].getWorldPosition(v); return fallback[name] ? v.fromArray(fallback[name]) : null; };
    root.updateWorldMatrix(true, true); for (const o of attachments) o.visible = false;
    const box = boundsOf(root), size = box.getSize(new THREE.Vector3()), center = box.getCenter(new THREE.Vector3()), at = {}, middle = (o) => { const bb = boundsOf(o); return bb.isEmpty() ? null : bb.getCenter(new THREE.Vector3()); };
    const muzzle = node('muzzle') ?? new THREE.Vector3(0, center.y, box.min.z), left = node('hand_l') ?? center.clone(); at.muzzle = muzzle; at.barrel = muzzle.clone().lerp(new THREE.Vector3(0, muzzle.y, left.z), 0.55); at.under = left;
    at.magazine = (parts.magazine && middle(parts.magazine)) ?? node('magazine') ?? center.clone(); at.trigger = node('trigger') ?? new THREE.Vector3();
    const model = { id, root, placeholder, box, size, center, anchors: at, has: new Set(attachments.map((o) => o.name.slice(4))),
      equip(list) { for (const o of attachments) o.visible = list.includes(o.name.slice(4)); }, anchor(a, kind) { const o = attachments.find((x) => x.name === 'att_' + a); return (o && middle(o)) ?? at[kind] ?? center; } };
    root.position.copy(center).negate(); const pivot = new THREE.Group(); pivot.add(root); model.pivot = pivot; return model;
  }
  return { get: (id) => { if (!cache.has(id)) { const p = build(id); cache.set(id, p); p.catch(() => cache.delete(id)); } return cache.get(id); }, forget: () => cache.clear() };
}
/** Box of the visible meshes only, in the space of the model root. */
function boundsOf(root) {
  const box = new THREE.Box3(), b = new THREE.Box3(); root.updateWorldMatrix(true, true);
  const walk = (o) => { if (!o.visible) return; if (o.isMesh) { o.geometry.boundingBox ?? o.geometry.computeBoundingBox(); box.union(b.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld)); } o.children.forEach(walk); }; walk(root); return box;
}
