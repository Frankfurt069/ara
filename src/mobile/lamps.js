import * as THREE from 'three';
// A phone pays for every lamp at every pixel. The lamps of the level are switched off and two real lights take over the nearest ones.
// Only while the player is near: without a shadow a lamp inside a hall would also light the roof from below.
const POOL = 2, V = new THREE.Vector3();
export function createLamps(scene) {
  const lamps = [], lights = []; scene.traverse((o) => { if ((o.isPointLight || o.isSpotLight || o.isRectAreaLight) && !o.name.startsWith('fx-')) lamps.push(o); });
  for (const l of lamps) { l.updateWorldMatrix(true, false); l.userData.at = l.getWorldPosition(new THREE.Vector3()); l.visible = false; l.castShadow = false; }
  for (let i = 0; i < Math.min(POOL, lamps.length); i++) { const p = new THREE.PointLight(0xffffff, 0, 10, 2); p.name = `phone-lamp-${i}`; p.userData.lamp = null; scene.add(p); lights.push(p); }
  let wait = 0;
  return { count: lamps.length,
    update(dt, camera) {
      if (!lights.length) return; wait -= dt;
      if (wait <= 0) { wait = 0.4; V.copy(camera.position); for (const l of lamps) l.userData.far = l.userData.at.distanceToSquared(V); lamps.sort((a, b) => a.userData.far - b.userData.far); const near = lamps.slice(0, lights.length);
        for (const p of lights) if (!near.includes(p.userData.lamp)) p.userData.leave = true; for (const n of near) if (!lights.some((p) => p.userData.lamp === n)) { const p = lights.find((x) => x.userData.leave && !x.userData.next); if (p) p.userData.next = n; } }
      for (const p of lights) { const u = p.userData; // fade out, move, fade in
        if (u.leave) { p.intensity -= (p.intensity + 1) * Math.min(1, dt * 7); if (p.intensity <= 0.5) { p.intensity = 0; u.lamp = u.next ?? u.lamp; u.next = null; u.leave = false; const l = u.lamp; if (l) { p.position.copy(l.userData.at); p.color.copy(l.color); p.distance = l.distance || 20; } } }
        else if (u.lamp) p.intensity += ((u.lamp.userData.far < Math.max(12, (u.lamp.distance || 20) * 1.3) ** 2 ? u.lamp.intensity : 0) - p.intensity) * Math.min(1, dt * 7); }
    } };
}
