// Moves the body: acceleration and friction, jump with buffer and coyote time, slopes, ground snap, small steps, collision.
import { Vector3, MathUtils } from 'three';
const UP = new Vector3(0, 1, 0), DOWN = new Vector3(0, -1, 0), STICK = 0.5, WALKABLE = 0.7;
export function createMotor(p, ctx, { tune, world, intent }, parts, stance, onLand) {
  const move = new Vector3(), before = new Vector3(), probe = new Vector3(), dir = new Vector3(), body = { radius: 0, height: 0 };
  let coyote = 0, climbY = 0, climbT = 0, stepWait = 0;

  function topSpeed() {
    const base = p.sprinting ? tune.sprint : tune[p.stance === 'stand' || p.stance === 'slide' ? 'walk' : p.stance];
    return base * (intent.forward < 0 ? tune.back : 1) * (ctx.weapons?.mobility ?? 1) * (1 - p.adsAmount * (1 - tune.ads));
  }
  function accelerate(dt) {
    const v = p.vel, wish = intent.wish, wants = wish.lengthSq() > 0, max = topSpeed(); let speed = Math.hypot(v.x, v.z);
    if (p.grounded && speed > 0) { // below stopSpeed friction stays constant: a clean stop instead of a long crawl
      const loss = tune.friction * dt * (wants ? tune.moveFriction * speed : Math.max(speed, tune.stopSpeed)), k = Math.max(0, 1 - loss / speed); v.x *= k; v.z *= k;
    }
    if (wants) { const add = MathUtils.clamp(max * 1.02 - (v.x * wish.x + v.z * wish.z), 0, (p.grounded ? tune.accel : tune.airAccel) * dt); v.x += wish.x * add; v.z += wish.z * add; }
    speed = Math.hypot(v.x, v.z); if (p.grounded && speed > max) { const k = Math.max(max / speed, 1 - tune.overspeedDrag * dt); v.x *= k; v.z *= k; }
  }
  function tryJump() {
    if (intent.jumpBuffer <= 0) return;
    if (intent.forward > 0 && parts.mantle.tryStart()) { intent.jumpBuffer = 0; if (p.stance === 'slide') parts.slide.cancel('mantle'); return; }
    if (coyote <= 0) return;
    if (p.stance === 'slide') parts.slide.cancel('jump');
    intent.jumpBuffer = 0; if (p.stance !== 'stand' && !stance.standUp()) return;
    p.vel.y = tune.jump; p.grounded = false; coyote = climbT = 0; ctx.events.emit('player:jump', {});
  }
  // An edge up to stepHeight in front of a blocked body is climbed instead of stopping it.
  function findStep() {
    const reach = tune.radius + 0.1, top = p.pos.y + tune.stepHeight + 0.05; dir.copy(intent.wish).normalize();
    if (world.raycast(probe.set(p.pos.x, top, p.pos.z), dir, reach + 0.05)) return false;
    const hit = world.raycast(probe.addScaledVector(dir, reach), DOWN, tune.stepHeight); if (!hit || hit.normal.y < WALKABLE) return false;
    if (world.raycast(probe.copy(hit.point).addScaledVector(UP, 0.05), UP, p.height - 0.05)) return false;
    climbY = hit.point.y; climbT = 0.1 + 0.5 / Math.max(1, Math.hypot(p.vel.x, p.vel.z)); return true;
  }
  function snapDown() {
    const hit = world.raycast(probe.set(p.pos.x, p.pos.y + 0.3, p.pos.z), DOWN, 0.3 + tune.snapDown); if (!hit || hit.normal.y < WALKABLE) return false;
    const y = Math.min(p.pos.y, hit.point.y + tune.radius * (1 / hit.normal.y - 1)); // already lower than the slope allows: rolling over its crest
    p.stepOffset += p.pos.y - y; p.pos.y = y; p.groundNormal.copy(hit.normal); return true;
  }
  function collide(dt) { body.radius = tune.radius; body.height = p.height; return world.capsuleMove(p.pos, move, dt, body); }

  function onGround(dt) {
    const v = p.vel, n = p.groundNormal, climbing = climbT > 0 && intent.wish.lengthSq() > 0;
    before.copy(p.pos);
    if (climbing) {
      climbT -= dt; move.set(v.x, MathUtils.clamp((climbY + 0.01 - p.pos.y) / dt, 0, tune.stepSpeed), v.z); collide(dt); n.copy(UP); v.y = 0; return;
    }
    climbT = 0; // Follow the slope and press along its normal, so the body neither hops downhill nor creeps while it stands.
    move.set(v.x - n.x * STICK, -(n.x * v.x + n.z * v.z) / n.y - n.y * STICK, v.z - n.z * STICK);
    const r = collide(dt), want = Math.hypot(v.x, v.z) * dt, gone = Math.hypot(p.pos.x - before.x, p.pos.z - before.z);
    stepWait -= dt;
    if (want > 1e-4 && gone < want * 0.6 && stepWait <= 0 && intent.wish.lengthSq() > 0) { if (findStep()) { p.grounded = true; v.y = 0; return; } stepWait = 0.05; }
    v.x = move.x + n.x * STICK; v.z = move.z + n.z * STICK; v.y = 0;
    if (r.grounded) n.copy(r.normal); else if (!snapDown()) { p.grounded = false; n.copy(UP); }
  }
  function inAir(dt) {
    const v = p.vel, half = tune.gravity * dt / 2; v.y = Math.max(v.y - half, -tune.maxFall); const fall = -v.y; // half steps: same jump height at any frame rate
    move.copy(v); const r = collide(dt); v.copy(move);
    if (r.grounded && v.y < 2) { p.grounded = true; p.groundNormal.copy(r.normal); v.y = 0; if (fall > tune.landMin) onLand(fall); } else v.y -= half;
  }
  return {
    reset() { coyote = climbT = stepWait = 0; p.groundNormal.copy(UP); p.stepOffset = 0; },
    step(dt) {
      coyote = p.grounded ? tune.coyote : coyote - dt;
      if (!p.mantling) tryJump();
      if (p.mantling) { parts.mantle.update(dt); p.grounded = !p.mantling; if (p.grounded) p.groundNormal.copy(UP); return; }
      if (p.stance === 'slide') parts.slide.update(dt); else accelerate(dt);
      if (p.grounded) onGround(dt); else inAir(dt);
    },
  };
}
