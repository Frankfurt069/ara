// Hook "arms": the player's own arms. Loads the skinned model with its textures and hangs it into the viewmodel; src/weapons/hands moves the bones.
// Runs last in the frame, so every other hook only has to move rig.hands.r / .l (see hooks.js) and may set there, in userData:
//   pose, attach, share, mix, trigger   described in hands/grips.js        hold 0..1   how much of the grip on the weapon is left in another pose (= 1 - mix)
// weapons.hooks.arms: root (hidden while a scope is in use), grips
// Model and textures: tools/arms (README there). Two materials, one draw per side and material, plus the glass of the watch.
import * as THREE from 'three';
import { loadTexture } from '../core/compressed.js';
import { finalMaterial } from './look/index.js';
import { createGrips } from './hands/grips.js';

async function material(ctx, rig, name, lite) {
  const q = ctx.settings.quality, plain = lite || q === 'medium' ? 1024 : q === 'ultra' ? 4096 : 2048, dir = `${plain / 1024}k`, m = new THREE.MeshStandardMaterial({ metalness: 1, roughness: 1 }); m.name = `arms ${name}`;
  const get = (map) => loadTexture(`models/arms/tex/${name}/${dir}/${map}.webp`, ctx.renderer, { srgb: map === 'color', size: lite ? 1024 : 4096, anisotropy: lite ? 4 : 16 }).catch((e) => { console.warn(`[arms] ${name} ${map}: ${e?.message ?? 'missing'}`); return null; });
  const [color, normal, orm] = await Promise.all(['color', 'normal', 'orm'].map(get)); m.map = color; m.normalMap = normal; m.aoMap = m.roughnessMap = m.metalnessMap = orm; if (!orm) { m.metalness = 0; m.roughness = 0.85; }
  for (const t of [color, normal, orm]) if (t) ctx.renderer.initTexture(t); return rig.look ? finalMaterial(ctx, m, { kind: 'soft' }) : m; // the final look only where its lights are set up as well
}

export async function create(w, ctx) {
  const rig = w.rig, lite = ctx.mobile || ctx.settings.quality === 'low', [gltf, glove, sleeve] = await Promise.all([ctx.assets.gltf(`models/arms/arms${lite ? '.lo' : ''}.glb`), material(ctx, rig, 'glove', lite), material(ctx, rig, 'sleeve', lite)]), root = gltf.scene; root.name = 'arms';
  const glass = new THREE.MeshStandardMaterial({ color: 0x0c1416, metalness: 0, roughness: 0.04, transparent: true, opacity: 0.14, envMapIntensity: 2, depthWrite: false }); glass.name = 'arms glass';
  root.traverse((o) => { if (!o.isMesh) return; const n = o.material.name; o.material = n === 'glove' ? glove : n === 'sleeve' ? sleeve : glass; o.frustumCulled = o.castShadow = o.receiveShadow = false; if (o.material === glass) { o.renderOrder = 2; o.visible = !lite; } });
  rig.view.add(root); root.updateWorldMatrix(true, true); const grips = createGrips(w, ctx, { root });
  return {
    root, grips, on: (name, a, b) => grips.on(name, a, b),
    update(dt) { root.visible = !rig.scoped; for (const s of ['r', 'l']) { const u = rig.hands[s].userData; if (u.hold !== undefined) { u.mix = 1 - u.hold; u.hold = undefined; } } grips.update(dt); },
    dispose() { root.removeFromParent(); for (const m of [glove, sleeve, glass]) m.dispose(); },
  };
}
