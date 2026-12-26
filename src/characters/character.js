import * as THREE from 'three';
import { Rig } from './rig.js';
import { poseLegs } from './poseLegs.js';
import { poseArms } from './poseArms.js';
import { poseDeath, startDeath } from './poseDeath.js';
import { hitTest } from './hitbox.js';
import { equip } from './weaponProp.js';
const { damp, clamp } = THREE.MathUtils;
let count = 0;

/** One soldier. root: place it with root.position (feet) and root.rotation.y (same yaw as the player: 0 looks along -Z). */
export class Character {
  constructor(system, kit) {
    this.system = system; this.kit = kit; this.variant = kit.variant; this.seed = (count++ * 2.399) % 6.28;
    this.root = new THREE.Group(); this.root.name = `soldier:${kit.variant.id}`; this.model = new THREE.Group(); this.model.scale.setScalar(kit.variant.scale); this.root.add(this.model); this.root.userData.character = this;
    Object.assign(this, system.library.instantiate(kit, this.model)); this.rig = new Rig(this.model, this.bones);
    this.socket = new THREE.Group(); this.model.add(this.socket);                                  // weapon, in model space
    /** Smoothed input for the pose code. speed: forward m/s, strafe: right m/s, crouch and ready 0..1, angles in radians. */
    this.motion = { speed: 0, strafe: 0, planar: 0, crouch: 0, aimPitch: 0, aimYaw: 0, ready: 1, lean: 0, firing: false };
    this.want = { speed: 0, strafe: 0, crouch: 0, aimPitch: 0, aimYaw: 0, ready: 1, lean: 0 };
    this.motionState = { phase: 0, kick: 0, shot: 0, flinch: 0, flinchSide: 1, reload: 0 }; this.death = { t: 0, x: 0, z: 1 }; this.reset();
  }
  reset() {
    this.alive = true; this.time = this.seed; this.debt = 0; Object.assign(this.want, { speed: 0, strafe: 0, crouch: 0, aimPitch: 0, aimYaw: 0, ready: 1, lean: 0 }); Object.assign(this.motion, this.want, { planar: 0, firing: false });
    Object.assign(this.motionState, { phase: this.seed / 6.28, kick: 0, shot: 0, flinch: 0, reload: 0 }); this.model.position.set(0, 0, 0); this.model.rotation.set(0, 0, 0); this.root.visible = true;
  }
  /** 'a' = enemy (dark green, black gear), 'f' = friend (sand, blue bands). */
  wear(look) { for (const m of this.meshes) { const l = m.userData.looks; if (l) m.material = l[look] ?? l.a; } }
  setWeapon(id) { equip(this.system.ctx, this, id); }
  setMotion(o) { const w = this.want; for (const k in w) if (o[k] !== undefined) w[k] = +o[k]; if (o.sprint !== undefined) w.ready = o.sprint ? 0 : 1; if (o.firing !== undefined) this.motion.firing = !!o.firing; }
  /** 'reload' | 'hit' | anything a specialist adds */
  play(name, opts) { if (this.hook('aim', 'play', name, opts)) return; const s = this.motionState; if (name === 'reload') s.reload = 2.1; else if (name === 'hit') { s.flinch = 1; s.flinchSide = Math.sign(opts?.side ?? Math.random() - 0.5) || 1; } }
  hitTest(origin, dir, maxDist) { return hitTest(this, origin, dir, maxDist); }
  die(dir) { if (!this.alive) return; this.alive = false; this.motion.firing = false; startDeath(this, dir); this.hook('death', 'die', dir); }
  /** World position of the muzzle, for tracers and flashes. */
  muzzle(out = new THREE.Vector3()) { return this.socket.localToWorld(out.copy(this.weaponPoints.muzzle)); }
  headPosition(out = new THREE.Vector3()) { return this.rig.pos('head', out); }
  hook(name, fn, a, b) { const h = this.system.hooks[name]; return h ? h.call(fn, this, a, b) : false; }
  update(dt, t) {
    const lod = this.system.hooks.lod; if (lod?.has('tick')) { const x = lod.call('tick', this, dt, t); if (x === 0) return; if (x > 0) dt = x; }
    this.time += dt; const m = this.motion, w = this.want;
    if (!this.alive) { if (this.system.hooks.death?.has('update') && this.system.hooks.death.call('update', this, dt, t) !== false) return; if (this.death.t < 1) { poseDeath(this, dt); this.dropWeapon(); } return; }
    m.speed = damp(m.speed, w.speed, 11, dt); m.strafe = damp(m.strafe, w.strafe, 11, dt); m.crouch = damp(m.crouch, clamp(w.crouch, 0, 1), 9, dt); m.aimPitch = damp(m.aimPitch, clamp(w.aimPitch, -1.2, 1.2), 16, dt); m.aimYaw = damp(m.aimYaw, clamp(w.aimYaw, -0.9, 0.9), 16, dt); m.ready = damp(m.ready, w.ready, 8, dt); m.lean = damp(m.lean, clamp(w.lean, -1, 1), 7, dt); m.planar = Math.hypot(m.speed, m.strafe);
    if (!this.updated('locomotion', dt, t)) poseLegs(this, dt);
    if (!this.updated('aim', dt, t)) poseArms(this, dt);
  }
  updated(name, dt, t) { const h = this.system.hooks[name]; return !!h?.has('update') && h.call('update', this, dt, t) !== false; }
  dropWeapon() { this.root.updateWorldMatrix(false, true); const h = this.bones.hand_r; this.socket.matrixWorld.multiplyMatrices(h.matrixWorld, GRIP); this.socket.matrix.copy(this.model.matrixWorld).invert().multiply(this.socket.matrixWorld).decompose(this.socket.position, this.socket.quaternion, this.socket.scale); }
  dispose() { this.system.release(this); }
  destroy() { this.root.removeFromParent(); for (const s of this.skeletons) s.dispose(); }
}
const GRIP = new THREE.Matrix4().makeRotationX(-1.5).setPosition(0, 0.08, 0.02);
