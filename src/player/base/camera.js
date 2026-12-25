// Default camera: mouse look, bob, landing dip, recoil springs, shake, FOV. Replaced by ../camera.js when that file exists.
import { MathUtils } from 'three';
const { damp, clamp, degToRad, radToDeg } = MathUtils;
export function create(p, ctx, { tune }) {
  const { camera, input, settings } = ctx, rec = { p: 0, y: 0, vp: 0, vy: 0 };
  let eye = tune.eyes.stand, dip = 0, dipV = 0, trauma = 0, tilt = 0, fov = settings.fov, clock = 0;
  return {
    // Reads the mouse movement of this very frame; no smoothing, so nothing is added to the input delay.
    look() {
      const zoom = settings.adsSensitivity * (ctx.weapons?.zoomSens ?? 0.75), sens = 0.0021 * settings.sensitivity * (1 - p.adsAmount * (1 - zoom));
      p.yaw -= input.mouse.dx * sens; p.pitch = clamp(p.pitch - input.mouse.dy * sens * (settings.invertY ? -1 : 1), -1.53, 1.53);
    },
    addRecoil(pitch, yaw) { rec.vp += pitch; rec.vy += yaw; },
    shake(a) { trauma = Math.min(1, trauma + a * settings.cameraShake); },
    land(speed) { dipV = Math.min(3.2, speed * 0.36); },
    reset() { rec.p = rec.y = rec.vp = rec.vy = dip = dipV = trauma = tilt = 0; eye = tune.eyes.stand; },
    update(dt, rig) {
      // Springs in steps of at most 1/120 s, so they behave the same at every frame rate.
      const n = Math.max(1, Math.ceil(dt * 120 - 1e-6)), h = dt / n;
      for (let i = 0; i < n; i++) {
        dipV -= (dip * 190 + dipV * 20) * h; dip += dipV * h;
        rec.vp -= (rec.p * 130 + rec.vp * 19) * h; rec.vy -= (rec.y * 130 + rec.vy * 19) * h; rec.p += rec.vp * h; rec.y += rec.vy * h;
      }
      clock += dt; trauma = Math.max(0, trauma - dt * 1.7); eye = damp(eye, rig.eye, 15, dt);
      const c = Math.cos(p.yaw), s = Math.sin(p.yaw), shake = trauma * trauma * 0.035;
      tilt = damp(tilt, p.stance === 'slide' ? 0 : -(p.vel.x * c - p.vel.z * s) * 0.0028, 9, dt);
      const amp = p.moveAmount * (1 - p.adsAmount * 0.85) * 0.016, sway = Math.cos(p.bob * 1.6) * amp, drop = Math.abs(Math.sin(p.bob * 1.6)) * amp * 1.5;
      p.eye.set(p.pos.x + c * sway + rig.x, p.pos.y + eye - dip * 0.3 - drop + rig.y, p.pos.z - s * sway + rig.z);
      camera.position.copy(p.eye);
      camera.rotation.set(clamp(p.pitch + rec.p + rig.pitch + Math.sin(clock * 41) * shake, -1.56, 1.56), p.yaw + rec.y + rig.yaw + Math.sin(clock * 37 + 1) * shake, tilt + rig.roll + Math.sin(clock * 29 + 2) * shake, 'YXZ');
      const hor = (settings.fov + (p.sprinting ? 5 : 0) + rig.fov) * (1 - p.adsAmount * (1 - (ctx.weapons?.adsFov ?? 0.8))); fov = damp(fov, hor, 18, dt);
      const ver = radToDeg(2 * Math.atan(Math.tan(degToRad(fov) / 2) / (16 / 9))); // settings.fov is horizontal at 16:9
      if (Math.abs(ver - camera.fov) > 0.01) { camera.fov = ver; camera.updateProjectionMatrix(); }
      camera.updateMatrixWorld();
    },
  };
}
