// Slide: a short push, a flat stretch at top speed, then friction that bites harder and harder until the body is back at running pace.
// Slopes: gravity acts along the ground. Downhill the friction stops growing (and fades), so a slide carries on to the bottom; uphill it dies early.
// Ways out: jump (keeps the speed), crouch again, a fresh press of sprint, a wall, or running out of speed.
// Crouch pressed in the air, or just before the cooldown ends, is remembered and starts the slide at the first possible moment.
// p.slide is a read-only view for weapons, audio and effects: { amount 0..1, time, speed, lean, grade, surface }.
// Events: player:slide { surface, speed } at the start, player:slide:end { reason, speed }; both payload objects are reused.
import { Vector3, MathUtils } from 'three';
const { clamp, damp, lerp } = MathUtils, DOWN = new Vector3(0, -1, 0);

// Peak speed, length, entry speed and cooldown come from TUNING (slideSpeed, slideTime, slideMin, slideCooldown). The rest is here;
// TUNING.slide holds the live copy, and a TUNING.slide in tuning.js overrides single values.
export const SLIDE = Object.freeze({
  // speed curve
  launch: 0.09, exitSpeed: 4.3, curve: 1.2, // seconds to reach the peak; end speed, m/s; growth of the friction (0 constant, 1 linear)
  maxSpeed: 12, overDrag: 1.4,              // cap on long slopes, m/s; drag per m/s above slideSpeed
  tired: 0.3, recover: 0.8,                 // share of the push left right after the cooldown; seconds until it is whole again
  steer: 0.95, brake: 1.4,                  // rad/s with full sideways input; extra friction while pulling back
  // slopes, as grade (rise over run)
  holdGrade: 0.14, uphill: 1.6,             // downhill grade on which friction stops growing; how much faster it grows uphill
  // leaving and entering
  airTime: 0.45, buffer: 0.25, cancelDelay: 0.12, jumpKeep: 0.94, jumpSpeed: 8.4, wallLoss: 0.5,
  // camera, radians, metres, horizontal degrees
  lean: 0.074, leanTurn: 0.045, kickPitch: 0.36, kickDrop: 0.75, nod: 0.0009, fov: 7, rumble: 0.0034,
  // how freely a surface slides and how rough it feels
  friction: { metal: 0.88, glass: 0.85, wood: 0.95, water: 1.12, dirt: 1.14, salt: 1.05, fabric: 1.1 },
  rough: { concrete: 1, metal: 0.55, glass: 0.4, wood: 0.75, water: 0.6, dirt: 1.35, salt: 1.25, fabric: 0.6 },
});

// Damped spring in steps of at most 1/240 s, so it looks the same at every frame rate.
const spring = () => ({ x: 0, v: 0, step(target, k, c, dt) { const n = Math.max(1, Math.ceil(dt * 240 - 1e-6)), h = dt / n; for (let i = 0; i < n; i++) { this.v += ((target - this.x) * k - this.v * c) * h; this.x += this.v * h; } return this.x; }, clear() { this.x = this.v = 0; } });

