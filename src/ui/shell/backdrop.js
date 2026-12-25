import * as THREE from 'three';
// Camera behind the main menu: slow travelling shots through the Salzwerk. The player system leaves the camera alone while ctx.debug.pinned is set.
// The menu module replaces it with ui.backdrop.use({ update(camera, dt, t) }) and gives it back with ui.backdrop.use(null).
const SHOTS = [ // from, to, look at (from), look at (to), vertical fov
  [[12, 1.5, 19.5], [8.5, 1.7, 18], [-8, 3.4, -4], [-9, 3.6, -5], 40],
  [[33, 2.4, 9], [31, 2.1, 5], [8, 3, -6], [6, 3.4, -8], 38],
];
const HOLD = 16;
export function createBackdrop(ui) {
  const { ctx } = ui, a = new THREE.Vector3(), b = new THREE.Vector3(); let t = 0, on = false, custom = null;
  const tour = { update(cam, dt, time) {
    const [p0, p1, l0, l1, fov] = SHOTS[Math.floor(time / HOLD) % SHOTS.length], x = (time % HOLD) / HOLD, k = ui.prefs.ui.reducedMotion ? 0.5 : x; cam.position.lerpVectors(a.fromArray(p0), b.fromArray(p1), k); a.fromArray(l0).lerp(b.fromArray(l1), k); cam.up.set(0, 1, 0); cam.lookAt(a); if (cam.fov !== fov) { cam.fov = fov; cam.updateProjectionMatrix(); }
  } };
  return { use(c) { custom = c; t = 0; }, get active() { return on; },
    update(dt) {
      const want = ctx.state === 'menu' && !!ctx.debug; if (want !== on) { on = want; t = 0; if (ctx.debug) ctx.debug.pinned = on; }
      if (!on) return; ctx.debug.pinned = true; t += dt; try { (custom ?? tour).update(ctx.camera, dt, t); } catch (e) { console.error('[ui backdrop]', e); custom = null; } ctx.camera.updateMatrixWorld();
    } };
}
