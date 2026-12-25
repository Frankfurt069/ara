// Loads the skinned parts once and hands out instances: geometry and materials are shared, only the bones are per soldier.
import * as THREE from 'three';
import { BASE_PARTS, SLOTS, variant } from './variants.js';
const DIR = 'models/characters/';

export function createLibrary({ ctx, materials }) {
  const parts = new Map();
  async function readPart(file) {
    const g = await ctx.assets.gltf(`${DIR}${file}.glb`), meshes = []; let rootBone = null;
    g.scene.updateMatrixWorld(true);
    g.scene.traverse((o) => { if (o.isBone && !o.parent.isBone) rootBone ??= o; if (o.isSkinnedMesh) meshes.push(o); });
    if (!meshes.length) throw new Error(`${file}: no skinned mesh`);
    const suffix = file.slice(file.indexOf('_') + 1), out = [];
    for (const m of meshes) {
      const slot = m.material.name.replace(/\.\d+$/, ''), set = `${slot}_${suffix}`;
      m.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.95, 0), 1.5);
      out.push({ name: m.name, slot, geometry: m.geometry, material: await materials.get(slot, set), bones: m.skeleton.bones.map((b) => b.name), inverses: m.skeleton.boneInverses });
    }
    return { file, rootBone, meshes: out };
  }
  const part = (file) => { if (!parts.has(file)) parts.set(file, readPart(file).catch((e) => { console.info(`[characters] part ${file} not available: ${e.message}`); return null; })); return parts.get(file); };
  const ready = new Map();
  /** Resolves a variant to loaded parts, with the "a" part as the fallback of every slot. */
  async function prepare(id) {
    const v = variant(id); if (ready.has(v.id)) return ready.get(v.id);
    const list = (await Promise.all(SLOTS.map(async (s) => { const f = v.parts[s]; if (!f) return null; const p = (await part(f)) ?? (BASE_PARTS[s] && f !== BASE_PARTS[s] ? await part(BASE_PARTS[s]) : null); return p && { slot: s, ...p }; }))).filter(Boolean);
    const kit = { variant: v, parts: list, rootBone: list.find((p) => p.slot === 'body')?.rootBone }; if (!kit.rootBone) throw new Error('characters: body part missing');
    ready.set(v.id, kit); return kit;
  }
  /** Fresh bones plus one SkinnedMesh per part mesh, added to `model`. */
  function instantiate(kit, model) {
    const root = kit.rootBone.clone(true), byName = {}, skeletons = [], meshes = []; root.traverse((b) => { byName[b.name] = b; }); model.add(root);
    for (const p of kit.parts) for (const m of p.meshes) {
      const bones = m.bones.map((n) => byName[n] ?? byName.pelvis);
      // Gear fitted to another body keeps its own bind matrices, parts of the same body share one skeleton and one bone texture.
      let sk = skeletons.find((s) => s.bones.length === bones.length && s.bones.every((b, i) => b === bones[i]) && s.boneInverses.every((x, i) => x.elements.every((e, j) => Math.abs(e - m.inverses[i].elements[j]) < 1e-4)));
      if (!sk) { sk = new THREE.Skeleton(bones, m.inverses); skeletons.push(sk); }
      const mesh = new THREE.SkinnedMesh(m.geometry, m.material); mesh.name = m.name; mesh.userData.slot = p.slot; mesh.boundingSphere = m.geometry.boundingSphere; mesh.castShadow = m.slot !== 'eye'; mesh.receiveShadow = true;
      model.add(mesh); mesh.bind(sk, new THREE.Matrix4()); meshes.push(mesh);
    }
    return { rootBone: root, bones: byName, skeletons, meshes };
  }
  return { prepare, instantiate, part, kit: (id) => ready.get(variant(id).id) ?? ready.get('wache') };
}
