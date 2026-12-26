// Slow travelling shots through a map, for the menu of a safe start and for maps that name no place for the soldier.
// look.menu.shots = [[from, to, lookFrom, lookTo, fov]]; without them the test views of the layout are used, the camera drifting sideways.
import * as THREE from 'three';
const HOLD = 16;
export function createTour(ui, world) {
  const a = new THREE.Vector3(), b = new THREE.Vector3(), views = Object.entries(world.layout.views ?? {}).filter(([name]) => name !== 'over').map(([, v]) => v);
  const shots = world.look?.menu?.shots ?? views.map(([p, l]) => { const d = Math.hypot(l[0] - p[0], l[2] - p[2]) || 1, sx = (-(l[2] - p[2]) / d) * 0.35, sz = ((l[0] - p[0]) / d) * 0.35; return [[p[0] - sx, p[1], p[2] - sz], [p[0] + sx, p[1], p[2] + sz], l, l, 46]; });
  return { update(cam, dt, time) {
    const shot = shots[Math.floor(time / HOLD) % shots.length]; if (!shot) return; const [p0, p1, l0, l1, fov] = shot, k = ui.prefs.ui.reducedMotion ? 0.5 : (time % HOLD) / HOLD;
    cam.position.lerpVectors(a.fromArray(p0), b.fromArray(p1), k); a.fromArray(l0).lerp(b.fromArray(l1), k); cam.up.set(0, 1, 0); cam.lookAt(a); if (Math.abs(cam.fov - fov) > 1e-3) { cam.fov = fov; cam.updateProjectionMatrix(); }
  } };
}
