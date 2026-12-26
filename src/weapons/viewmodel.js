// First-person scene. Kept at the origin with world orientation, so sun and environment light the weapon correctly while you turn.
//   rig.view (camera) > layers.ads > layers.sway > layers.recoil > layers.action > rig.cant > model.root
// Every layer pivots at the grip (model origin). Camera space: +X right, +Y up, -Z forward, metres.
//   rig.model    a Weapon, see attachments/weapon.js
//   rig.parts    every node of PARTS in attachments/weapon.js, Object3D (always present); rest pose in part.userData.rest
//   rig.model.local.aim.pos   the point that belongs on the camera axis while aiming. It moves when the player switches sights: read it every frame.
//   rig.cant     rolls the weapon over for a canted sight; only this file writes it
//   rig.hands    { r, l } Object3D in model space, reset to hand_r / hand_l each frame; userData.pose = 'grip' | free for reload.js and arms.js
import * as THREE from 'three';
import { WEAPONS } from './data.js';
import { buildWeapon, quickWeapon, PARTS } from './attachments/weapon.js';
import { finishOf } from './attachments/loadout.js';
import { createLook } from './look/index.js';
export const NODES = PARTS;
const LAYERS = ['ads', 'sway', 'recoil', 'action'];
export class Viewmodel {
  constructor(ctx, onModel) {
    this.ctx = ctx; this.onModel = onModel; this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(52, innerWidth / innerHeight, 0.01, 12); this.view = new THREE.Group(); this.scene.add(this.view, this.camera); this.layers = {};
    let parent = this.view; for (const n of LAYERS) { const g = (this.layers[n] = new THREE.Group()); g.name = 'layer_' + n; parent.add(g); parent = g; }
    this.hands = { r: new THREE.Object3D(), l: new THREE.Object3D() }; this.cant = new THREE.Group(); this.cant.name = 'cant'; parent.add(this.cant); this.mount = this.cant; this.mount.add(this.hands.r, this.hands.l); this.side = 0; this.wanted = new Map(); this.qa = new THREE.Quaternion();
    this.sun = new THREE.DirectionalLight(0xffffff, 1); this.sunBase = 0; this.scene.add(this.sun, this.sun.target); this.fill = new THREE.HemisphereLight(0xbfd0dc, 0x4a4238, 0.25); this.scene.add(this.fill);
    this.flashT = 0; this.flash = null; if (!ctx.fx?.light) { this.flash = new THREE.PointLight(0xffb060, 0, 2.5, 2); this.view.add(this.flash); } // the fx system brings its own viewmodel light
    this.models = new Map(); this.loads = new Map(); this.model = null; this.probeT = 0; this.sunVis = 1; this.sky = 1; this.sunGoal = 1; this.skyGoal = 1; this.upDir = new THREE.Vector3(0, 1, 0); this.v = new THREE.Vector3(); this.q = new THREE.Quaternion();
    ctx.events.on('resize', ({ w, h }) => { this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); });
    this.look = createLook(ctx, this); // reflections of the surroundings, own shadows; final materials: look/index.js
  }
  get parts() { return this.model.parts; }
  /** false while the model is still on its way: then nothing of the first-person view is drawn */
  get ready() { return !!this.model && !this.model.placeholder; }
  /** true while the picture is seen through a magnifying scope: hands and arms stay hidden then */
  get scoped() { return this.model.scoped; }
  #take(model) { model.prepare(); model.root.visible = false; this.mount.add(model.root); model.root.updateWorldMatrix(true, true); this.models.set(model.id, model); return model; }
  /** Loads the model with its attachments; resolves when it is ready to draw. Until then neither weapon nor hands are drawn; a failed load is tried again and again. */
  load(id) {
    if (!this.loads.has(id)) this.loads.set(id, (async () => {
      const w = this.wanted.get(id) ?? { equipped: this.ctx.settings.loadout?.attachments?.[id], finish: finishOf(this.ctx.settings, id) }, next = await buildWeapon(this.ctx, id, { attachments: w.equipped, finish: w.finish }), old = this.models.get(id); if (next.placeholder) setTimeout(() => { this.loads.delete(id); this.load(id); }, 4000); if (old && next.placeholder) { next.dispose(); return; }
      this.#take(next); if (old) { const active = this.model === old; old.dispose(); if (active) this.show(id); } const now = this.wanted.get(id); if (now) await Promise.all([next.equip(now.equipped), next.setFinish(now.finish)]); this.onModel?.(next);
    })()); return this.loads.get(id);
  }
  /** Attachments and finish of a weapon, live. Resolves when everything is loaded. */
  async dress(id, equipped, finish = 'werk') { this.wanted.set(id, { equipped, finish }); const m = this.models.get(id); if (m) await Promise.all([m.equip(equipped), m.setFinish(finish)]); await this.load(id); }
  show(id) {
    if (!this.models.has(id)) { const w = this.wanted.get(id), m = this.#take(quickWeapon(this.ctx, id)); m.equip(w?.equipped); if (w?.finish) m.setFinish(w.finish); this.load(id); }
    this.model = this.models.get(id); this.only(); this.def = WEAPONS[id]; this.side = 0;
  }
  /** Exactly one weapon is drawn: the one in the hands. */
  only() { for (const m of this.models.values()) m.root.visible = m === this.model; }
  /** Runs fn, which must not wait, with every loaded weapon switched on. Before the next frame only the one in the hands is left, however many calls overlap. */
  withAll(fn) { for (const m of this.models.values()) m.root.visible = true; try { return fn(); } finally { this.only(); } }
  /** Compiles shaders of all loaded weapons so the first switch does not stutter. */
  async warm() {
    this.syncLight(1, true); const flash = this.ctx.fx?.engine?.layers.view; if (flash && flash.parent !== this.scene) this.scene.add(flash);
    const r = this.ctx.renderer, tone = r.toneMapping, plain = this.ctx.safeLevel > 1; // plain start levels draw straight to the canvas, the others into a linear target
    try { if (plain) await this.withAll(() => { r.toneMapping = THREE.AgXToneMapping; try { return r.compileAsync(this.scene, this.camera); } finally { r.toneMapping = tone; } }); else await this.look.warm(); } catch (e) { console.warn('[weapons] warm', e); }
  }
  /** Start of frame: camera orientation, and layers, parts and hands back to rest. */
  reset() {
    this.only();
    this.camera.quaternion.copy(this.ctx.camera.quaternion); this.view.quaternion.copy(this.camera.quaternion);
    for (const n of LAYERS) { this.layers[n].position.set(0, 0, 0); this.layers[n].rotation.set(0, 0, 0); this.layers[n].scale.setScalar(1); }
    const v = this.pose ?? this.def.view; this.cant.quaternion.identity(); this.layers.ads.position.set(...v.hip); this.layers.ads.rotation.set(...v.rot); this.fov = v.fov;
    const p = this.model.parts; for (const n of NODES) { const o = p[n], r = o.userData.rest; o.position.copy(r.pos); o.quaternion.copy(r.quat); o.scale.copy(r.scale); }
    for (const s of ['r', 'l']) { const h = this.hands[s], l = this.model.local['hand_' + s]; h.position.copy(l.pos); h.quaternion.copy(l.quat); h.userData.pose = 'grip'; }
  }
  /** After reset: puts the point to aim with into local.aim and rolls the weapon over for a canted sight. ads 0..1, sight = entry of stats.sights */
  aim(dt, ads, sight) {
    const m = this.model, a = m.local.aim, other = sight?.tilt ? m.sights[sight.id] : null; if (other) this.tilted = other; this.side += ((other ? 1 : 0) - this.side) * (1 - Math.exp(-14 * dt)); if (this.side < 0.001) this.side = 0;
    a.pos.copy(m.main.pos); if (!this.side || !this.tilted) return; const k = this.side * ads * ads * (3 - 2 * ads); this.cant.quaternion.slerp(this.qa.copy(this.tilted.quat).invert(), k); a.pos.lerp(this.tilted.pos, this.side).applyQuaternion(this.cant.quaternion);
  }
  finish(dt) { if (Math.abs(this.camera.fov - this.fov) > 0.01) { this.camera.fov = this.fov; this.camera.updateProjectionMatrix(); } if (this.flash) { this.flashT = Math.max(0, this.flashT - dt); this.flash.intensity = 1.6 * (this.flashT / 0.045); } this.syncLight(dt); }
  kickFlash(scale) { if (!this.flash) return; this.flashT = 0.045 * scale; this.flash.position.copy(this.toView(this.parts.muzzle, this.v)); this.flash.position.z -= 0.06; }
  // Eight times a second: is the eye in the sun, is there a roof? The weapon light follows smoothly.
  syncLight(dt, now = false) {
    const { world, scene, camera } = this.ctx, S = this.scene; if (S.environment !== scene.environment) S.environment = scene.environment; S.environmentRotation.copy(scene.environmentRotation);
    if ((this.probeT -= dt) <= 0 && world?.raycast && world.sunDir) { this.probeT = 0.125; this.sunGoal = world.raycast(camera.position, world.sunDir, 90) ? 0 : 1; this.skyGoal = world.raycast(camera.position, this.upDir, 40) ? 0.55 : 1; }
    const k = now ? 1 : 1 - Math.exp(-9 * dt); this.sunVis += (this.sunGoal - this.sunVis) * k; this.sky += (this.skyGoal - this.sky) * k;
    if (world?.sun) { this.sun.color.copy(world.sun.color); this.sun.position.copy(world.sunDir ?? world.sun.position); this.sun.intensity = world.sun.intensity * 0.8 * this.sunVis; } S.environmentIntensity = (scene.environmentIntensity ?? 1) * 1.15 * this.sky; this.look?.light(dt);
  }
  toView(node, out) { node.getWorldPosition(out); return out.applyQuaternion(this.q.copy(this.view.quaternion).invert()); }
  /** World position that appears at the same screen point as a viewmodel node (the two cameras have different fields of view). */
  toWorld(node, out) { const c = this.ctx.camera; this.toView(node, out); const k = Math.tan((c.fov * Math.PI) / 360) / Math.tan((this.camera.fov * Math.PI) / 360); out.x *= k; out.y *= k; return out.applyQuaternion(c.quaternion).add(c.position); }
}
