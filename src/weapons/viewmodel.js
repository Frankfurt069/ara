// First-person scene. Kept at the origin with world orientation, so sun and environment light the weapon correctly while you turn.
//   rig.view (camera) > layers.ads > layers.sway > layers.recoil > layers.action > model.root
// Every layer pivots at the grip (model origin). Camera space: +X right, +Y up, -Z forward, metres.
//   rig.parts    { body, magazine, bolt, trigger, sight, muzzle, ejection, hand_r, hand_l, aim } Object3D (always present); rest pose in part.userData.rest
//   rig.hands    { r, l } Object3D in model space, reset to hand_r / hand_l each frame; userData.pose = 'grip' | free for reload.js and arms.js
import * as THREE from 'three';
import { WEAPONS } from './data.js';
import { buildPlaceholder } from './placeholder.js';
export const NODES = ['body', 'magazine', 'bolt', 'trigger', 'sight', 'muzzle', 'ejection', 'hand_r', 'hand_l', 'aim'];
const LAYERS = ['ads', 'sway', 'recoil', 'action'];
export class Viewmodel {
  constructor(ctx, onModel) {
    this.ctx = ctx; this.onModel = onModel; this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(52, innerWidth / innerHeight, 0.01, 12); this.view = new THREE.Group(); this.scene.add(this.view, this.camera); this.layers = {};
    let parent = this.view; for (const n of LAYERS) { const g = (this.layers[n] = new THREE.Group()); g.name = 'layer_' + n; parent.add(g); parent = g; }
    this.hands = { r: new THREE.Object3D(), l: new THREE.Object3D() }; this.mount = parent; parent.add(this.hands.r, this.hands.l);
    this.sun = new THREE.DirectionalLight(0xffffff, 1); this.sunBase = 0; this.scene.add(this.sun, this.sun.target); this.fill = new THREE.HemisphereLight(0xbfd0dc, 0x4a4238, 0.25); this.scene.add(this.fill);
    this.flashT = 0; this.flash = null; if (!ctx.fx?.light) { this.flash = new THREE.PointLight(0xffb060, 0, 2.5, 2); this.view.add(this.flash); } // the fx system brings its own viewmodel light
    this.models = new Map(); this.loads = new Map(); this.model = null; this.probeT = 0; this.sunVis = 1; this.sky = 1; this.sunGoal = 1; this.skyGoal = 1; this.upDir = new THREE.Vector3(0, 1, 0); this.v = new THREE.Vector3(); this.q = new THREE.Quaternion();
    ctx.events.on('resize', ({ w, h }) => { this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); });
  }
  get parts() { return this.model.parts; }
  makeModel(id, root, placeholder) {
    const parts = {}, def = WEAPONS[id]; root.traverse((o) => { if (NODES.includes(o.name) && !parts[o.name]) parts[o.name] = o; if (o.isMesh) { o.frustumCulled = false; o.castShadow = o.receiveShadow = false; } });
    for (const n of NODES) { const o = (parts[n] ??= (() => { const e = new THREE.Object3D(); e.name = n; e.position.set(...(def.nodes[n] ?? [0, 0, 0])); root.add(e); return e; })()); o.userData.rest = { pos: o.position.clone(), quat: o.quaternion.clone(), scale: o.scale.clone() }; }
    root.visible = false; this.mount.add(root); root.updateWorldMatrix(true, true);
    // Node positions in model space, whatever the hierarchy inside the GLB is.
    const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), local = {}; for (const n of NODES) { const m = new THREE.Matrix4().multiplyMatrices(inv, parts[n].matrixWorld), p = new THREE.Vector3(), q = new THREE.Quaternion(); m.decompose(p, q, new THREE.Vector3()); local[n] = { pos: p, quat: q }; }
    return { id, root, parts, local, placeholder };
  }
  /** Loads the GLB by tier: "ultra" takes <id>.glb (4K), other tiers prefer <id>.2k.glb. Resolves when the final model is ready to draw. */
  load(id) {
    if (!this.loads.has(id)) this.loads.set(id, (async () => {
      const { assets, settings, renderer } = this.ctx, urls = settings.quality === 'ultra' ? [`${id}.glb`] : [`${id}.2k.glb`, `${id}.glb`]; let gltf = null;
      for (const u of urls) try { gltf = await assets.gltf(`models/weapons/${u}`); break; } catch { /* not made yet: keep the placeholder */ }
      const old = this.models.get(id); if (!gltf) { if (!old) this.models.set(id, this.makeModel(id, buildPlaceholder(WEAPONS[id], assets), true)); return; }
      const model = this.makeModel(id, gltf.scene, false), aniso = renderer.capabilities.getMaxAnisotropy();
      model.root.traverse((o) => { for (const m of o.isMesh ? [o.material].flat() : []) for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap']) if (m[k] && !m[k].userData.weapon) { m[k].userData.weapon = true; m[k].anisotropy = aniso; renderer.initTexture(m[k]); } });
      this.models.set(id, model); if (old) { const active = this.model === old; this.mount.remove(old.root); if (active) this.show(id, this.equipped); } this.onModel?.(model);
    })()); return this.loads.get(id);
  }
  show(id, equipped = []) {
    this.equipped = equipped; if (!this.models.has(id)) { this.models.set(id, this.makeModel(id, buildPlaceholder(WEAPONS[id], this.ctx.assets), true)); this.load(id); }
    if (this.model) this.model.root.visible = false; this.model = this.models.get(id); this.model.root.visible = true; this.def = WEAPONS[id];
    this.model.root.traverse((o) => { if (o.name.startsWith('att_')) o.visible = equipped.includes(o.name.slice(4)); });
  }
  /** Compiles shaders of all loaded weapons so the first switch does not stutter. */
  async warm() { this.syncLight(1, true); const vis = [...this.models.values()].map((m) => [m, m.root.visible]); for (const [m] of vis) m.root.visible = true; try { const p = this.ctx.renderer.compileAsync(this.scene, this.camera); for (const [m, v] of vis) m.root.visible = v; await p; } catch (e) { console.warn('[weapons] warm', e); } finally { for (const [m, v] of vis) m.root.visible = m === this.model ? true : v; } }
  /** Start of frame: camera orientation, and layers, parts and hands back to rest. */
  reset() {
    this.camera.quaternion.copy(this.ctx.camera.quaternion); this.view.quaternion.copy(this.camera.quaternion);
    for (const n of LAYERS) { this.layers[n].position.set(0, 0, 0); this.layers[n].rotation.set(0, 0, 0); this.layers[n].scale.setScalar(1); }
    const v = this.def.view; this.layers.ads.position.set(...v.hip); this.layers.ads.rotation.set(...v.rot); this.fov = v.fov;
    const p = this.model.parts; for (const n of NODES) { const o = p[n], r = o.userData.rest; o.position.copy(r.pos); o.quaternion.copy(r.quat); o.scale.copy(r.scale); }
    for (const s of ['r', 'l']) { const h = this.hands[s], l = this.model.local['hand_' + s]; h.position.copy(l.pos); h.quaternion.copy(l.quat); h.userData.pose = 'grip'; }
  }
  finish(dt) { if (Math.abs(this.camera.fov - this.fov) > 0.01) { this.camera.fov = this.fov; this.camera.updateProjectionMatrix(); } if (this.flash) { this.flashT = Math.max(0, this.flashT - dt); this.flash.intensity = 1.6 * (this.flashT / 0.045); } this.syncLight(dt); }
  kickFlash(scale) { if (!this.flash) return; this.flashT = 0.045 * scale; this.flash.position.copy(this.toView(this.parts.muzzle, this.v)); this.flash.position.z -= 0.06; }
  // Eight times a second: is the eye in the sun, is there a roof? The weapon light follows smoothly.
  syncLight(dt, now = false) {
    const { world, scene, camera } = this.ctx, S = this.scene; if (S.environment !== scene.environment) S.environment = scene.environment; S.environmentRotation.copy(scene.environmentRotation);
    if ((this.probeT -= dt) <= 0 && world?.raycast && world.sunDir) { this.probeT = 0.125; this.sunGoal = world.raycast(camera.position, world.sunDir, 90) ? 0 : 1; this.skyGoal = world.raycast(camera.position, this.upDir, 40) ? 0.55 : 1; }
    const k = now ? 1 : 1 - Math.exp(-9 * dt); this.sunVis += (this.sunGoal - this.sunVis) * k; this.sky += (this.skyGoal - this.sky) * k;
    if (world?.sun) { this.sun.color.copy(world.sun.color); this.sun.position.copy(world.sunDir ?? world.sun.position); this.sun.intensity = world.sun.intensity * 0.8 * this.sunVis; } S.environmentIntensity = (scene.environmentIntensity ?? 1) * 1.15 * this.sky;
  }
  toView(node, out) { node.getWorldPosition(out); return out.applyQuaternion(this.q.copy(this.view.quaternion).invert()); }
  /** World position that appears at the same screen point as a viewmodel node (the two cameras have different fields of view). */
  toWorld(node, out) { const c = this.ctx.camera; this.toView(node, out); const k = Math.tan((c.fov * Math.PI) / 360) / Math.tan((this.camera.fov * Math.PI) / 360); out.x *= k; out.y *= k; return out.applyQuaternion(c.quaternion).add(c.position); }
}
