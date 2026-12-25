// Relaxed low-ready stance of the showcase soldier: weight on the right leg, rifle across the body, breathing, small shifts,
// glances and a look at the weapon. Uses only the public rig helpers of src/characters/rig.js.
import * as THREE from 'three';
const { lerp, smoothstep, damp } = THREE.MathUtils, V = THREE.Vector3;
const q = new THREE.Quaternion(), qa = new THREE.Quaternion(), wq = new THREE.Quaternion(), qr = new THREE.Quaternion(), e = new THREE.Euler();
const target = new V(), pole = new V(), chest = new V(), v = new V(), t = new V(), al = new V(), si = new V();
const FEET = [['l', -1, -0.055, -0.15, 0.34], ['r', 1, 0.0, 0.07, -0.42]]; // side, x and z offset from the rest pose, toe-out

/** Slow, never repeating sway in -1..1. */
const drift = (T, a, b) => Math.sin(T * a) * 0.6 + Math.sin(T * b + 1.7) * 0.4;
/** 0..1..0 envelope of a gesture that lasts `len` seconds. */
const env = (x, len, edge) => smoothstep(x, 0, edge) * (1 - smoothstep(x, len - edge, len));

// [name, seconds, seconds of rest afterwards]
const GESTURES = [['glance', 3.2, 5], ['weapon', 4.6, 7], ['far', 4, 4], ['shift', 5, 6]];

export class HeroPose {
  constructor() { this.T = 40; this.i = 0; this.at = -3.5; this.yaw = 0; this.pitch = 0; this.calm = false; }
  /** look: where the head turns when nothing else happens, in radians relative to the body. */
  update(c, dt, look) {
    const { rig, socket } = c, W = c.weaponPoints, T = (this.T += this.calm ? 0 : dt);
    if (!this.calm) this.at += dt;
    const [name, len, rest] = GESTURES[this.i % GESTURES.length]; if (this.at > len + rest) { this.at = 0; this.i++; }
    const g = this.at > 0 && this.at < len ? env(this.at, len, Math.min(1.1, len * 0.3)) : 0, on = (n) => (name === n ? g : 0);
    const glance = on('glance'), check = on('weapon'), far = on('far'), shift = on('shift');
    const breath = Math.sin(T * 1.45), sway = drift(T, 0.31, 0.53);

    // Head target first, damped, so that gestures and the pointer blend without a jump.
    const wantYaw = lerp(lerp(look.yaw, look.yaw - 1.05, glance), -0.5, far) * (1 - check) + 0.42 * check, wantPitch = look.pitch * (1 - check) - 0.46 * check + 0.05 * far;
    this.yaw = damp(this.yaw, wantYaw, 5, dt); this.pitch = damp(this.pitch, wantPitch, 5, dt);

    rig.reset();
    const hip = 0.036 - 0.05 * shift + sway * 0.006;
    rig.move('pelvis', hip, -0.024 - 0.006 * shift, 0.012);
    rig.turn('pelvis', -0.02, -0.12 + 0.05 * shift, -0.055 + 0.075 * shift);
    rig.turn('spine_01', -0.015, 0.05, 0.035 - 0.05 * shift); rig.turn('spine_02', -0.03 + breath * 0.007, -0.04 + sway * 0.015, 0.025 - 0.03 * shift); rig.turn('spine_03', -0.045 + breath * 0.011, -0.04 + this.yaw * 0.12, 0.01);
    rig.turn('neck_01', 0.0 + this.pitch * 0.4 - 0.03, this.yaw * 0.34, 0); rig.turn('head', this.pitch * 0.6 + 0.045 - breath * 0.008, this.yaw * 0.54, -0.035 + 0.03 * sway);
    rig.add('clavicle_r', 0, 0.06, -0.03 + breath * 0.012); rig.add('clavicle_l', 0, -0.24, 0.03 - breath * 0.012);
    rig.refresh(); c.model.getWorldQuaternion(q);
    for (const [k, side, dx, dz, toe] of FEET) {
      const r = rig.rest[`foot_${k}`].mp; target.set(r.x * 0.86 + dx, r.y, r.z + dz).applyMatrix4(c.model.matrixWorld); pole.set(-Math.sin(toe) * 0.9 + side * 0.04, 0.05, -1).applyQuaternion(q);
      rig.ik(`thigh_${k}`, `calf_${k}`, `foot_${k}`, target, pole);
      qr.setFromEuler(e.set(0, toe - side * -0.05, 0)); rig.setWorldQuat(`foot_${k}`, qr.premultiply(q).multiply(rig.rest[`foot_${k}`].mq));
    }

    // The rifle hangs in front of the chest, muzzle down to the left; for the check it comes up and rolls towards the face.
    rig.pos('spine_03', chest); c.model.worldToLocal(chest);
    qa.setFromEuler(e.set(lerp(-0.56, -0.14, check) + breath * 0.008 + sway * 0.012, lerp(1.2, 1.18, check) + sway * 0.012, lerp(0.16, 0.62, check), 'YXZ'));
    v.set(lerp(0.19, 0.17, check), lerp(0.05, 0.03, check) + breath * 0.004, lerp(-0.2, -0.25, check)); t.copy(W.butt).negate().applyQuaternion(qa);
    socket.position.copy(chest).add(v).add(t); socket.quaternion.copy(qa); socket.updateWorldMatrix(false, true); wq.copy(q).multiply(qa);
    t.copy(W.hand_r); al.set(-0.12, -0.2, -1); si.set(0, 1, -0.3); reach('r', 0.75, -1, 0.5);
    t.copy(W.hand_l); t.z *= 0.86; al.set(0.72, 0.5, -0.5); si.set(-0.25, 0.1, -1); reach('l', -0.55, -1, 0.25);
    rig.curl('r', 0.78, 0.16, 0.5); rig.curl('l', 0.6, 0.54, 0.3); // trigger finger stays straight, outside the guard

    function reach(k, px, py, pz) {
      al.normalize().applyQuaternion(wq); si.normalize().applyQuaternion(wq); socket.localToWorld(t).addScaledVector(al, -0.085);
      pole.set(px, py, pz).applyQuaternion(q); rig.ik(`upperarm_${k}`, `lowerarm_${k}`, `hand_${k}`, t, pole); rig.aimHand(k, al, si);
    }
  }
}
