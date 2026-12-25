// Default mantle: pulls the body over an edge between 0.55 m and 2.05 m. Replaced by ../mantle.js when that file exists.
import { Vector3, MathUtils } from 'three';
const UP = new Vector3(0, 1, 0), DOWN = new Vector3(0, -1, 0);
export function create(p, ctx, { world }) {
  const from = new Vector3(), to = new Vector3(), fwd = new Vector3(), o = new Vector3(); let t = 0, time = 1;
  return {
    tryStart() {
      fwd.set(-Math.sin(p.yaw), 0, -Math.cos(p.yaw));
      const wall = world.raycast(o.set(p.pos.x, p.pos.y + 0.6, p.pos.z), fwd, 0.95); if (!wall) return false;
      const top = world.raycast(o.set(p.pos.x, p.pos.y + 2.5, p.pos.z).addScaledVector(fwd, wall.distance + 0.35), DOWN, 2); if (!top || top.normal.y < 0.7) return false;
      const h = top.point.y - p.pos.y; if (h < 0.55 || h > 2.05) return false;
      if (world.raycast(o.copy(top.point).addScaledVector(top.normal, 0.05), UP, 1.2)) return false;
      from.copy(p.pos); to.copy(top.point); t = 0; time = 0.22 + h * 0.13; p.mantling = true; ctx.events.emit('player:jump', { mantle: true });
      return true;
    },
    update(dt) {
      t = Math.min(1, t + dt / time);
      const up = Math.min(1, t * 1.6), over = MathUtils.clamp((t - 0.45) / 0.55, 0, 1);
      p.pos.set(MathUtils.lerp(from.x, to.x, over), MathUtils.lerp(from.y, to.y + 0.03, 1 - (1 - up) ** 2), MathUtils.lerp(from.z, to.z, over));
      p.vel.set(0, 0, 0); if (t >= 1) p.mantling = false;
    },
    cancel() { p.mantling = false; },
    reset() { p.mantling = false; },
  };
}
