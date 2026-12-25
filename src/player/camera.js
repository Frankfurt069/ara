// First-person camera: mouse look, eye height, head bob, landing, strafe tilt, peek lean, recoil, shake and field of view.
// Rules it follows
//  - Mouse counts of a frame reach the picture of that frame, unfiltered. Nothing here ever smooths p.yaw or p.pitch.
//  - The crosshair stays honest: walking and aiming only shift the eye (centimetres) and roll it; pitch and yaw wobble only in a sprint, on impact or in a shake.
//  - Bullets leave along the camera axis, so what recoil does to the view is what it does to the aim.
//  - All springs are solved exactly per frame: the same motion at 30 or 240 fps, no objects created while playing.
// Settings: sensitivity, adsSensitivity, invertY, fov, cameraShake (0 also switches the bob off), optional viewBob 0..1 to set the bob on its own.
// Also written here: p.bob, so that p.bob * 1.6 is a multiple of PI at every footfall (the weapon bobs in step with the sound), and
// p.view, read only: { phase, foot -1 left / +1 right, drop (metres), shake 0..1, lean -1..1, sprint 0..1 }.
// Actions leanL / leanR (no key by default) peek sideways by up to CAMERA.lean.reach.
import { Vector3, MathUtils } from 'three';
const { damp, clamp, lerp, degToRad, radToDeg } = MathUtils, ASPECT = 16 / 9, BOB_UNIT = 1.6;

// Live copy in TUNING.camera; a TUNING.camera in tuning.js overrides single groups. Metres, radians, seconds, horizontal degrees.
export const CAMERA = Object.freeze({
  countToRad: 0.0021, pitchLimit: 1.53,
  // spring speed (1/s) of the eye height for the stance that is being entered
  eyeSpeed: { stand: 19, crouch: 23, slide: 27, prone: 12, dead: 13 }, duckNod: 0.0014,
  // head bob: half the travel. y vertical, x sideways, roll, pitch, yaw
  bob: {
    walk: { y: 0.0085, x: 0.0075, roll: 0.0022, pitch: 0, yaw: 0 }, sprint: { y: 0.017, x: 0.0165, roll: 0.008, pitch: 0.0036, yaw: 0.003 },
    crouch: { y: 0.0075, x: 0.011, roll: 0.0035, pitch: 0, yaw: 0 }, prone: { y: 0.007, x: 0.024, roll: 0.012, pitch: 0.0015, yaw: 0.004 },
  },
  bobAds: 0.14, // share of the eye movement left while aiming; rotation goes to zero
  breath: { rate: 1.5, y: 0.0013, tiredRate: 3.4, tiredY: 0.0042, tiredPitch: 0.0011, fill: 7, empty: 5 },
  // tilt per m/s sideways, per m/s of speed change, and when turning in a sprint (per m/s2 of cornering)
  tilt: { side: 0.0025, start: 0.0014, nod: 0.0016, corner: 0.001, cornerMax: 0.02, ads: 0.35 },
  land: { dip: 0.25, dipMin: 0.012, nod: 0.052, roll: 0.012, hard: 13, curve: 1.4, shakeFrom: 8.5, air: 0.0034 },
  lean: { reach: 0.34, drop: 0.045, roll: 0.17, speed: 17, margin: 0.2 },
  // gain: radians of view per rad/s given to addRecoil (0.045 = what the first version did). hold: decay per second while shots keep coming,
  // back: decay afterwards, wait: seconds after a shot before the view starts to come back.
  recoil: { gain: 0.045, hold: 1.7, back: 9.5, wait: 0.1, ease: 0.12, max: 0.35, roll: 0.0075, shove: 0.009, punch: 0.02 },
  shake: { pitch: 0.042, yaw: 0.032, roll: 0.062, move: 0.036, rate: 10, ads: 0.45 },
  hurt: { roll: 0.02, pitch: 0.012, full: 45 },
  fov: { sprint: 6, sprintIn: 6.5, sprintOut: 9, fallFrom: 7, fall: 0.7, fallMax: 7 },
});