export function create(p, ctx, { tune, world, intent }) {
  const s = (tune.slide = { ...SLIDE, ...tune.slide }), { settings } = ctx, probe = new Vector3();
  const view = (p.slide = { amount: 0, time: 0, speed: 0, lean: 0, grade: 0, surface: 'concrete' });
  const started = { surface: 'concrete', speed: 0 }, ended = { reason: '', speed: 0 };
  const roll = spring(), pitch = spring(), drop = spring();
  let cooldown = -9, launch = 0, push = 0, wear = 0, air = 0, last = 0, turn = 0, slowing = 0, feelIn = 0, travelled = 0;
  let queued = false, queueLeft = 0, heldOut = false;
  // Direction of travel; keeps its last value while the camera swings back.
  let dx = 0, dz = -1;

  const on = () => p.stance === 'slide', groundSpeed = () => Math.hypot(p.vel.x, p.vel.z), mobility = () => ctx.weapons?.mobility ?? 1;
  // Heavy weapons sprint slower and must still be able to slide.
  const minSpeed = () => Math.min(tune.slideMin, tune.sprint * mobility() * 0.85);
  // Downhill positive, along the direction of travel.
  const gradeNow = () => { const n = p.groundNormal; return n.y > 0.3 ? clamp((n.x * dx + n.z * dz) / n.y, -1, 1) : 0; };
  function feel() { p.surface = view.surface = world.raycast(probe.set(p.pos.x, p.pos.y + 0.4, p.pos.z), DOWN, 1)?.surface ?? 'concrete'; feelIn = 0.1; }

  function begin() {
    const v = p.vel, speed = groundSpeed(); dx = v.x / speed; dz = v.z / speed; view.grade = gradeNow();
    const fresh = lerp(s.tired, 1, clamp(-cooldown / s.recover, 0, 1)) * clamp(1 + view.grade * 1.5, 0, 1), peak = Math.max(speed, lerp(speed, tune.slideSpeed * lerp(1, mobility(), 0.6), fresh));
    push = (peak - speed) / s.launch; launch = s.launch; wear = air = turn = slowing = view.time = 0; last = view.speed = speed; cooldown = tune.slideCooldown; queued = heldOut = false;
    p.stance = 'slide'; p.sprinting = false; feel(); pitch.v -= s.kickPitch; drop.v -= s.kickDrop;
    started.surface = p.surface; started.speed = speed; ctx.events.emit('player:slide', started);
  }
  function finish(reason, stance = intent.crouchHeld ? 'crouch' : 'stand') {
    if (!on()) return;
    p.stance = stance; heldOut = stance === 'crouch'; launch = turn = slowing = 0; ended.reason = reason; ended.speed = groundSpeed(); ctx.events.emit('player:slide:end', ended);
  }
  // A remembered press waits on the ground for the cooldown and for speed, at most s.buffer; after that it means crouch, as it would have at once.
  function startQueued() {
    if (!queued || !p.grounded) return;
    if (p.mantling || p.stance !== 'stand') { queued = false; return; }
    if (cooldown <= 0 && groundSpeed() >= minSpeed()) begin(); else if (queueLeft <= 0 || !intent.sprint) { queued = false; p.stance = 'crouch'; heldOut = intent.crouchHeld; }
  }

  return {
    tryStart() {
      if (p.mantling || p.stance !== 'stand') return false;
      const speed = groundSpeed(), least = minSpeed();
      if (p.grounded && cooldown <= 0 && speed >= least) { begin(); return true; }
      if (p.grounded ? !intent.sprint || cooldown > s.buffer || speed < least * 0.6 : speed < least) return false;
      queued = true; queueLeft = s.buffer; return true;
    },
    update(dt) {
      const v = p.vel; let speed = groundSpeed(); view.time += dt;
      if (speed < 0.5 || (last > 3 && speed < last * s.wallLoss)) { // ran into something
        if (last > 5) { pitch.v -= last * 0.05; p.shake(0.12); } finish('wall'); return;
      }
      dx = v.x / speed; dz = v.z / speed;
      if (!p.grounded) { // over an edge: fly on without friction, a longer fall ends the slide and may start the next one
        slowing = turn = 0; last = view.speed = speed;
        if ((air += dt) > s.airTime) { queued = intent.crouchHeld; queueLeft = s.buffer; finish('air', 'stand'); } return;
      }
      air = 0; view.grade = damp(view.grade, gradeNow(), 22, dt); if ((feelIn -= dt) <= 0) feel();
      const before = speed, down = view.grade, wish = intent.wish, along = wish.x * dx + wish.z * dz, side = wish.z * dx - wish.x * dz; // side: + is to the right
      if (launch > 0) { const h = Math.min(dt, launch); launch -= h; speed += push * h; } else {
        const span = Math.max(0.1, tune.slideTime - s.launch);
        wear = clamp(wear + dt / span * (down > 0 ? Math.max(-0.7, 1 - down / s.holdGrade) : 1 - down * s.uphill), 0, 1);
        const grip = (tune.slideSpeed - s.exitSpeed) / span * (s.curve + 1) * wear ** s.curve * (s.friction[p.surface] ?? 1) * (1 + (along < -0.4 ? s.brake : 0));
        speed -= (grip + Math.max(0, speed - tune.slideSpeed) * s.overDrag) * dt;
      }
      speed = clamp(speed + tune.gravity * down / (1 + down * down) * dt, 0, s.maxSpeed); slowing = (before - speed) / dt;
      turn = clamp(side, -1, 1) * s.steer; const c = Math.cos(turn * dt), k = Math.sin(turn * dt), x = dx; dx = x * c - dz * k; dz = dz * c + x * k;
      v.x = dx * speed; v.z = dz * speed; last = view.speed = speed; travelled += speed * dt;
      if (speed <= s.exitSpeed) finish('slow');
    },
    // Once per frame before the stance changes.
    tick(dt) {
      cooldown = Math.max(-9, cooldown - dt);
      if (on()) { if (intent.sprintPressed && intent.forward > 0 && view.time > s.cancelDelay) finish('sprint', 'stand'); return; }
      if (queued) { if (p.grounded || !intent.crouchHeld) queueLeft -= dt; if (p.grounded) startQueued(); else if (queueLeft <= 0) queued = false; }
      // Crouch was held through the whole slide: letting go while sprint is held runs on without another key press.
      if (heldOut && !intent.crouchHeld) { heldOut = false; if (p.stance === 'crouch' && intent.sprint) p.stance = 'stand'; }
    },
    land() { if (queued) { queueLeft = s.buffer; startQueued(); } },
    cancel(reason) {
      if (reason === 'jump' && on()) { const speed = groundSpeed(), k = Math.min(1, Math.max(s.jumpSpeed, speed * s.jumpKeep) / Math.max(speed, 0.01)); p.vel.x *= k; p.vel.z *= k; drop.v += 0.35; }
      queued = false; finish(reason, 'stand'); heldOut = false;
    },
    reset() {
      if (on()) p.stance = 'stand';
      cooldown = -9; launch = push = wear = air = last = turn = slowing = feelIn = 0; queued = heldOut = false;
      view.amount = view.time = view.speed = view.lean = view.grade = 0; roll.clear(); pitch.clear(); drop.clear();
    },
    camera(rig, dt) {
      const active = on(), pace = clamp(view.speed / tune.slideSpeed, 0, 1.2), motion = clamp(settings.cameraShake, 0, 1), calm = (1 - p.adsAmount * 0.6) * (0.35 + 0.65 * motion);
      view.amount = damp(view.amount, active ? 1 : 0, active ? 14 : 10, dt); if (view.amount < 1e-4) view.amount = 0;
      // The body leans about its direction of travel, so the tilt turns into nodding when the eyes look sideways and flips when they look back.
      view.lean = roll.step(active ? s.lean * (0.5 + 0.5 * pace) - turn * s.leanTurn : 0, 150, 17, dt);
      const nod = pitch.step(active ? -clamp(slowing, 0, 26) * s.nod : 0, 170, 19, dt), dip = drop.step(0, 190, 20, dt);
      const sn = Math.sin(p.yaw), cs = Math.cos(p.yaw), ahead = -(sn * dx + cs * dz), right = cs * dx - sn * dz;
      // Ground rumble follows the distance covered, not the clock: it slows down together with the body.
      const shake = p.grounded ? view.amount * Math.min(1, pace) * (s.rough[view.surface] ?? 1) * s.rumble * settings.cameraShake * (1 - p.adsAmount * 0.75) : 0, d = travelled;
      rig.roll += view.lean * ahead * calm + (Math.sin(d * 4.3 + 0.7) + Math.sin(d * 7.9) * 0.6) * shake * 0.5;
      rig.pitch += (nod * ahead - view.lean * right * 0.45) * calm + Math.sin(d * 6.1 + 2) * shake * 0.35;
      rig.y += dip * calm + (Math.sin(d * 5.3) + Math.sin(d * 8.9 + 1.3) * 0.7) * shake;
      rig.fov += s.fov * view.amount * pace;
    },
  };
}
