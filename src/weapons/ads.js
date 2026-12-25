// Hook "ads" (specialist: ads). Basic version: moves the aim node onto the camera axis. See hooks.js for the interface.
import * as THREE from 'three';
export function create(w) {
  const goal = new THREE.Vector3(); let shown = 0;
  return {
    update() {
      const rig = w.rig, a = w.machine.ads, k = a * a * (3 - 2 * a), l = rig.layers.ads, v = w.current.stats.view; shown = k; if (k <= 0) return;
      goal.copy(rig.model.local.aim.pos).negate(); l.position.lerp(goal, k); l.rotation.x *= 1 - k; l.rotation.y *= 1 - k; l.rotation.z *= 1 - k; rig.fov = THREE.MathUtils.lerp(v.fov, v.adsFov, k);
    },
    get amount() { return shown; },
  };
}
