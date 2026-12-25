// Built-in rifle hold: the weapon follows the chest and the aim angle, both hands reach it with IK. Used while src/characters/aim/ is missing or declines.
import * as THREE from 'three';
const { lerp } = THREE.MathUtils, V = THREE.Vector3;
const q = new THREE.Quaternion(), qa = new THREE.Quaternion(), e = new THREE.Euler(), v = new V(), t = new V(), al = new V(), si = new V(), pole = new V(), shoulder = new V();

export function poseArms(c, dt) {
  const { rig, motion: m, motionState: s, socket } = c, W = c.weaponPoints, run = m.ready;                    // ready: 1 = weapon up, 0 = carried low
  s.kick = Math.max(0, s.kick - dt * 9); if (m.firing) { s.shot -= dt; if (s.shot <= 0) { s.shot = 0.09; s.kick = 1; } } else s.shot = 0;
  s.flinch = Math.max(0, s.flinch - dt * 4.5); s.reload = Math.max(0, s.reload - dt);
  const pitch = m.aimPitch, r = s.reload > 0 ? Math.sin(Math.min(1, s.reload / 2.1) * Math.PI) : 0, fl = Math.sin(s.flinch * Math.PI) * 0.22;
  // The torso blades to the right so that the left shoulder leads, neck and head turn back to the target and lean onto the stock.
  rig.add('spine_02', pitch * 0.3 + fl, -0.16 * run + m.aimYaw * 0.3, fl * s.flinchSide); rig.add('spine_03', pitch * 0.3 - s.kick * 0.012, -0.2 * run + m.aimYaw * 0.3, 0); rig.add('neck_01', pitch * 0.15 - fl * 0.5 - 0.08 * run, 0.15 * run, -0.06 * run); rig.add('head', pitch * 0.25 - 0.1 * run + 0.12 * r, 0.21 * run + m.aimYaw * 0.4, -0.12 * run);
  rig.add('clavicle_r', 0, 0.16 * run, 0.05 * run); rig.add('clavicle_l', 0, -0.22 * run, 0);
  rig.refresh('spine_01'); c.model.getWorldQuaternion(q);
  // Pivot: right shoulder pocket. The gun is placed so that its butt sits there.
  rig.pos('upperarm_r', shoulder); c.model.worldToLocal(shoulder);
  qa.setFromEuler(e.set(lerp(-0.62, pitch, run) - 0.35 * r + s.kick * 0.012, lerp(0.75, m.aimYaw, run) + 0.18 * r, 0.35 * r + (1 - run) * 0.25, 'YXZ'));
  v.set(lerp(-0.075, -0.09, run), lerp(-0.12, 0.05, run) - 0.05 * r, -0.03 + s.kick * 0.014); t.copy(W.butt).negate().applyQuaternion(qa);
  socket.position.copy(shoulder).add(v).add(t); socket.quaternion.copy(qa); socket.updateWorldMatrix(false, true);
  const wq = q.multiply(qa);                                                                                // weapon in world space
  t.copy(W.hand_r); al.set(-0.1, -0.12, -1); si.set(0, 1, -0.25); reach('r', 0.4, -1, 0.35);
  t.copy(W.hand_l); if (r) t.lerp(v.set(-0.02, -0.16, 0.02), r); al.set(0.8, 0.42, -0.45); si.set(-0.25, 0.15, -1); reach('l', -0.35, -1, 0.1);
  rig.curl('r', 0.78, m.firing ? 0.62 : 0.4, 0.55); rig.curl('l', 0.62, 0.55, 0.3);

  function reach(k, px, py, pz) {
    al.normalize().applyQuaternion(wq); si.normalize().applyQuaternion(wq); socket.localToWorld(t).addScaledVector(al, -0.085);   // t is the palm, the wrist sits behind it
    pole.set(px, py, pz).applyQuaternion(wq); rig.ik(`upperarm_${k}`, `lowerarm_${k}`, `hand_${k}`, t, pole); rig.aimHand(k, al, si);
  }
}
