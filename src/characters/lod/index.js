// Levels of detail: one mesh per part is visible, chosen by the size of the soldier in the picture. Phones never show the finest one.
import * as THREE from 'three';
const NEAR = 11, FAR = 30, KEEP = 1.12, eye = new THREE.Vector3(); // metres at a field of view of 60 degrees; KEEP: a level is left later than it is entered
export function create({ ctx }) {
  const least = ctx.mobile ? 1 : 0, far = ctx.mobile ? 14 : FAR, show = (c, level) => { c.level = level; for (const m of c.meshes) if (m.userData.levels !== false) m.visible = m.userData.lod === Math.min(level, c.levels); };
  return {
    attach(c) { c.levels ??= Math.max(...c.meshes.map((m) => m.userData.lod ?? 0)); c.level = -1; },
    tick(c, dt) {
      if (c.levels) {
        const cam = ctx.camera, zoom = Math.tan(THREE.MathUtils.degToRad(cam.fov ?? 60) / 2) / 0.577, d = eye.setFromMatrixPosition(cam.matrixWorld).distanceTo(c.root.position) * zoom, k = (at, l) => (c.level >= l ? at / KEEP : at);
        const level = Math.max(ctx.lodLeast ?? least, d > k(far, 2) ? 2 : d > k(NEAR, 1) ? 1 : 0); if (level !== c.level) show(c, level);
      }
      return dt || 1e-4;
    },
  };
}
