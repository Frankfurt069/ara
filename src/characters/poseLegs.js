// Built-in stand, crouch and walk: hips, spine sway and planted feet through leg IK. Used while src/characters/locomotion/ is missing or declines.
import * as THREE from 'three';
const { clamp, lerp, smoothstep } = THREE.MathUtils, V = THREE.Vector3;
const target = new V(), pole = new V(), q = new THREE.Quaternion(), qr = new THREE.Quaternion(), e = new THREE.Euler();
const FEET = [['l', -1, 0], ['r', 1, 0.5]];

export function poseLegs(c, dt) {
  const { rig, motion: m, motionState: s } = c, speed = m.planar, moving = smoothstep(speed, 0.15, 1.1), run = smoothstep(speed, 3.2, 6), T = c.time;
  const stride = lerp(1.25, 2.35, clamp(speed / 6, 0, 1)) * (1 - 0.25 * m.crouch), duty = lerp(0.62, 0.38, run);
  s.phase = (s.phase + (speed * dt) / stride) % 1;
  const ph = s.phase * Math.PI * 2, breathe = Math.sin(T * 1.7 + c.seed), dirX = speed > 0.05 ? m.strafe / speed : 0, dirZ = speed > 0.05 ? -m.speed / speed : -1;
  const drop = -0.035 - 0.36 * m.crouch - 0.035 * moving - 0.03 * run, bob = moving * lerp(0.018, 0.045, run) * Math.cos(ph * 2), sway = moving * 0.022 * Math.cos(ph);
  rig.reset();
  rig.move('pelvis', sway + (1 - moving) * 0.012, drop + bob, 0.05 * m.crouch);
  const lean = 0.05 + 0.32 * m.crouch + (0.05 * moving + 0.17 * run) * (m.speed >= 0 ? 1 : -0.6), twist = moving * lerp(0.07, 0.16, run) * Math.sin(ph);
  rig.turn('pelvis', -0.25 * lean, twist - 0.22 * (1 - moving), -0.03 * moving * Math.sin(ph) - 0.05 * dirX * run);
  rig.turn('spine_01', -0.3 * lean, -twist * 0.7, 0); rig.turn('spine_02', -0.3 * lean, -twist * 0.7 + 0.1 * (1 - moving), 0); rig.turn('spine_03', -0.15 * lean + breathe * 0.008, -twist * 0.5 + 0.12 * (1 - moving), 0);
  rig.refresh(); c.model.getWorldQuaternion(q);
  for (const [k, side, off] of FEET) {
    const f = (s.phase + off) % 1, rest = rig.rest[`foot_${k}`].mp; let along, lift, pitch;
    if (f < duty) { const t = f / duty; along = 0.5 - t; lift = smoothstep(t, 0.72, 1) * 0.07; pitch = lerp(0.18, 0, clamp(t * 5, 0, 1)) - smoothstep(t, 0.7, 1) * 0.55; }
    else { const t = (f - duty) / (1 - duty), u = t * t * (3 - 2 * t); along = u - 0.5; lift = 0.07 * (1 - t) + Math.sin(t * Math.PI) * lerp(0.07, 0.24, run); pitch = lerp(-0.55 - 0.5 * run, 0.18, u); }
    const reach = stride * duty * moving * 0.92, idleZ = side < 0 ? -0.13 : 0.12, idleX = side * (0.015 + 0.05 * m.crouch), k0 = 1 - moving;
    target.set(rest.x * lerp(1, 0.72, moving) + dirX * along * reach * 0.7 + idleX * k0, rest.y + lift * moving, rest.z + dirZ * along * reach + idleZ * k0 * (1 + 0.8 * m.crouch)).applyMatrix4(c.model.matrixWorld);
    pole.set(side * (0.12 + 0.2 * m.crouch), 0.1, -1).applyQuaternion(q);
    rig.ik(`thigh_${k}`, `calf_${k}`, `foot_${k}`, target, pole);
    qr.setFromEuler(e.set(pitch * moving, -side * 0.16 * k0, 0)); rig.setWorldQuat(`foot_${k}`, qr.premultiply(q).multiply(rig.rest[`foot_${k}`].mq)); if (pitch < 0) rig.turn(`ball_${k}`, -pitch * 0.8 * moving, 0, 0);
  }
}
