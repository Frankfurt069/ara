// Bone access, model-space posing and two-bone IK for the 53-bone rig (names: pelvis, spine_01..03, neck_01, head, clavicle_, upperarm_,
// lowerarm_, hand_, thigh_, calf_, foot_, ball_, thumb_/index_/middle_/ring_/pinky_01..03 with _l/_r). Model space: Y up, faces -Z, right is +X.
import * as THREE from 'three';
const Q = THREE.Quaternion, V = THREE.Vector3;
const q1 = new Q(), q2 = new Q(), q3 = new Q(), e1 = new THREE.Euler(), a = new V(), b = new V(), c = new V(), d = new V(), n = new V(), p = new V(), s1 = new V(), m1 = new THREE.Matrix4();
const X = new V(), Y = new V(), Z = new V();
export const FINGERS = ['index', 'middle', 'ring', 'pinky'];

/** Quaternion of the frame whose Y is `along` and whose Z is closest to `side`. */
export function basis(out, along, side) { Y.copy(along).normalize(); X.crossVectors(Y, side).normalize(); Z.crossVectors(X, Y); return out.setFromRotationMatrix(m1.makeBasis(X, Y, Z)); }

export class Rig {
  constructor(model, bones) {
    this.model = model; this.bones = bones; this.rest = {}; model.updateWorldMatrix(true, true);
    const inv = new THREE.Matrix4().copy(model.matrixWorld).invert(), m = new THREE.Matrix4();
    for (const [k, o] of Object.entries(bones)) {
      const r = { q: o.quaternion.clone(), p: o.position.clone(), mq: new Q(), mp: new V(), pq: new Q() };
      m.multiplyMatrices(inv, o.matrixWorld).decompose(r.mp, r.mq, s1); m.multiplyMatrices(inv, o.parent.matrixWorld).decompose(s1, r.pq, new V()); this.rest[k] = r;
    }
    this.hand = {}; this.curlAxis = {};
    for (const s of ['l', 'r']) {
      const h = this.rest[`hand_${s}`], along = new V().subVectors(this.rest[`middle_01_${s}`].mp, h.mp), side = new V().subVectors(this.rest[`index_01_${s}`].mp, this.rest[`pinky_01_${s}`].mp);
      this.hand[s] = basis(new Q(), along, side).invert().multiply(h.mq);                       // hand bone relative to the "fingers along Y, thumb side Z" frame
      for (const f of [...FINGERS, 'thumb']) for (const i of [1, 2, 3]) { const k = `${f}_0${i}_${s}`, ax = side.clone().normalize(); if (f === 'thumb') ax.copy(along).normalize(); this.curlAxis[k] = ax.applyQuaternion(this.rest[k].mq.clone().invert()).multiplyScalar(s === 'r' ? 1 : -1); }
    }
    this.legLength = this.rest.thigh_l.mp.distanceTo(this.rest.calf_l.mp) + this.rest.calf_l.mp.distanceTo(this.rest.foot_l.mp);
  }
  reset() { for (const k in this.rest) { const o = this.bones[k], r = this.rest[k]; o.quaternion.copy(r.q); o.position.copy(r.p); } }
  /** Rest pose of one bone turned by Euler angles about the model axes (parents at rest). */
  turn(name, x, y, z, order = 'YXZ') { const r = this.rest[name]; q1.setFromEuler(e1.set(x, y, z, order)); this.bones[name].quaternion.copy(r.pq).invert().multiply(q1).multiply(r.pq).multiply(r.q); }
  /** Adds a turn to the current pose, same axes as turn(). */
  add(name, x, y, z, w = 1) { const r = this.rest[name]; q1.setFromEuler(e1.set(x * w, y * w, z * w, 'YXZ')); q2.copy(r.pq).invert().multiply(q1).multiply(r.pq); this.bones[name].quaternion.premultiply(q2); }
  move(name, x, y, z) { const r = this.rest[name], o = this.bones[name]; o.position.set(x, y, z).applyQuaternion(q1.copy(r.pq).invert()).add(r.p); }
  refresh(name = 'Root') { this.bones[name].updateWorldMatrix(name === 'Root', true); }
  /** World position of a bone (matrices must be fresh). */
  pos(name, out) { return out.setFromMatrixPosition(this.bones[name].matrixWorld); }
  worldQuat(name, out) { return out.setFromRotationMatrix(m1.extractRotation(this.bones[name].matrixWorld)); }
  /** Rotates a bone in world space so that `from` points along `to`. */
  _swing(bone, from, to) { q1.setFromUnitVectors(from, to); this._setWorld(bone, q1.multiply(q2.setFromRotationMatrix(m1.extractRotation(bone.matrixWorld)))); }
  _setWorld(bone, q) { q3.setFromRotationMatrix(m1.extractRotation(bone.parent.matrixWorld)).invert(); bone.quaternion.copy(q3.multiply(q)); bone.updateMatrix(); bone.matrixWorld.multiplyMatrices(bone.parent.matrixWorld, bone.matrix); }
  /** Two-bone IK in world space. pole = direction in which the joint bends. weight 0..1. Leaves the chain matrices fresh. */
  ik(upper, lower, end, target, pole, weight = 1) {
    const U = this.bones[upper], L = this.bones[lower], E = this.bones[end]; this.pos(upper, a); this.pos(lower, b); this.pos(end, c); d.copy(target); if (weight < 1) d.lerpVectors(c, target, weight);
    const l1 = a.distanceTo(b), l2 = b.distanceTo(c), D = THREE.MathUtils.clamp(a.distanceTo(d), Math.abs(l1 - l2) + 0.01, (l1 + l2) * 0.9985); n.subVectors(d, a).normalize(); d.copy(a).addScaledVector(n, D);
    p.copy(pole).addScaledVector(n, -pole.dot(n)); if (p.lengthSq() < 1e-6) p.set(0, 0, -1); p.normalize();
    const x = (l1 * l1 - l2 * l2 + D * D) / (2 * D), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)); p.multiplyScalar(h).addScaledVector(n, x).add(a);   // new joint
    this._swing(U, b.sub(a).normalize(), s1.subVectors(p, a).normalize()); L.updateMatrix(); L.matrixWorld.multiplyMatrices(U.matrixWorld, L.matrix); E.updateMatrix(); E.matrixWorld.multiplyMatrices(L.matrixWorld, E.matrix);
    this.pos(lower, b); this.pos(end, c); this._swing(L, c.sub(b).normalize(), s1.subVectors(d, b).normalize()); E.matrixWorld.multiplyMatrices(L.matrixWorld, E.matrix);
  }
  /** Points the hand: fingers along `along`, thumb side towards `side`, both world directions. */
  aimHand(s, along, side) { basis(q2, along, side).multiply(this.hand[s]); this._setWorld(this.bones[`hand_${s}`], q2); }
  setWorldQuat(name, q) { this._setWorld(this.bones[name], q); }
  /** 0 = flat hand, 1 = fist. index and thumb can differ. */
  curl(s, amount, index = amount, thumb = amount * 0.5) {
    for (const f of FINGERS) for (let i = 1; i < 4; i++) { const k = `${f}_0${i}_${s}`; this.bones[k].quaternion.copy(this.rest[k].q).multiply(q1.setFromAxisAngle(this.curlAxis[k], (f === 'index' ? index : amount) * (i === 1 ? 1.25 : 1.45))); }
    for (let i = 1; i < 4; i++) { const k = `thumb_0${i}_${s}`; this.bones[k].quaternion.copy(this.rest[k].q).multiply(q1.setFromAxisAngle(this.curlAxis[k], thumb * (i === 1 ? 0.5 : 0.8))); }
  }
}
