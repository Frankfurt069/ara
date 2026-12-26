// Hook "ads": from the hip to the eye. The state machine only counts from 0 to 1; this turns it into a movement with weight.
// The weapon leaves at once, arrives softly, comes up in a slight arc and is caught at the end. From `ads` = 1 on the aim point lies exactly on the camera axis.
import * as THREE from 'three';
import { movesOf } from './hands/moves.js';
const { lerp } = THREE.MathUtils;
export function create(w, ctx) {
  const moves = movesOf(w, ctx), goal = new THREE.Vector3(); let shown = 0, was = 0, caught = true;
  // Fast at the start, no jerk in either direction: raising and lowering run along the same curve.
  const curve = (a) => { const b = 1 - a; return 0.5 * a * a * (3 - 2 * a) + 0.5 * (1 - b * b * Math.sqrt(b)); };
  return {
    get amount() { return shown; },
    on(name) { if (name === 'reset' || name === 'switch') { was = shown = 0; caught = true; } },
    update() {
      moves.weigh(); const rig = w.rig, a = w.machine.ads, k = a <= 0 ? 0 : a >= 1 ? 1 : curve(a), l = rig.layers.ads, v = w.current.stats.view, h = moves.feel.heavy, s = moves.settle; shown = k;
      if (a < 0.6) caught = false; else if (!caught && a > 0.9 && a > was) { caught = true; s.y.kick(-0.0011 * h); s.z.kick(0.0022 * h); s.rz.kick(-0.007 * h); }
      if (a > 0 && was <= 0) { s.rx.kick(0.012 * h); s.z.kick(0.003); } else if (a < 1 && was >= 1) { s.y.kick(-0.0035 * h); s.rx.kick(-0.012 * h); } was = a; if (k <= 0) return;
      goal.copy(rig.model.local.aim.pos).negate(); const arc = 4 * k * (1 - k), kx = 1 - (1 - k) ** 1.35; // sideways first, then up into the line
      l.position.set(lerp(l.position.x, goal.x, kx), lerp(l.position.y, goal.y, k) - 0.006 * h * arc, lerp(l.position.z, goal.z, k) + 0.01 * arc);
      l.rotation.set(l.rotation.x * (1 - k) + 0.035 * h * arc, l.rotation.y * (1 - kx) + 0.018 * arc, l.rotation.z * (1 - k) - 0.075 * h * arc); rig.fov = lerp(v.fov, v.adsFov, k);
    },
  };
}
