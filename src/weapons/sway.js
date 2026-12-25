// Hook "sway" (specialist: recoil). Basic version: bob, turn lag, sprint pose, raise and lower. See hooks.js for the interface.
import * as THREE from 'three';
const { damp, clamp } = THREE.MathUtils;
export function create(w, ctx) {
  let lagX = 0, lagY = 0, dip = 0, time = 0;
  return {
    on(name, a) { if (name === 'land') dip = Math.min(0.05, a * 0.006); },
    update(dt) {
      const m = w.machine, mo = w.motion, l = w.rig.layers.sway, free = 1 - m.ads * 0.9, move = Math.min(1.5, ctx.player?.moveAmount ?? 0) * free, ph = (ctx.player?.bob ?? 0) * 1.6, s = m.sprint * m.sprint * (3 - 2 * m.sprint); time += dt;
      lagX = damp(lagX, clamp(mo.yawRate * 0.012, -0.07, 0.07), 12, dt); lagY = damp(lagY, clamp(-mo.pitchRate * 0.012, -0.07, 0.07), 12, dt); dip = damp(dip, 0, 9, dt);
      const down = m.action === 'raise' ? (1 - m.progress) ** 2 : m.action === 'lower' ? m.progress ** 2 : 0;
      l.position.set(Math.cos(ph) * 0.007 * move + s * 0.02, -Math.abs(Math.sin(ph)) * 0.008 * move + Math.sin(time * 1.5) * 0.0012 * free - dip * free - s * 0.03 - down * 0.24, 0);
      l.rotation.set(lagY * free - s * 0.28 - down * 0.8, lagX * free + s * 0.62, Math.cos(ph) * 0.012 * move + s * 0.18 - mo.side * 0.004 * free);
    },
  };
}