// Damped spring, exact solution for any frame time. kick(a) is an impulse whose peak is a.
class Spring {
  constructor(speed, damping, x = 0) { this.x = x; this.v = 0; this.w = speed; this.z = damping; const r = Math.sqrt(Math.max(0, 1 - damping * damping)); this.unit = speed * (r > 1e-6 ? Math.exp((damping / r) * Math.atan2(r, damping)) : Math.E); }
  kick(peak) { this.v += peak * this.unit; }
  step(goal, dt, w = this.w) {
    const z = this.z, a = z * w, d = this.x - goal, e = Math.exp(-a * dt), v = this.v;
    if (z >= 1) { const q = v + w * d; this.x = goal + e * (d + q * dt); this.v = e * (v - q * w * dt); return this.x; }
    const wd = w * Math.sqrt(1 - z * z), c = Math.cos(wd * dt), s = Math.sin(wd * dt);
    this.x = goal + e * (d * c + ((v + a * d) / wd) * s); this.v = e * (v * c - ((a * v + w * w * d) / wd) * s); return this.x;
  }
  set(x = 0) { this.x = x; this.v = 0; }
}
// Smooth 1D noise, about -1 to 1, from a small table; each channel reads a different part of it.
const TABLE = Float32Array.from({ length: 256 }, (_, i) => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return (s - Math.floor(s)) * 2 - 1; });
const noise = (t) => { const i = Math.floor(t), f = t - i, a = TABLE[i & 255] * f, b = TABLE[(i + 1) & 255] * (f - 1); return (a + (b - a) * f * f * (3 - 2 * f)) * 2.2; };
const rumble = (t, channel) => (noise(t + channel * 37.3) + noise(t * 2.3 + channel * 71.9) * 0.45) / 1.2;

