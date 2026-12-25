import { Vector3 } from 'three';
// Camera behind the results: a slow move through the quiet yard instead of the view of the fallen player.
const FROM = [-20, 5.6, 13], TO = [-16.5, 6.2, 13.6], LOOK = [6, 2.2, -8];
export function createShot(ui) {
  const { ctx } = ui, a = new Vector3(), b = new Vector3(); let on = false, t = 0;
  return {
    start() { if (on || !ctx.debug || ctx.debug.pinned || !ctx.world?.layout) return; on = ctx.debug.pinned = true; t = 0; },
    stop() { if (!on) return; on = false; ctx.debug.pinned = false; },
    update(dt) {
      if (!on) return; t += dt; const cam = ctx.camera, k = ui.prefs.ui.reducedMotion ? 0.5 : 0.5 - 0.5 * Math.cos((t / 60) * Math.PI); cam.position.lerpVectors(a.fromArray(FROM), b.fromArray(TO), k); cam.up.set(0, 1, 0); cam.lookAt(a.fromArray(LOOK));
      if (cam.fov !== 42) { cam.fov = 42; cam.updateProjectionMatrix(); } cam.updateMatrixWorld();
    },
  };
}
