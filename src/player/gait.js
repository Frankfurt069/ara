// Distance walked: step events with the surface underfoot, and the values that camera and weapons use for bobbing.
import { Vector3, MathUtils } from 'three';
const DOWN = new Vector3(0, -1, 0);
export function createGait(p, ctx, { tune, world }) {
  const probe = new Vector3(), last = { surface: 'concrete', speed: 0 }; let sinceStep = 0;
  const feelGround = () => (p.surface = world.raycast(probe.set(p.pos.x, p.pos.y + 0.4, p.pos.z), DOWN, 1)?.surface ?? 'concrete');
  return {
    feelGround,
    reset() { sinceStep = 0; p.moveAmount = 0; },
    update(dt) {
      const walking = p.grounded && !p.mantling && p.stance !== 'slide', speed = Math.hypot(p.vel.x, p.vel.z);
      p.moveAmount = MathUtils.damp(p.moveAmount, walking ? speed / tune.walk : 0, 10, dt); if (!walking) return;
      p.bob += speed * dt; sinceStep += speed * dt;
      if (sinceStep > (p.sprinting ? tune.strideSprint : tune.strideWalk)) { sinceStep = 0; last.surface = feelGround(); last.speed = speed; ctx.events.emit('player:step', last); }
    },
  };
}