export function create(p, ctx, { tune, world }) {
  const { camera, input, settings } = ctx, c = (tune.camera = { ...CAMERA, ...tune.camera });
  const view = (p.view = { phase: 0, foot: 1, drop: 0, shake: 0, lean: 0, sprint: 0 }), side = new Vector3(), from = new Vector3();
  const eye = new Spring(19, 1, tune.eyes.stand), dip = new Spring(17, 0.72), nod = new Spring(15, 0.78), landRoll = new Spring(14, 0.7), peek = new Spring(17, 1);
  const shotRoll = new Spring(46, 0.5), shotFov = new Spring(52, 0.62), shove = new Spring(48, 0.7), hurtRoll = new Spring(15, 0.6), hurtPitch = new Spring(20, 0.6);
  // Recoil: aim* is where the shots have pushed the view, kick* follows it within about 30 ms with a trace of overshoot.
  const kickP = new Spring(96, 0.78), kickY = new Spring(96, 0.78); let aimP = 0, aimY = 0, sinceShot = 9;
  const bob = { y: 0, x: 0, roll: 0, pitch: 0, yaw: 0 }, KEYS = Object.keys(bob);
  let phase = 0, footfall = 0, pull = 0, trauma = 0, clock = 0, breathAt = 0, tired = 0, tilt = 0, lagX = 0, lagZ = 0, lean = 0, airLag = 0;
  let sprintFov = 0, fallFov = 0, zoom = 1, lastYaw = 0, corner = 0, locked = false;

  const feel = () => clamp(settings.cameraShake ?? 1, 0, 1), bobbing = () => clamp(settings.viewBob ?? feel(), 0, 1);
  // Step events mark the real footfalls: pull the phase onto the next multiple of PI, alternating feet.
  ctx.events.on('player:step', () => { footfall++; pull = footfall * Math.PI - phase; view.foot = footfall & 1 ? 1 : -1; });
  ctx.events.on('player:hurt', (e) => {
    const k = Math.min(1, (e?.amount ?? 0) / c.hurt.full) * feel(); let right = Math.random() < 0.5 ? -1 : 1, front = 1;
    if (e?.fromPos) { const x = e.fromPos.x - p.pos.x, z = e.fromPos.z - p.pos.z, d = Math.hypot(x, z) || 1, sn = Math.sin(p.yaw), cs = Math.cos(p.yaw); right = (x * cs - z * sn) / d; front = (-x * sn - z * cs) / d; }
    const calm = 1 - p.adsAmount * 0.7; hurtRoll.kick(right * k * c.hurt.roll * calm); hurtPitch.kick(front * k * c.hurt.pitch * calm); // away from the hit
  });

  // Pulling against the recoil uses up the recoil first, so the view does not sink below the target when the shooting stops.
  // The sum stays exactly what the mouse asked for: only the bookkeeping moves from the recoil offset to the aim.
  function absorb(moved, kick, aim) {
    if (moved * kick.x >= 0) return 0;
    return Math.sign(kick.x) * Math.min(Math.abs(kick.x), Math.abs(moved), Math.max(0, aim * Math.sign(kick.x)));
  }
  function updateLean(dt, sn, cs) {
    const wants = ctx.state === 'playing' && p.alive && p.grounded && !p.sprinting && !p.mantling && (p.stance === 'stand' || p.stance === 'crouch'); let goal = wants ? +input.down('leanR') - +input.down('leanL') : 0;
    if (goal !== 0) { // never put the eye into a wall
      const hit = world.raycast(from.set(p.pos.x, p.pos.y + eye.x, p.pos.z), side.set(cs * goal, 0, -sn * goal), c.lean.reach + c.lean.margin);
      if (hit) goal *= clamp((hit.distance - c.lean.margin) / c.lean.reach, 0, 1);
    }
    lean = peek.step(goal, dt, c.lean.speed); if (goal === 0 && Math.abs(lean) < 1e-4) { peek.set(); lean = 0; } view.lean = lean;
  }
  function updateBob(dt, speed) {
    const moving = p.grounded && !p.mantling && p.stance !== 'slide' && p.alive, style = c.bob[p.sprinting ? 'sprint' : p.stance] ?? c.bob.walk, top = p.sprinting ? tune.sprint : p.stance === 'stand' ? tune.walk : tune[p.stance] ?? tune.walk;
    const amount = moving ? Math.min(1, speed / top) : 0;
    for (let i = 0; i < KEYS.length; i++) bob[KEYS[i]] = damp(bob[KEYS[i]], style[KEYS[i]] * amount, moving ? 8 : 11, dt);
    if (moving) { const fix = pull * (1 - Math.exp(-7 * dt)); pull -= fix; phase += (speed * dt * Math.PI) / (p.sprinting ? tune.strideSprint : tune.strideWalk) + fix; }
    p.bob = phase / BOB_UNIT; view.phase = phase;
  }

  return {
    look() {
      const m = input.mouse; if (input.locked !== locked) { locked = input.locked; if (locked) return; } // the frame that grabs the pointer may carry a jump
      const sens = c.countToRad * settings.sensitivity * lerp(1, settings.adsSensitivity * (ctx.weapons?.zoomSens ?? 0.75), p.adsAmount);
      if (m.dx !== 0) { const d = -m.dx * sens, a = absorb(d, kickY, aimY); p.yaw += d + a; kickY.x -= a; aimY -= a; }
      if (m.dy !== 0) {
        const d = clamp(p.pitch - m.dy * sens * (settings.invertY ? -1 : 1), -c.pitchLimit, c.pitchLimit) - p.pitch, a = absorb(d, kickP, aimP);
        p.pitch += d + a; kickP.x -= a; aimP -= a;
      }
    },
    addRecoil(pitch, yaw = 0) {
      const r = c.recoil, a = pitch * r.gain, b = yaw * r.gain; aimP = clamp(aimP + a, -r.max, r.max); aimY = clamp(aimY + b, -r.max, r.max); sinceShot = 0;
      const k = Math.min(1, Math.sqrt(Math.abs(a) / 0.05)) * feel(), hip = 1 - p.adsAmount * 0.45; // an assault rifle gives about 0.4, a sniper rifle 1
      shotRoll.kick((Math.random() < 0.5 ? -1 : 1) * (0.6 + Math.random() * 0.4) * k * r.roll * hip); shotFov.kick(k * r.punch * hip); shove.kick(k * r.shove * hip);
    },
    shake(amount) { if (amount > 0) trauma = Math.min(1, trauma + amount * (settings.cameraShake ?? 1)); },
    land(speed) {
      const l = c.land, k = clamp((speed - tune.landMin) / (l.hard - tune.landMin), 0, 1) ** l.curve, calm = (0.4 + 0.6 * feel()) * (1 - p.adsAmount * 0.55);
      dip.kick(-(l.dipMin + l.dip * k) * calm); nod.kick(-(0.002 + l.nod * k) * calm); landRoll.kick(view.foot * l.roll * k * calm);
      if (speed > l.shakeFrom) this.shake(Math.min(0.6, (speed - l.shakeFrom) * 0.09));
    },
    reset() {
      for (const s of [dip, nod, landRoll, peek, shotRoll, shotFov, shove, hurtRoll, hurtPitch, kickP, kickY]) s.set(); eye.set(tune.eyes[p.stance] ?? tune.eyes.stand);
      for (const k of KEYS) bob[k] = 0; aimP = aimY = trauma = tired = tilt = lagX = lagZ = lean = airLag = sprintFov = fallFov = corner = phase = pull = 0; footfall = 0; sinceShot = 9; lastYaw = p.yaw;
      view.phase = view.drop = view.shake = view.lean = view.sprint = 0; view.foot = 1;
    },
    update(frame, rig) {
      const dt = ctx.state === 'paused' ? 0 : frame, ads = p.adsAmount, hip = 1 - ads, v = p.vel, sn = Math.sin(p.yaw), cs = Math.cos(p.yaw), speed = Math.hypot(v.x, v.z), motion = bobbing(), sliding = p.stance === 'slide';
      clock += dt;
      // Eye height. A landing and the lag of the head behind a jump sit on top.
      const height = eye.step(rig.eye, dt, p.alive ? c.eyeSpeed[p.stance] ?? c.eyeSpeed.stand : c.eyeSpeed.dead);
      airLag = damp(airLag, p.grounded ? 0 : clamp(-v.y * c.land.air, -0.03, 0.045), 13, dt);
      const drop = (view.drop = dip.step(0, dt) + airLag * motion), landNod = nod.step(0, dt), landTilt = landRoll.step(0, dt);
      updateLean(dt, sn, cs); updateBob(dt, speed);

      // Breathing: hardly there at rest, clearly there after a long sprint, gone from the crosshair while aiming.
      const b = c.breath, effort = p.sprinting ? 1 : 0; tired = clamp(tired + (effort ? dt / b.fill : -dt / b.empty), 0, 1); breathAt += dt * lerp(b.rate, b.tiredRate, tired);
      const breathing = Math.sin(breathAt), breathY = p.alive ? breathing * lerp(b.y, b.tiredY, tired) * (1 - ads * 0.8) * motion : 0;

      // Lowest right after the foot comes down, sideways over the standing foot.
      const at = phase - 0.35, up = -Math.cos(2 * at) - 0.18 * Math.cos(4 * at + 0.8), sway = Math.sin(phase), shift = lerp(1, c.bobAds, ads) * motion, turn = hip * motion;
      const bobY = up * bob.y * shift, bobX = sway * bob.x * shift, bobRoll = -Math.sin(phase - 0.3) * bob.roll * turn, bobPitch = up * bob.pitch * turn, bobYaw = -Math.sin(phase + 0.5) * bob.yaw * turn;

      // Weight: tilt into the strafe, a small nod when starting and stopping, banking in fast corners.
      lagX = damp(lagX, v.x, 7, dt); lagZ = damp(lagZ, v.z, 7, dt); const dx = v.x - lagX, dz = v.z - lagZ, t = c.tilt;
      const right = v.x * cs - v.z * sn, surge = p.grounded ? -dx * sn - dz * cs : 0, jolt = dx * cs - dz * sn;
      if (dt > 0) { corner = damp(corner, p.sprinting ? clamp(((p.yaw - lastYaw) / dt) * speed * t.corner, -t.cornerMax, t.cornerMax) : 0, 8, dt); lastYaw = p.yaw; }
      tilt = damp(tilt, sliding || p.mantling ? 0 : -(right * t.side + jolt * t.start) * lerp(1, t.ads, ads), 13, dt);

      // Recoil: stays up while shots keep coming, then flows back.
      const r = c.recoil; sinceShot += dt; const ease = clamp((sinceShot - r.wait) / r.ease, 0, 1), keep = Math.exp(-lerp(r.hold, r.back, ease) * dt); aimP *= keep; aimY *= keep;
      const recoilP = kickP.step(aimP, dt), recoilY = kickY.step(aimY, dt);

      const q = c.shake; trauma = Math.max(0, trauma - dt * (0.75 + trauma)); view.shake = trauma; let sp = 0, sy = 0, sr = 0, sx = 0, sh = 0;
      if (trauma > 0) { const k = trauma ** 1.5 * lerp(1, q.ads, ads), n = clock * q.rate; sp = rumble(n, 1) * k * q.pitch; sy = rumble(n, 2) * k * q.yaw; sr = rumble(n, 3) * k * q.roll; sx = rumble(n, 4) * k * q.move; sh = rumble(n, 5) * k * q.move; }

      const x = bobX + sx + lean * c.lean.reach, back = shove.step(0, dt), y = Math.max(0.14, height + drop + bobY + breathY + sh - lean * lean * c.lean.drop);
      p.eye.set(p.pos.x + cs * x + sn * back + rig.x, p.pos.y + y + rig.y, p.pos.z - sn * x + cs * back + rig.z);
      camera.position.copy(p.eye);
      const duck = eye.v * c.duckNod * hip * motion, start = -surge * t.nod * hip * motion;
      camera.rotation.set(
        clamp(p.pitch + recoilP + rig.pitch + landNod + bobPitch + sp + duck + start + hurtPitch.step(0, dt) + (p.alive ? breathing * b.tiredPitch * tired * hip * motion : 0), -1.56, 1.56),
        p.yaw + recoilY + rig.yaw + bobYaw + sy,
        (tilt + corner) * (0.35 + 0.65 * motion) + rig.roll + bobRoll + landTilt + shotRoll.step(0, dt) + hurtRoll.step(0, dt) + sr - lean * c.lean.roll, 'YXZ');

      // Field of view. settings.fov is horizontal at 16:9. Zooming runs in image scale, not in degrees, so it is even from hip to scope.
      const f = c.fov, run = p.sprinting ? clamp((speed - tune.walk * 0.9) / Math.max(0.5, tune.sprint - tune.walk * 0.9), 0, 1) : 0; sprintFov = damp(sprintFov, run, run > sprintFov ? f.sprintIn : f.sprintOut, dt); view.sprint = sprintFov;
      fallFov = damp(fallFov, p.grounded ? 0 : clamp((-v.y - f.fallFrom) * f.fall, 0, f.fallMax), 9, dt);
      const goal = ctx.weapons?.adsFov ?? 0.8; zoom = ads < 0.02 ? goal : damp(zoom, goal, 16, dt);
      const wide = Math.tan(degToRad(Math.min(150, settings.fov + sprintFov * f.sprint + fallFov + rig.fov)) / 2), near = Math.tan(degToRad(settings.fov * zoom) / 2);
      const ver = radToDeg(2 * Math.atan((wide ** hip * near ** ads * (1 + shotFov.step(0, dt))) / ASPECT));
      if (Math.abs(ver - camera.fov) > 0.002) { camera.fov = ver; camera.updateProjectionMatrix(); }
      camera.updateMatrixWorld();
    },
  };
}
