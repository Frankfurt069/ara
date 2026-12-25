// Ray against capsules that follow the bones. Uses the matrices of the last drawn frame, so what is hit is what was visible.
import * as THREE from 'three';
const V = THREE.Vector3;
// part, bone a, bone b (null = along the bone's own axis), radius, extension beyond a and b in metres
const SHAPES = [
  ['head', 'head', null, 0.108, 0.02, 0.135], ['torso', 'neck_01', 'head', 0.075, 0, 0], ['torso', 'spine_01', 'neck_01', 0.175, 0, -0.10], ['torso', 'pelvis', 'spine_01', 0.165, 0.02, 0], ['torso', 'clavicle_l', 'upperarm_l', 0.09, 0, 0], ['torso', 'clavicle_r', 'upperarm_r', 0.09, 0, 0],
  ...['l', 'r'].flatMap((s) => [['limb', `upperarm_${s}`, `lowerarm_${s}`, 0.068, 0, 0], ['limb', `lowerarm_${s}`, `hand_${s}`, 0.055, 0, 0.12], ['limb', `thigh_${s}`, `calf_${s}`, 0.095, 0, 0], ['limb', `calf_${s}`, `foot_${s}`, 0.072, 0, 0.03], ['limb', `foot_${s}`, `ball_${s}`, 0.06, 0.03, 0.08]]),
];
const a = new V(), b = new V(), ab = new V(), ao = new V(), pt = new V(), cx = new V(), best = { point: new V(), normal: new V() };

/** Distance along the unit ray to a capsule, or -1. */
function rayCapsule(o, d, r) {
  ab.subVectors(b, a); ao.subVectors(o, a); const L = ab.dot(ab), ad = ab.dot(d), aoab = ab.dot(ao), od = ao.dot(d), oo = ao.dot(ao), A = L - ad * ad; let B = L * od - aoab * ad; const C = L * oo - aoab * aoab - r * r * L; let h = B * B - A * C;
  if (A > 1e-8 && h >= 0) { const t = (-B - Math.sqrt(h)) / A, y = aoab + t * ad; if (y > 0 && y < L) return t; }
  let res = -1;                                                       // end caps
  for (const e of [a, b]) { ao.subVectors(o, e); B = ao.dot(d); h = B * B - (ao.dot(ao) - r * r); if (h >= 0) { const t = -B - Math.sqrt(h); if (t >= 0 && (res < 0 || t < res)) res = t; } }
  return res;
}
const place = (bones, s) => {
  a.setFromMatrixPosition(bones[s[1]].matrixWorld); if (s[2]) b.setFromMatrixPosition(bones[s[2]].matrixWorld); else b.setFromMatrixColumn(bones[s[1]].matrixWorld, 1).normalize().multiplyScalar(s[5]).add(a);
  ab.subVectors(b, a).normalize(); if (s[2]) b.addScaledVector(ab, s[5]); a.addScaledVector(ab, -s[4]);
};
/** @returns {part, point, normal, distance, bone} | null. Fresh object, a hit is rare enough. */
export function hitTest(c, origin, dir, maxDist = Infinity) {
  a.copy(c.root.position); a.y += 0.9; ao.subVectors(a, origin); const along = ao.dot(dir); if (along < -1.4 || along - 1.4 > maxDist || ao.lengthSq() - along * along > 1.96) return null;
  let t = maxDist, hit = null;
  for (const s of SHAPES) { place(c.bones, s); const x = rayCapsule(origin, dir, s[3]); if (x >= 0 && x < t) { t = x; hit = s; pt.copy(dir).multiplyScalar(x).add(origin); cx.subVectors(pt, a); best.normal.copy(cx).addScaledVector(ab.subVectors(b, a), -THREE.MathUtils.clamp(cx.dot(ab) / ab.dot(ab), 0, 1)).normalize(); best.point.copy(pt); } }
  return hit && { part: hit[0], bone: hit[1], point: best.point.clone(), normal: best.normal.clone(), distance: t };
}
/** Wire capsules for checking the fit: ?hitboxes=1 */
export function debugShapes(c) {
  c.root.updateWorldMatrix(true, true); const g = new THREE.Group();
  for (const s of SHAPES) { place(c.bones, s); const m = new THREE.Mesh(new THREE.CapsuleGeometry(s[3], a.distanceTo(b), 6, 12), new THREE.MeshBasicMaterial({ color: { head: 0xff4040, torso: 0xffc040, limb: 0x40c0ff }[s[0]], wireframe: true, transparent: true, opacity: 0.6 })); m.position.addVectors(a, b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new V(0, 1, 0), new V().subVectors(b, a).normalize()); g.add(m); }
  return g;
}
