// Default slide: one burst in the movement direction with light drag. Replaced by ../slide.js when that file exists.
import { MathUtils } from 'three';
export function create(p, ctx, { tune, intent }) {
  let left = 0, cooldown = 0, roll = 0;
  const end = () => { left = 0; if (p.stance === 'slide') p.stance = 'stand'; };
  return {
    tryStart() {
      const speed = Math.hypot(p.vel.x, p.vel.z);
      if (!p.grounded || cooldown > 0 || speed < tune.slideMin) return false;
      const k = Math.max(1, tune.slideSpeed / speed); p.vel.x *= k; p.vel.z *= k;
      p.stance = 'slide'; left = tune.slideTime; cooldown = tune.slideCooldown; ctx.events.emit('player:slide', {});
      return true;
    },
    update(dt) {
      const k = Math.exp(-tune.slideDrag * dt); p.vel.x *= k; p.vel.z *= k;
      if ((left -= dt) <= 0) p.stance = intent.crouchHeld ? 'crouch' : 'stand';
    },
    tick(dt) { cooldown -= dt; },
    cancel: end,
    reset() { end(); cooldown = 0; roll = 0; },
    camera(rig, dt) { const on = p.stance === 'slide'; roll = MathUtils.damp(roll, on ? 0.075 : 0, 9, dt); rig.roll += roll; if (on) rig.fov += 8; },
  };
}
