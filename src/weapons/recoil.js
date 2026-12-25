// Hook "recoil" (specialist: recoil). Basic version: one spring for the weapon, pattern-driven camera kick. See hooks.js for the interface.
const RAD = Math.PI / 180;
export function create(w, ctx) {
  let z = 0, vz = 0, r = 0, vr = 0;
  return {
    on(name, i) {
      if (name === 'reset' || name === 'switch') { z = vz = r = vr = 0; return; } if (name !== 'shot') return;
      const c = w.current.stats.recoil, p = c.pattern[i < c.pattern.length ? i : i % c.pattern.length], k = 1 + (c.ads - 1) * w.machine.ads;
      // The player's camera spring peaks at about 0.045 s times the angular velocity it is given.
      ctx.player?.addRecoil?.((c.pitch * p[1] * k * RAD) / 0.045, ((c.yaw * p[0] + (Math.random() - 0.5) * c.yaw * 0.5) * k * RAD) / 0.045); vz += 0.55 + c.pitch * 0.25; vr += 0.5 + c.pitch * 0.9;
    },
    update(dt) {
      const n = Math.max(1, Math.ceil(dt / 0.008)), h = dt / n; for (let i = 0; i < n; i++) { vz -= (z * 520 + vz * 32) * h; z += vz * h; vr -= (r * 420 + vr * 28) * h; r += vr * h; }
      const l = w.rig.layers.recoil, hip = 1 - w.machine.ads * 0.75; l.position.set(0, 0, z); l.rotation.x = r * hip; if (w.machine.sinceShot < 0.05 && !w.current.stats.cycle) w.rig.parts.bolt.position.z += 0.035 * (1 - w.machine.sinceShot / 0.05);
    },
  };
}
