// Hook "sway": everything the body does to the weapon. Breathing, steps, sprint, tactical sprint, jump, landing, slide, mantle, walls, turning, drawing and putting away.
// Weight and poses: hands/moves.js. Two kinds of motion lie on top of each other:
//   poses   where the weapon is held; blended by state, so they never fight each other
//   inertia small motions through springs, turned about the shoulder at the hip and about the eye point while aiming
// While aiming the sight stays honest: bullets follow the camera axis, so the weapon may shift by fractions of a millimetre and roll about the
// line of sight, but it points where the bullet goes as soon as the mouse rests.
import * as THREE from 'three';
import { movesOf, Spring, noise, ease, soft, blend, add, turnAbout, BODY } from './hands/moves.js';
const { clamp, damp, lerp } = THREE.MathUtils;
// Half the travel of one step: x, y, z, pitch, yaw, roll.
// Kept small on purpose: the weapon is held firmly, the rhythm is felt more than seen.
const WALK = [0.0032, 0.0024, 0.0014, 0.0024, 0.0032, 0.0045], CROUCH = [0.0036, 0.0019, 0.001, 0.002, 0.0035, 0.007], PRONE = [0.01, 0.0045, 0.0045, 0.008, 0.018, 0.028], SPRINT = [0.018, 0.0095, 0.007, 0.026, 0.05, 0.034], TACTICAL = [0.013, 0.013, 0.009, 0.05, 0.03, 0.034];
const zero = () => [0, 0, 0, 0, 0, 0];

