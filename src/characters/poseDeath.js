// Built-in fall: knees give way, then the body drops in the direction of the shot. Used while src/characters/death/ is missing or declines.
import * as THREE from 'three';
const { smoothstep } = THREE.MathUtils;
export function startDeath(c, dir) {
  const d = c.death; d.t = 0; const s = Math.sin(c.root.rotation.y), k = Math.cos(c.root.rotation.y), x = dir?.x ?? 0, z = dir?.z ?? 0;
  d.x = x * k - z * s; d.z = x * s + z * k; const l = Math.hypot(d.x, d.z); if (l < 0.01) { d.x = 0; d.z = 1; } else { d.x /= l; d.z /= l; }   // model space, +Z = falls on his back
}
export function poseDeath(c, dt) {
  const d = c.death, { rig, model } = c; d.t += dt; const kneel = smoothstep(d.t, 0, 0.38), fall = smoothstep(d.t, 0.16, 0.82) ** 1.4, a = fall * 1.5, back = d.z > 0 ? 1 : -1;
  rig.reset(); model.rotation.set(a * d.z, 0, -a * d.x); model.position.set(0, 0.11 * fall, 0);
  const bend = kneel * (1 - 0.72 * fall); rig.move('pelvis', 0, -0.42 * bend, 0.1 * bend);
  for (const [k, s] of [['l', -1], ['r', 1]]) {
    rig.turn(`thigh_${k}`, 1.05 * bend + 0.12 * fall * (s + 1), 0, s * 0.16 * fall); rig.turn(`calf_${k}`, -1.9 * bend - 0.35 * fall * (s + 1), 0, 0);
    rig.turn(`upperarm_${k}`, -0.24 * fall * back, 0, s * (0.25 - 0.55 * fall)); rig.turn(`lowerarm_${k}`, 0.6 * bend - 0.12 * fall * back, 0, s * 0.2); rig.curl(k, 0.45);
  }
  rig.turn('spine_01', -0.22 * bend, 0, 0); rig.turn('spine_02', -0.2 * bend + 0.06 * fall, 0.1 * fall, 0.08 * fall); rig.turn('neck_01', -0.35 * bend + 0.15 * fall * back, 0.35 * fall, 0); rig.turn('head', -0.1 * bend, 0.3 * fall, 0);
}
