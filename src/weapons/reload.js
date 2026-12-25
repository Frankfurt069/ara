// Hook "reload" (specialist: reload). Basic version: tilts the weapon and moves the magazine or bolt. See hooks.js for the interface.
// Timing and ammo belong to machine.js. Optional extra for exact sound timing: phases(id, kind) -> [[name, share 0..1], ...]
// kinds: 'tactical' 'empty' 'shellstart' 'shell' 'shellend' 'shellendempty' 'pump' 'bolt'. Sounds exist for the names magout magin bolt pump shell; 'eject' throws the case; others are free
const bell = (p, a, b, c, d) => (p <= a || p >= d ? 0 : p < b ? ease((p - a) / (b - a)) : p < c ? 1 : 1 - ease((p - c) / (d - c))), ease = (x) => x * x * (3 - 2 * x);
export function create(w) {
  return {
    update() {
      const m = w.machine, p = m.progress, { layers: { action: l }, parts, hands } = w.rig;
      if (m.action === 'reload') {
        const tilt = m.stage ? (m.stage === 'start' ? ease(p) : m.stage === 'end' ? 1 - ease(p) : 1) : bell(p, 0, 0.18, 0.82, 1); l.rotation.set(0.22 * tilt, 0.1 * tilt, -0.35 * tilt); l.position.set(-0.02 * tilt, 0.02 * tilt, 0.02 * tilt);
        if (!m.stage) { const out = bell(p, 0.16, 0.32, 0.46, 0.62); parts.magazine.position.y -= 0.3 * out; hands.l.position.lerp(w.rig.model.local.magazine.pos, bell(p, 0.05, 0.16, 0.64, 0.8)); hands.l.position.y -= 0.3 * out; if (m.kind === 'empty') parts.bolt.position.z += 0.04 * bell(p, 0.7, 0.76, 0.78, 0.82); }
        else if (m.stage === 'shell') hands.l.position.lerp(w.rig.model.local.ejection.pos, bell(p, 0, 0.4, 0.6, 1));
      } else if (m.action === 'cycle') { const b = bell(p, 0.12, 0.38, 0.44, 0.7); parts.bolt.position.z += 0.07 * b; l.rotation.set(0.05 * b, 0, -0.07 * b); if (!w.current.stats.reload.tactical) hands.l.position.z += 0.07 * b; }
      else if (m.action === 'melee') { const b = bell(p, 0, 0.28, 0.36, 1); l.position.set(-0.06 * b, 0.05 * b, -0.2 * b); l.rotation.set(0.5 * b, 0.9 * b, 0.4 * b); }
      else if (m.action === 'inspect') { const b = bell(p, 0, 0.15, 0.8, 1); l.position.set(-0.06 * b, 0.05 * b, 0); l.rotation.set(0.25 * b, (0.9 - ease(p) * 0.5) * b, (-0.5 + ease(p) * 0.9) * b); }
    },
  };
}
