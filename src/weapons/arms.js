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
  const q = ctx.settings.quality, plain = lite || q === 'medium' ? 1024 : q === 'ultra' ? 4096 : 2048, dir = `${plain / 1024}k`, m = new THREE.MeshStandardMaterial({ metalness: 1, roughness: 1, side: name === 'sleeve' ? THREE.DoubleSide : THREE.FrontSide }); m.name = `arms ${name}`; // one looks into the end of the sleeve
  const get = (map) => loadTexture(`models/arms/tex/${name}/${dir}/${map}.webp`, ctx.renderer, { srgb: map === 'color', size: lite ? 1024 : 4096, anisotropy: lite ? 4 : 16 }).catch((e) => { if (dir === '1k') throw e; return loadTexture(`models/arms/tex/${name}/1k/${map}.webp`, ctx.renderer, { srgb: map === 'color', size: 1024, anisotropy: 4 }); }).catch((e) => { console.warn(`[arms] ${name} ${map}: ${e?.message ?? 'missing'}`); return null; });
  const [color, normal, orm] = await Promise.all(['color', 'normal', 'orm'].map(get)); m.map = color; m.normalMap = normal; m.aoMap = m.roughnessMap = m.metalnessMap = orm; if (!orm) { m.metalness = 0; m.roughness = 0.85; }
  for (const t of [color, normal, orm]) if (t) ctx.renderer.initTexture(t); return rig.look ? finalMaterial(ctx, m, { kind: 'soft' }) : m; // the final look only where its lights are set up as well
}

/** The model ends in the middle of the upper arm. When a hand is raised that open end came into the picture, so the last part is drawn out to the shoulder. */
function longSleeve(mesh) {
  const g = mesh.geometry, k = mesh.name.endsWith('_l') ? 'l' : 'r', sk = mesh.skeleton, at = (n) => { const i = sk.bones.findIndex((b) => b.name === n); return i < 0 ? null : new THREE.Vector3().setFromMatrixPosition(sk.boneInverses[i].clone().invert()); };
  const elbow = at(`lowerarm_${k}`), along = at(`upperarm_${k}`); if (g.userData.long || !elbow || !along || !mesh.name.startsWith('sleeve')) return; g.userData.long = true; along.sub(elbow).normalize();
  const p = g.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { const t = v.fromBufferAttribute(p, i).sub(elbow).dot(along) - 0.12; if (t > 0) { v.fromBufferAttribute(p, i).addScaledVector(along, t * 1.6); p.setXYZ(i, v.x, v.y, v.z); } } p.needsUpdate = true;
}
export async function create(w, ctx) {
  const rig = w.rig, lite = ctx.mobile || ctx.settings.quality === 'low', [gltf, glove, sleeve] = await Promise.all([ctx.assets.gltf(`models/arms/arms${lite ? '.lo' : ''}.glb`), material(ctx, rig, 'glove', lite), material(ctx, rig, 'sleeve', lite)]), root = gltf.scene; root.name = 'arms';
  const glass = new THREE.MeshStandardMaterial({ color: 0x0c1416, metalness: 0, roughness: 0.04, transparent: true, opacity: 0.14, envMapIntensity: 2, depthWrite: false }); glass.name = 'arms glass';
  root.traverse((o) => { if (!o.isMesh) return; if (o.isSkinnedMesh) longSleeve(o); const n = o.material.name; o.material = n === 'glove' ? glove : n === 'sleeve' ? sleeve : glass; o.frustumCulled = o.castShadow = o.receiveShadow = false; if (o.material === glass) { o.renderOrder = 2; o.visible = !lite; } });
  // Upper arm: hands/ik.js bends it at the elbow hinge while the forearm rolls with the hand, which would wring the sleeve at the elbow. The upper arm is
  // hardly seen, so it takes over the roll of the forearm: as in the rest pose, only swung to its new direction. Shoulder, elbow and hand stay where they are.
  const bone = {}, qf = new THREE.Quaternion(), qu = new THREE.Quaternion(), qs = new THREE.Quaternion(), to = new THREE.Vector3(), from = new THREE.Vector3(); root.traverse((o) => { if (o.isBone) bone[o.name] = o; });
  const elbows = ['r', 'l'].map((k) => { const U = bone[`upperarm_${k}`], L = bone[`lowerarm_${k}`]; return { U, L, back: L.quaternion.clone().invert(), axis: L.position.clone().normalize() }; });
  rig.view.add(root); root.updateWorldMatrix(true, true); const grips = createGrips(w, ctx, { root });
  function unroll({ U, L, back, axis }) { qf.copy(U.quaternion).multiply(L.quaternion); to.copy(L.position).applyQuaternion(U.quaternion); qu.copy(qf).multiply(back); from.copy(axis).applyQuaternion(qu); const d = to.length(); qu.premultiply(qs.setFromUnitVectors(from, to.divideScalar(d))); U.quaternion.copy(qu); qu.invert(); L.quaternion.copy(qu).multiply(qf); L.position.copy(to.multiplyScalar(d).applyQuaternion(qu)); }
  return {
    root, grips, on: (name, a, b) => grips.on(name, a, b),
    update(dt) { root.visible = !rig.scoped; for (const s of ['r', 'l']) { const u = rig.hands[s].userData; if (u.hold !== undefined) { u.mix = 1 - u.hold; u.hold = undefined; } } grips.update(dt); elbows.forEach(unroll); },
    dispose() { root.removeFromParent(); for (const m of [glove, sleeve, glass]) m.dispose(); },
  };
}