export function create(w, ctx) {
  const moves = movesOf(w, ctx), { settle } = moves, pose = zero(), step = zero(), style = zero(), pivot = new THREE.Vector3(), hip = new THREE.Vector3();
  const turnY = new Spring(), turnX = new Spring(), turnZ = new Spring(), sideX = new Spring(21, 0.95), sideZ = new Spring(20, 0.92), surge = new Spring(20, 0.9), air = new Spring(18, 0.85);
  let breath = 0, drift = Math.random() * 90, amount = 0, lagS = 0, lagF = 0, wasSprint = 0, wasAction = '', drawn = false, foot = 1, rough = 0;
  const inertia = [turnY, turnX, turnZ, sideX, sideZ, surge, air];
  const kick = (x, y, z, rx, ry, rz) => { settle.x.kick(x); settle.y.kick(y); settle.z.kick(z); settle.rx.kick(rx); settle.ry.kick(ry); settle.rz.kick(rz); };
  const bobbing = () => { const s = ctx.settings ?? {}, v = clamp(s.viewBob ?? s.cameraShake ?? 1, 0, 1); return 0.3 + 0.7 * v; };
  // A footfall is a small blow: the heavier the weapon, the more it nods.
  ctx.events?.on?.('player:step', (e) => { foot = -foot; const s = w.machine.sprint, k = Math.min(1.5, (e?.speed ?? 4) / 4.7) * (0.6 + 1.1 * s) * moves.feel.heavy * bobbing(); kick(0.0002 * foot * k, -0.0009 * k, 0.0003 * k, -0.0018 * k, 0, 0.0014 * foot * k); });
  ctx.events?.on?.('player:slide', () => { const h = moves.feel.heavy; kick(-0.006, -0.024 * h, -0.012, -0.05 * h, 0.03, 0.09); });
  ctx.events?.on?.('player:slide:end', () => kick(0, 0.008, 0.004, 0.022, 0, -0.035));
  ctx.events?.on?.('player:mantle:hand', () => kick(0.006, -0.012, 0.004, 0.02, 0, -0.05));
  return {
    moves, get tactical() { return moves.tactical; }, get boost() { return moves.boost; },
    on(name, a) {
      const h = moves.feel.heavy;
      if (name === 'land') { const k = clamp((a - 2) / 10, 0, 1); kick(0.002 * foot, -(0.006 + 0.036 * k) * h, 0.003 + 0.009 * k, -(0.012 + 0.08 * k) * h, 0, foot * (0.006 + 0.032 * k)); }
      else if (name === 'jump') kick(0, -0.006 * h, 0.002, -0.017 * h, 0, 0.006);
      else if (name === 'reset') { moves.clear(); for (const s of inertia) s.clear(); amount = lagS = lagF = 0; }
      else if (name === 'switch') drawn = false;
    },
    update(dt) {
      moves.update(dt); const m = w.machine, mo = w.motion, p = ctx.player, f = moves.force, l = w.rig.layers.sway, { feel } = moves, h = feel.heavy, aim = w.hooks?.ads?.amount ?? ease(m.ads), free = 1 - aim, mag = Math.max(1, w.sight?.mag ?? 1), calm = 1 - moves.brace * 0.65;
      const run = ease(m.sprint) * free, tac = moves.tactical * run, slide = moves.slide * free * (1 - run), climb = moves.mantle;

      // ---- where the weapon is held ----
      pose.fill(0); const set = feel.pose; add(pose, BODY.crouch, moves.crouch * free * (1 - run)); add(pose, BODY.prone, moves.prone * free); add(pose, BODY.calm, moves.calm * free * (1 - moves.crouch * 0.5));
      blend(pose, set.wall, moves.wall * free * (1 - run)); blend(pose, BODY.slide, slide); blend(pose, set.sprint, run); blend(pose, set.tactical, tac);
      if (climb > 0) { const long = feel.carry === 'pistol' ? 0.8 : 1; blend(pose, moves.kind === 'vault' ? BODY.vault : moves.kind === 'hop' ? BODY.hop : BODY.climb, ease(climb) * long); }
      // Drawing: up quickly, then the weight has to be caught. Putting away: slow to leave the shoulder, then it falls.
      if (m.action === 'raise') { const q = Math.min(1, m.t / m.current.stats.raise); blend(pose, set.raise, (1 - q) ** 2 * (1 + 0.5 * q)); if (!drawn && q > 0.55) { drawn = true; kick(0.002, -0.007 * h, -0.003, 0.03 * h, -0.02, -0.03); } }
      else if (m.action === 'lower') { const q = m.progress; blend(pose, set.lower, q * q * (1.6 - 0.6 * q)); } else if (wasAction === 'raise') drawn = false;
      wasAction = m.action;
      // Into and out of a sprint the weapon swings a little past its place.
      const goes = m.sprint > wasSprint + 1e-6 ? 1 : m.sprint < wasSprint - 1e-6 ? -1 : 0; if (goes && (wasSprint === 0 || wasSprint === 1)) kick(goes * -0.004, -0.006 * h, 0.004, goes * -0.03 * h, goes * 0.045 * h, goes * 0.03); wasSprint = m.sprint;
      l.position.set(pose[0], pose[1], pose[2]); l.rotation.set(pose[3], pose[4], pose[5]);

      // ---- steps: the phase comes from the player, so weapon, camera and sound share every footfall ----
      const walking = f.walk ?? Math.min(1, p?.moveAmount ?? 0); amount = f.walk !== undefined ? walking : damp(amount, walking, 11, dt); const ph = f.phase ?? (p?.bob ?? 0) * 1.6, at = ph - 0.62, B = bobbing();
      for (let i = 0; i < 6; i++) { let k = lerp(WALK[i], CROUCH[i], moves.crouch); k = lerp(k, PRONE[i], moves.prone); k = lerp(k, SPRINT[i], run); style[i] = lerp(k, TACTICAL[i], tac); }
      const S = Math.sin(ph - 0.3), C = Math.cos(2 * at) + 0.22 * Math.cos(4 * at + 0.8), k = amount * B * (0.82 + 0.18 * h), sight = aim * k * calm * (mag > 1 ? 0.55 : 1);
      step[0] = S * style[0] * k * free + S * 0.0011 * sight; step[1] = -C * style[1] * k * free - C * 0.0008 * sight; step[2] = Math.sin(2 * at + 0.6) * style[2] * k * free;
      step[3] = -Math.cos(2 * at - 0.7) * style[3] * k * free; step[4] = Math.sin(ph - 0.95) * style[4] * k * free; step[5] = -Math.sin(ph - 0.65) * style[5] * k * free - Math.sin(ph - 0.5) * 0.0035 * sight;

      // ---- breathing: never the same twice, deeper after a sprint, almost held while aiming ----
      const t = moves.tired; breath += dt * lerp(1.35, 3.6, t); drift += dt * (0.32 + 0.3 * t); const b = Math.sin(breath) + 0.16 * Math.sin(breath * 2 + 0.7), hold = 0.6 * free * lerp(1, 2.7, t) * (1 - run * 0.7) * h * B, fine = (aim * lerp(1, 2.2, t) * calm * h) / Math.sqrt(mag);
      step[0] += noise(drift) * (0.0011 * hold + 0.00022 * fine); step[1] += b * (0.0015 * hold + 0.00032 * fine) + noise(drift + 31) * 0.0007 * hold; step[2] += b * 0.0009 * hold;
      step[3] += Math.sin(breath - 0.55) * 0.0034 * hold + noise(drift * 1.3 + 57) * 0.0024 * hold; step[4] += noise(drift * 1.1 + 83) * 0.0036 * hold; step[5] += noise(drift * 0.8 + 17) * (0.0055 * hold + 0.0012 * fine);

      // ---- weight: the muzzle trails a turn, swings through when it stops, and leans into it ----
      const g = feel.front, lively = lerp(1, 1.4, aim); turnY.w = turnX.w = (25 / Math.sqrt(g)) * lively; turnZ.w = (21 / Math.sqrt(g)) * lively; turnY.z = turnX.z = lerp(0.86, 0.95, aim); turnZ.z = lerp(0.88, 0.95, aim);
      const yr = f.yawRate ?? mo.yawRate, pr = f.pitchRate ?? mo.pitchRate, ty = turnY.step(-soft(yr * 0.016 * g, 0.07), dt), tx = turnX.step(-soft(pr * 0.014 * g, 0.055), dt), tz = turnZ.step(soft(yr * 0.01 * g, 0.06), dt), stiff = 1 - tac * 0.5, near = 0.028 / mag;
      step[4] += ty * (free * stiff + aim * near); step[3] += tx * (free * stiff + aim * near); step[5] += tz * (free * 0.8 + aim * 0.22) ; step[0] += -ty * (0.16 * free + 0.012 * aim); step[1] += tx * (0.13 * free + 0.012 * aim);
      // Strafing, starting and stopping.
      const side = f.side ?? mo.side, fwd = mo.forward, down = mo.grounded ? 1 : 0.4; lagS = damp(lagS, side, 7, dt); lagF = damp(lagF, fwd, 7, dt);
      const sx = sideX.step(clamp(side, -6, 6), dt), jolt = sideZ.step(clamp(side - lagS, -4, 4) * down, dt), push = surge.step(clamp(fwd - lagF, -5, 5) * down, dt), walkFree = free * (1 - run * 0.6);
      step[0] += -(sx * 0.0007 + jolt * 0.0011 * h) * walkFree; step[5] += -(sx * 0.0045 + jolt * 0.0045 * h) * walkFree - sx * 0.0014 * aim; step[4] += jolt * 0.002 * h * walkFree;
      step[2] += push * 0.0014 * h * walkFree + clamp(fwd, -5, 7) * 0.0009 * walkFree; step[3] += push * 0.0022 * h * walkFree; step[1] -= Math.abs(sx) * 0.0006 * walkFree;
      // In the air: left behind on the way up, floating on the way down.
      const a = air.step(f.air ?? (mo.grounded || p?.mantling ? 0 : clamp(mo.up, -9, 6)), dt); step[1] += -a * (0.0022 * free + 0.0003 * aim) * h; step[3] += -a * 0.0065 * free * h; step[5] += a * 0.004 * free;
      // Sliding: the ground is felt through the whole body.
      rough += dt * (p?.slide?.speed ?? 0) * 3.1; const shake = moves.slide * Math.min(1, (p?.slide?.speed ?? 0) / 8) * B * lerp(1, 0.12, aim); step[1] += noise(rough) * 0.0045 * shake; step[0] += noise(rough + 41) * 0.003 * shake; step[5] += noise(rough * 0.8 + 11) * 0.03 * shake; step[3] += noise(rough * 0.9 + 71) * 0.014 * shake * free;
      // Leaning round a corner: the weapon stays more upright than the head.
      const lean = f.lean ?? p?.view?.lean ?? 0; step[5] += lean * 0.085 * free; step[0] += lean * 0.008 * free;

      // Blows of any kind. While aiming little of them is left, and next to nothing of what would turn the sight away.
      const move = lerp(1, 0.2, aim), tilt = lerp(1, 0.05 / mag, aim), roll = lerp(1, 0.3, aim);
      turnAbout(l, pivotOf(aim), step[0] + settle.x.step(0, dt) * move, step[1] + settle.y.step(0, dt) * move, step[2] + settle.z.step(0, dt) * move, step[3] + settle.rx.step(0, dt) * tilt, step[4] + settle.ry.step(0, dt) * tilt, step[5] + settle.rz.step(0, dt) * roll);
    },
  };
  /** Shoulder at the hip (the wrist for pistols), the eye point while aiming: there a turn cannot move the sight off the line. */
  function pivotOf(aim) { const m = w.rig.model.local; if (moves.feel.carry === 'pistol') hip.set(0, -0.03, 0.05); else hip.copy(m.butt.pos).multiplyScalar(0.55); return pivot.copy(hip).lerp(m.aim.pos, aim); }
}
