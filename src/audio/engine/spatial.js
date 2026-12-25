// Listener, distance loss, air absorption and occlusion.
import { clamp, smooth, zoneKey } from './util.js';
import { zoneInfo } from '../zones.js';

export function createSpatial(ac, ctx, open) {
  const { Vector3 } = ctx.THREE, l = ac.listener, src = new Vector3(), dir = new Vector3(), from = new Vector3();
  let camera = ctx.camera, rays = 0;
  const s = { x: 0, y: 1.7, z: 0, zone: 'kristallhof', indoor: false, setCamera(c) { if (c) camera = c; },
    /** Once per frame: move the ears to the camera and refill the ray budget. */
    update() {
      rays = 6; if (!camera) return;
      const e = camera.matrixWorld.elements; s.x = e[12]; s.y = e[13]; s.z = e[14];
      if (!Number.isFinite(s.x + s.y + s.z + e[8] + e[4])) return;
      if (l.positionX) {
        l.positionX.value = s.x; l.positionY.value = s.y; l.positionZ.value = s.z;
        l.forwardX.value = -e[8]; l.forwardY.value = -e[9]; l.forwardZ.value = -e[10]; l.upX.value = e[4]; l.upY.value = e[5]; l.upZ.value = e[6];
      } else { l.setPosition(s.x, s.y, s.z); l.setOrientation(-e[8], -e[9], -e[10], e[4], e[5], e[6]); }
      s.zone = s.zoneOf(s.x, s.y, s.z); s.indoor = zoneInfo(s.zone).indoor;
    },
    zoneOf(x, y, z) { const w = ctx.world; if (!w?.zoneAt) return 'kristallhof'; src.set(x, y, z); try { return zoneKey(w.zoneAt(src)); } catch { return 'kristallhof'; } },
    distance(x, y, z) { const a = x - s.x, b = y - s.y, c = z - s.z; return Math.sqrt(a * a + b * b + c * c); },
    /** Loss with distance: 1 inside `near`, inverse law after it, faded to nothing at `far`. */
    loss(def, d) { if (d <= def.near) return 1; if (d >= def.far) return 0; return (def.near / (def.near + def.rolloff * (d - def.near))) * (1 - smooth(def.far * 0.6, def.far, d)); },
    /** Low-pass cutoff from air and walls. */
    cutoff(d, occ) { const air = open / (1 + (d / 55) ** 1.6); return clamp(air * (900 / open) ** (occ * 0.85), 220, open); },
    /** 0 = in the open, about 0.55 = sound finds a way over the obstacle, 1 = closed off. Returns -1 when this frame's rays are used up. */
    occlusion(x, y, z) {
      const w = ctx.world; if (!w?.raycast) return 0; if (rays <= 0) return -1;
      from.set(s.x, s.y, s.z); src.set(x, y, z); dir.subVectors(src, from); const d = dir.length(); if (d < 1.5) return 0;
      dir.multiplyScalar(1 / d); rays--;
      try {
        if (!w.raycast(from, dir, d - 0.6)) return 0; // stop short: impacts and steps sit on a surface
        rays--; src.y += 2.2; dir.subVectors(src, from); const d2 = dir.length(); dir.multiplyScalar(1 / d2);
        return w.raycast(from, dir, d2 - 0.6) ? 1 : 0.55;
      } catch { return 0; }
    },
  };
  return s;
}
