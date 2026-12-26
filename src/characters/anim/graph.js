// Animation graph of the soldiers. Three parts that switch on one after the other (each falls back to the built-in pose code while the clips are missing):
//   base(c, dt)   legs, hips and spine from blended clips: idle, crouch, walk and run in every direction, sprint; feet planted by IK, step events
//   upper(c, dt)  additive aiming (chest and head are corrected towards the aim, whatever the legs do), weapon hold with both hands, recoil, hits, reload, throw
//   death(c, dt)  falls chosen by the direction of the shot, weapon drops out of the hand
// State per soldier: c.anim. Events: graph.on('step' | 'release', fn(event)); the event object is reused. No allocation while playing.
import * as THREE from 'three';
import { loadAnimations } from './library.js';
import { createFall } from './fall.js';
import { stance, inertia, readHit, hitSink, hitBody, footing, SIGNALS, signalPlace } from './layers.js';
const { clamp, smoothstep, damp, lerp } = THREE.MathUtils, Q = THREE.Quaternion, V = THREE.Vector3, PI = Math.PI, SIDES = ['l', 'r'];
const X = new V(1, 0, 0), Y = new V(0, 1, 0), I = new Q(), q = new Q(), q2 = new Q(), q3 = new Q(), qm = new Q(), qa = new Q(), qb = new Q(), e = new THREE.Euler(), v = new V(), t = new V(), al = new V(), si = new V(), pole = new V(), shoulder = new V(), hold = new V(), palm = new V(), m1 = new THREE.Matrix4();
const wrap = (a) => a - Math.round(a / (2 * PI)) * 2 * PI, ease = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
export const RELOAD = 2.1, STEP_TIME = 0.42;
const HIP_TURN = 0.95, SPINE = ['spine_01', 'spine_02', 'spine_03'];

/** One graph for all three hooks (src/characters/{locomotion,aim,death}/index.js). null when the clips cannot be loaded: the built-in poses stay. */
export function sharedGraph(shared) {
  return (shared.animGraph ??= loadAnimations(`${import.meta.env?.BASE_URL ?? '/'}animations/soldier.bin`).then((lib) => (shared.graph = createGraph(lib, () => shared.ctx.world))).catch((error) => { console.warn('[characters] animations', error); return null; }));
}

export function createGraph(lib, world = () => null) {
  const { clips, bones, index } = lib, pose = lib.pose(), over = lib.pose(), add = lib.pose(), listeners = { step: [], release: [] }, event = { character: null, side: 'l', pos: new V(), speed: 0, crouched: false };
  const LEGS = new Set(['thigh', 'calf', 'foot', 'ball'].flatMap((b) => [`${b}_l`, `${b}_r`])), BODY = bones.filter((b) => b !== 'pelvis' && !LEGS.has(b)), ARMS = SIDES.flatMap((s) => ['clavicle', 'upperarm', 'lowerarm', 'hand'].map((b) => `${b}_${s}`));
  const read = (p, b, out) => { const j = index[b] * 4; return out.set(p.q[j], p.q[j + 1], p.q[j + 2], p.q[j + 3]); };
  const emit = (name, c, side) => { const l = listeners[name]; if (!l.length) return; event.character = c; event.side = side; event.speed = c.motion.planar; event.crouched = c.motion.crouch > 0.5; c.rig.pos(name === 'release' ? 'hand_r' : `foot_${side}`, event.pos); for (const f of l) f(event); };

  function attach(c) {
    const a = (c.anim ??= { hitDir: 1, from: bones.map(() => new Q()), fromHips: new V(), turn: { l: 0, r: 0 }, hand: new V(), loose: new Float32Array(8), held: { p: new V(), q: new Q(), v: new V(), spin: new V() } });
    Object.assign(a, { move: 0, up: 1, back: 0, run: 0, sprint: 0, dir: 0, yaw: null, still: 0, turning: 0, half: -1, idle: (c.seed / 6.28) % 1, hit: 0, jolt: 0, fresh: true, hitClip: null, hitGain: 1, throwing: -1, released: false, signal: null, signalled: 0, was: undefined, struck: a.struck ?? {},  clip: null, fallen: 0, landed: false }); a.turn.l = a.turn.r = 0; magazine(c, null);
  }

  // ---- legs -------------------------------------------------------------------------------------------------------------------------------------
  function base(c, dt) {
    const a = c.anim, { rig, motion: m, motionState: s } = c, speed = m.planar; if (!a) return false;
    a.move = damp(a.move, smoothstep(speed, 0.08, 0.7), 14, dt);
    if (speed > 0.15) { const want = Math.atan2(-m.strafe, m.speed), d = wrap(want - a.dir); a.dir = wrap(a.dir + d * (a.move < 0.15 ? 1 : 1 - Math.exp(-13 * dt))); }
    // Forward clips serve up to about 100 degrees to the side, then the backward ones take over; the gap between the two limits stops flickering.
    const off = Math.abs(a.dir), backwards = a.goBack ? off > 1.45 : off > 1.85; a.goBack = backwards; a.back = damp(a.back, backwards ? 1 : 0, 12, dt);
    // Running straight ahead without shooting: the weapon comes down by itself.
    a.up = damp(a.up, m.ready * (speed > 4.4 && off < 0.7 && !m.firing ? 0 : 1), m.firing ? 16 : 8, dt); a.run = damp(a.run, smoothstep(speed, 1.9, 2.9), 9, dt); a.sprint = damp(a.sprint, smoothstep(speed, 4.1, 5.0) * (off < 0.7 ? 1 : 0) * (1 - 0.8 * a.up), 7, dt);

    const go = a.move, low = m.crouch, high = 1 - low, walk = high * (1 - a.run), fast = high * a.run, f = 1 - a.back, b = a.back, right = smoothstep(Math.abs(Math.sin(a.dir)), 0.3, 0.85), wSide = walk * right, wLine = walk * (1 - right);
    W[0] = wLine * f; W[1] = wLine * b; W[2] = a.dir > 0 ? wSide : 0; W[3] = a.dir > 0 ? 0 : wSide; W[4] = fast * f * (1 - a.sprint); W[5] = fast * b; W[6] = fast * f * a.sprint; W[7] = low * f; W[8] = low * b;
    // Length of a double step (left to left) as people walk at this speed. Each clip then gets the step length that lets its planted foot stand still on the ground.
    const length = lerp(0.75 + 0.5 * speed, 0.6 + 0.36 * speed, low), rate = clamp(speed / length, 0.45, 2.4), before = s.phase;
    if (go > 0.02) s.phase = (s.phase + rate * dt * smoothstep(speed, 0.02, 0.2)) % 1; const step = go > 0.3 && speed > 0.25 && dt > 0 ? (before < 0.5 && s.phase >= 0.5 ? 'r' : s.phase < before && before > 0.5 ? 'l' : null) : null;
    a.idle = (a.idle + dt / 3.4) % 1;

    pose.clear(); pose.add(clips.idle, a.idle, (1 - go) * high); pose.add(clips.crouch, a.idle, (1 - go) * low); let hipTurn = 0;
    for (let i = 0; i < 9; i++) {
      const w = W[i] * go; if (w < 1e-4) continue; const k = LOOP[i], path = wrap(a.dir - k.angle), hips = clamp(path * 0.62, -HIP_TURN, HIP_TURN); hipTurn += hips * w;
      pose.add(k, s.phase, w, path, hips, clamp(speed / Math.max(k.speed * k.duration * rate, 0.05), 0.2, 1.7));
    }
    pose.finish(); turnOnSpot(c, a, dt, go);

    const kneel = a.kneel = damp(a.kneel ?? 0, low * (1 - smoothstep(speed, 0.05, 0.35)), 12, dt); stance(pose, (1 - go) * high * lerp(0.35, 1, a.up), kneel); const L = inertia(c, a, dt), G = footing(c, a, world(), dt);
    const legs = (1 - go) * (a.turn.l + a.turn.r) * 0.36; rig.reset(); rig.move('pelvis', pose.hips[0] + m.lean * 0.07 - L.y * 0.25, pose.hips[1] + low * (1 - kneel) * lerp(0.05, 0.15, go) - 0.05 * a.sprint * go - Math.abs(L.x) * 0.16 + G.hips, pose.hips[2] + L.x * 0.22);
    for (const n of bones) read(pose, n, c.bones[n].quaternion);
    q.setFromAxisAngle(Y, hipTurn + legs); worldTurn(c, 'pelvis', q); q.setFromEuler(e.set(-L.x * 0.6, 0, -L.y * 0.6 - m.lean * 0.05)); worldTurn(c, 'pelvis', q);
    if (a.hitClip) flinch(c, a, dt, true);
    rig.refresh(); feet(c, a, go); if (step) emit('step', c, step); return true;
  }
  const LOOP = ['walk_f', 'walk_b', 'walk_l', 'walk_r', 'run_f', 'run_b', 'sprint', 'crouch_f', 'crouch_b'].map((n) => Object.assign(clips[n], { angle: Math.atan2(-clips[n].way[0], clips[n].way[1]) })), W = new Float32Array(9);

  /** Standing soldiers keep their feet where they are when the body turns, and step after it once the twist gets uncomfortable. */
  function turnOnSpot(c, a, dt, go) {
    const yaw = c.root.rotation.y, d = a.yaw === null ? 0 : wrap(yaw - a.yaw); a.yaw = yaw; if (go > 0.5 || Math.abs(d) > 1.2) { a.turn.l = damp(a.turn.l, 0, 12, dt); a.turn.r = damp(a.turn.r, 0, 12, dt); a.turning = 0; return; }
    if (!a.turning) { a.turn.l -= d; a.turn.r -= d; const lag = Math.abs(a.turn.l); a.still = Math.abs(d) > 0.002 ? 0 : a.still + dt; if (lag > 0.62 || (lag > 0.12 && a.still > 0.35)) { a.turning = 1e-6; a.first = a.turn.l > 0 ? 'r' : 'l'; a.t0l = a.turn.l; a.t0r = a.turn.r; } return; }
    // One foot after the other; the one on the side of the turn goes first.
    const was = a.turning; a.turning = Math.min(1, a.turning + dt / STEP_TIME); const one = ease(a.turning / 0.52), two = ease((a.turning - 0.48) / 0.52), L = a.first === 'l' ? one : two, R = a.first === 'l' ? two : one;
    a.t0l -= d * (1 - L); a.t0r -= d * (1 - R); a.turn.l = a.t0l * (1 - L); a.turn.r = a.t0r * (1 - R);
    if (was < 0.52 && a.turning >= 0.52) emit('step', c, a.first); if (a.turning >= 1) { a.turning = 0; emit('step', c, a.first === 'l' ? 'r' : 'l'); a.turn.l = a.turn.r = 0; }
  }

  /** Puts both feet where the blended clips want them. */
  function feet(c, a, go) {
    const { rig, model } = c; model.getWorldQuaternion(qm);
    for (const k of SIDES) {
      const o = k === 'l' ? 0 : 7, F = pose.feet, turn = a.turn[k] * (1 - go), lift = a.turning && go < 0.5 ? Math.sin(PI * clamp((a.turning - (a.first === k ? 0 : 0.48)) / 0.52, 0, 1)) * 0.055 : 0; q.setFromAxisAngle(Y, turn);
      t.set(F[o], F[o + 1] + lift + a.ground[k], F[o + 2]).applyQuaternion(q).applyMatrix4(model.matrixWorld); q2.set(F[o + 3], F[o + 4], F[o + 5], F[o + 6]).premultiply(q);
      // The knee points where the thigh of the clip points, pulled a little towards the toes.
      rig.pos(`thigh_${k}`, v); rig.pos(`calf_${k}`, pole); pole.sub(v); rig.pos(`foot_${k}`, al).sub(v).normalize(); pole.addScaledVector(al, -pole.dot(al)); if (pole.lengthSq() > 1e-6) pole.normalize(); else pole.set(0, 0, 0); al.set(k === 'l' ? -0.12 : 0.12, 0, -1).applyQuaternion(q2).applyQuaternion(qm); pole.addScaledVector(al, 0.6);
      rig.ik(`thigh_${k}`, `calf_${k}`, `foot_${k}`, t, pole); rig.setWorldQuat(`foot_${k}`, q3.copy(qm).multiply(q2).multiply(rig.rest[`foot_${k}`].mq));
    }
  }

  /** Turns a bone (with everything below it) by a rotation given in model space. Parents must be final. */
  function worldTurn(c, name, turn) { const o = c.bones[name], p = o.parent; if (name === 'pelvis') { qb.copy(c.rig.rest.pelvis.pq); } else { modelQuat(c, p, qb); } q2.copy(qb).invert().multiply(turn).multiply(qb); o.quaternion.premultiply(q2); }
  function modelQuat(c, bone, out) { out.setFromRotationMatrix(m1.extractRotation(bone.matrixWorld)); return out.premultiply(q3.copy(qm).invert()); }

  // ---- upper body -------------------------------------------------------------------------------------------------------------------------------
  /** Turns the chest and the head towards the aim: the difference to the wanted rotation is spread over the spine, so every base pose can be aimed. */
  function aim(c, a) {
    const { rig, motion: m } = c, up = a.up, loose = lerp(0.42, 0.14, up); rig.refresh('spine_01'); c.model.getWorldQuaternion(qm);
    modelQuat(c, c.bones.spine_03, qa).multiply(q.copy(rig.rest.spine_03.mq).invert());                                    // chest now, relative to the rest pose
    q.setFromEuler(e.set(m.aimPitch * 0.55 * up - 0.09 - 0.12 * m.crouch - 0.1 * a.run * a.move * (1 - a.back) - 0.12 * a.sprint - a.lean.x, -0.4 * up + m.aimYaw * 0.7, -m.lean * 0.3 - a.lean.y, 'YXZ')).slerp(qa, loose);
    q2.copy(qa).conjugate(); qa.copy(q).multiply(q2); if (qa.w < 0) qa.set(-qa.x, -qa.y, -qa.z, -qa.w); hold.set(qa.x, qa.y, qa.z); const l = hold.length(), angle = 2 * Math.atan2(l, qa.w); if (l > 1e-5) hold.multiplyScalar(1 / l); else hold.set(0, 1, 0);
    al.copy(hold);
    for (const n of SPINE) { qa.setFromAxisAngle(al, angle / 3); worldTurn(c, n, qa); rig.refresh(n); }
    // Head: eyes on the target, cheek on the stock.
    modelQuat(c, c.bones.head, qa).multiply(q.copy(rig.rest.head.mq).invert()); q.setFromEuler(e.set(m.aimPitch * 0.95 * up - 0.07 * up - 0.02, m.aimYaw + 0.04 * up, -0.15 * up - m.lean * 0.16, 'YXZ')).slerp(qa, 0.1);
    q.multiply(qa.conjugate()); if (q.w < 0) q.set(-q.x, -q.y, -q.z, -q.w); shoulder.set(q.x, q.y, q.z); const h = shoulder.length(), ha = 2 * Math.atan2(h, q.w); if (h > 1e-5) shoulder.multiplyScalar(1 / h); else shoulder.set(0, 1, 0);
    for (const n of HEAD) { qa.setFromAxisAngle(shoulder, clamp(ha, -1.3, 1.3) / 2); worldTurn(c, n, qa); rig.refresh(n); }
  }
  const HEAD = ['neck_01', 'head'];

  function flinch(c, a, dt, hips) {
    const k = a.hitClip; if (hips) { a.hit += dt / (k.duration * a.hitSlow); if (a.hit >= 1) { a.hitClip = null; a.jolt = 0; return; } add.clear(); add.add(k, a.hit, 1); add.finish(); a.jolt = a.hitGain * ease(a.hit / 0.14) * (1 - ease((a.hit - 0.18) / 0.82)); c.bones.pelvis.position.add(v.set(0, add.hips[1] * 0.5 * a.hitGain - hitSink(a.struck, a.jolt), 0).applyQuaternion(q.copy(c.rig.rest.pelvis.pq).invert())); return; }
    const w = a.hitGain * (1 - ease((a.hit - 0.6) / 0.4)); for (const n of BODY) { if (/hand|lower|upperarm/.test(n)) continue; read(add, n, q); c.bones[n].quaternion.multiply(q2.copy(I).slerp(q.normalize(), Math.min(1, w))); }
    hitBody(c.rig, a.struck, a.jolt);
  }

  /** Left hand while reloading, in weapon space: magazine, pouch, new magazine, charging handle, back. out = place of the palm. Returns how far the body is in the reload. */
  function reloadHand(c, a, x, out) {
    const W = c.weaponPoints, M = a.magPlace; pouch.set(-0.13, -0.3, 0.1); below.copy(M); below.y -= 0.2; below.z -= 0.03; grab.copy(M); grab.y -= 0.045; charge.set(-0.035, W.hand_r.y + 0.1, W.hand_r.z - 0.13);
    const at = (from, to, t0, t1) => out.lerpVectors(from, to, ease((x - t0) / (t1 - t0)));
    if (x < 0.13) at(W.hand_l, grab, 0, 0.13); else if (x < 0.25) at(grab, below, 0.14, 0.25); else if (x < 0.42) at(below, pouch, 0.25, 0.42); else if (x < 0.62) at(pouch, below, 0.46, 0.62); else if (x < 0.72) at(below, grab, 0.62, 0.71); else if (x < 0.83) at(grab, charge, 0.74, 0.83); else if (x < 0.88) { out.copy(charge); out.z += 0.05 * ease((x - 0.83) / 0.05); } else at(charge, W.hand_l, 0.88, 1);
    magazine(c, x > 0.13 && x < 0.42 ? out : x > 0.42 && x < 0.71 ? out : null, x > 0.36 && x < 0.5); return ease(x / 0.14) * (1 - ease((x - 0.86) / 0.14));
  }
  const pouch = new V(), below = new V(), grab = new V(), charge = new V();
  /** The magazine follows the hand (weapon space) or sits in the weapon again (null). */
  function magazine(c, hand, hidden = false) {
    const a = c.anim; if (!a) return; if (a.magWeapon !== c.weapon) { if (a.mag) { a.mag.position.copy(a.magRest); a.mag.visible = true; } a.magWeapon = c.weapon; a.mag = c.weapon?.getObjectByName('magazine') ?? null; (a.magRest ??= new V()); (a.magPlace ??= new V()).set(0, c.weaponPoints.hand_r.y + 0.02, (c.weaponPoints.hand_r.z + c.weaponPoints.hand_l.z) * 0.4); if (a.mag) { a.magRest.copy(a.mag.position); if (a.mag.parent === c.weapon || a.mag.parent?.parent === c.weapon) { a.magPlace.copy(a.mag.position); a.magPlace.y -= 0.06; } } }
    if (!a.mag) return; a.mag.visible = !hidden; a.mag.position.copy(a.magRest); if (hand) { a.mag.position.x += hand.x - grab.x; a.mag.position.y += hand.y - grab.y; a.mag.position.z += hand.z - grab.z; }
  }

  function upper(c, dt) {
    const a = c.anim, { rig, motion: m, motionState: s, socket } = c, P = c.weaponPoints, run = a?.up ?? 1; if (!a) return false; if (a.magWeapon !== c.weapon) magazine(c, null);
    s.kick = Math.max(0, s.kick - dt * 9); if (m.firing) { s.shot -= dt; if (s.shot <= 0) { s.shot = 0.09; s.kick = 1; } } else s.shot = 0; s.reload = Math.max(0, s.reload - dt); s.flinch = Math.max(0, s.flinch - dt * 4.5);
    aim(c, a); if (a.hitClip) flinch(c, a, dt, false);
    let thrown = 0; if (a.throwing >= 0) { const k = clips.throw; a.throwing += dt; if (!a.released && a.throwing >= k.events.release) { a.released = true; emit('release', c, 'r'); } if (a.throwing >= k.duration) a.throwing = -1; else { thrown = ease(a.throwing / 0.16) * (1 - ease((a.throwing - k.duration + 0.34) / 0.34)); over.clear(); over.add(k, a.throwing / k.duration, 1); over.finish(); for (const n of BODY) if (n !== 'head' && n !== 'neck_01') c.bones[n].quaternion.slerp(read(over, n, q), ARMS.includes(n) ? thrown : thrown * 0.8); } }
    let sign = 0; if (a.signal) { const k = a.signal; a.signalled += dt; const on = m.firing || s.reload > 0 || a.throwing >= 0 ? 0 : a.signalled < k.time ? 1 : 0; a.signalWeight = damp(a.signalWeight, on, on ? 11 : 9, dt); sign = ease(a.signalWeight); if (!on && a.signalWeight < 0.01) { a.signal = null; sign = 0; } }
    const r = s.reload > 0 ? 1 - s.reload / RELOAD : -1; let busy = 0; hold.copy(P.hand_l); if (r >= 0) { busy = reloadHand(c, a, r, hold); a.wasReload = true; rig.add('head', -0.22 * busy, 0.16 * busy, 0); } else if (a.wasReload) { a.wasReload = false; magazine(c, null); }
    rig.add('clavicle_r', 0, 0.14 * run * (1 - thrown), 0.05 * run + s.kick * 0.015); rig.add('clavicle_l', 0, -0.2 * run * (1 - thrown), 0); rig.add('spine_03', -s.kick * 0.01, 0, 0);
    rig.refresh('spine_01'); c.model.getWorldQuaternion(q);
    // The butt sits in the right shoulder pocket; carried low while sprinting.
    rig.pos('upperarm_r', shoulder); c.model.worldToLocal(shoulder); const swing = (1 - run) * a.move, ph = s.phase * 2 * PI;
    qa.setFromEuler(e.set(lerp(-0.62, m.aimPitch, run) - 0.32 * sign * run - 0.1 * busy - 0.3 * a.jolt + s.kick * 0.014 + swing * 0.05 * Math.sin(ph * 2), lerp(0.66, m.aimYaw, run) + 0.2 * busy + 0.12 * a.jolt * a.hitDir + swing * 0.09 * Math.sin(ph), 0.42 * busy + (1 - run) * 0.25, 'YXZ'));
    v.set(lerp(-0.13, -0.09, run) - 0.02 * busy, lerp(-0.1, 0.08, run) - 0.075 * busy, -0.03 - 0.05 * busy + s.kick * 0.016); t.copy(P.butt).negate().applyQuaternion(qa); v.add(shoulder).add(t);
    if (a.fresh || dt <= 0) { a.fresh = false; a.hand.copy(hold); } else hold.copy(a.hand.lerp(hold, 1 - Math.exp(-26 * dt)));   // no snapping when a reload is cut short or the weapon changes
    if (thrown > 0.001) {                                                                       // left hand alone carries the weapon in front of the body
      rig.pos('upperarm_l', palm); c.model.worldToLocal(palm); palm.x += 0.03; palm.y -= 0.3; palm.z -= 0.36; qb.setFromEuler(e.set(0.62, 0.35, -0.35, 'YXZ')); t.copy(P.hand_l).applyQuaternion(qb); palm.sub(t); v.lerp(palm, thrown); qa.slerp(qb, thrown);
    }
    // A handguard out of reach (long weapon, chest turned away) pulls the weapon towards the left shoulder.
    if (!(busy > 0)) { const R = rig.rest, arm = (a.arm ??= R.upperarm_l.mp.distanceTo(R.lowerarm_l.mp) + R.lowerarm_l.mp.distanceTo(R.hand_l.mp)) * 0.985; t.copy(hold).addScaledVector(al.set(0.8, 0.42, -0.45).normalize(), -0.085).applyQuaternion(qa).add(v); rig.pos('upperarm_l', shoulder); c.model.worldToLocal(shoulder); t.sub(shoulder); const far = t.length(); if (far > arm) v.addScaledVector(t, -(far - arm) / far); }
    socket.position.copy(v); socket.quaternion.copy(qa); socket.updateWorldMatrix(false, true); const wq = q.multiply(qa);
    // Elbows out to the side a little, hands along the grip and the handguard. A throwing arm keeps the clip.
    reach(c, 'r', P.hand_r, wq, -0.1, -0.12, -1, 0, 1, -0.25, 0.4, -1, 0.35, 1 - thrown); al.set(lerp(0.8, 0.55, busy), lerp(0.42, 0.7, busy), -0.45); reach(c, 'l', hold, wq, al.x, al.y, al.z, -0.25, 0.15, -1, -0.35, -1, 0.1, 1); if (sign > 0.005) wave(c, a, sign);
    rig.curl('r', lerp(0.78, a.released ? 0.15 : 0.7, thrown), lerp(m.firing ? 0.62 : 0.4, a.released ? 0.1 : 0.7, thrown), 0.55); rig.curl('l', lerp(0.62, a.signal?.curl ?? 0, sign), lerp(0.55, a.signal?.index ?? a.signal?.curl ?? 0, sign), lerp(0.3, a.signal?.curl ?? 0, sign)); return true;
  }
  /** Left hand leaves the handguard for a signal, w = 0..1. */
  function wave(c, a, w) {
    const { rig } = c, k = a.signal; c.model.getWorldQuaternion(qm); rig.pos('upperarm_l', shoulder); c.model.worldToLocal(shoulder); signalPlace(k, clamp(a.signalled / k.time, 0, 1), t).add(shoulder); c.model.localToWorld(t);
    pole.set(-0.75, -0.8, 0.25).applyQuaternion(qm); rig.worldQuat('hand_l', qb); rig.ik('upperarm_l', 'lowerarm_l', 'hand_l', t, pole, w); al.fromArray(k.along).normalize().applyQuaternion(qm); si.fromArray(k.side).normalize().applyQuaternion(qm); rig.aimHand('l', al, si); rig.worldQuat('hand_l', qa); rig.setWorldQuat('hand_l', qb.slerp(qa, w));
  }
  function reach(c, k, target, wq, ax, ay, az, sx, sy, sz, px, py, pz, w) {
    if (w < 0.01) return; const { rig, socket } = c; al.set(ax, ay, az).normalize().applyQuaternion(wq); si.set(sx, sy, sz).normalize().applyQuaternion(wq); t.copy(target); socket.localToWorld(t).addScaledVector(al, -0.085); pole.set(px, py, pz).applyQuaternion(wq);
    if (w < 1) { rig.pos(`upperarm_${k}`, shoulder); rig.pos(`lowerarm_${k}`, palm).sub(shoulder); rig.pos(`hand_${k}`, v).sub(shoulder).normalize(); palm.addScaledVector(v, -palm.dot(v)).normalize(); pole.normalize().lerp(palm, 1 - w); }   // the elbow leaves the clip gradually
    rig.worldQuat(`hand_${k}`, qb); rig.ik(`upperarm_${k}`, `lowerarm_${k}`, `hand_${k}`, t, pole, w); rig.aimHand(k, al, si); if (w < 1) { rig.worldQuat(`hand_${k}`, qa); rig.setWorldQuat(`hand_${k}`, qb.slerp(qa, w)); }
  }

  // ---- one-shots --------------------------------------------------------------------------------------------------------------------------------
  function play(c, name, opts) {
    const a = c.anim, s = c.motionState; if (!a) return false;
    if (name === 'reload') { s.reload = RELOAD; return true; }
    if (name === 'hit' || name === 'stagger') { const hard = name === 'stagger', h = readHit(c, opts, a.struck); a.hitClip = clips[h.zone === 'head' ? 'hit_head' : 'hit_chest']; a.hit = 0; a.hitDir = Math.sign(h.twist) || 1; a.signal = null; a.hitGain = hard ? 1 : 0.6; a.hitSlow = hard ? 1.5 : 1; return true; }
    if (name === 'throw') { a.throwing = 0; a.released = false; s.reload = 0; return true; }
    if (name === 'signal' || name === 'alert' || name === 'notice') { const k = SIGNALS[name === 'alert' ? 'point' : name === 'notice' ? 'halt' : opts]; if (k && !a.signal && a.throwing < 0 && s.reload <= 0 && !c.motion.firing) { a.signal = k; a.signalled = 0; a.signalWeight = 0; } return true; }
    return false;
  }

  /** Places of the lying body in the last frame of a fall; the same for all soldiers. */
  function lying(c, k) {
    if (k.end) return k.end; const { rig, model } = c, keep = bones.map((b) => c.bones[b].quaternion.clone()), hips = c.bones.pelvis.position.clone(); over.clear(); over.add(k, 1, 1); over.finish(); rig.move('pelvis', over.hips[0], over.hips[1], over.hips[2]); for (const b of bones) read(over, b, c.bones[b].quaternion); rig.refresh();
    k.end = {}; for (const b of ['head', 'pelvis', 'foot_l', 'foot_r']) k.end[b] = model.worldToLocal(rig.pos(b, new V())); bones.forEach((b, i) => c.bones[b].quaternion.copy(keep[i])); c.bones.pelvis.position.copy(hips); rig.refresh(); return k.end;
  }
  const fall = createFall(lying, world);
  function die(c, dir) {
    const a = c.anim; if (!a) return false; const d = c.death, list = d.z < -0.35 ? BEHIND : Math.abs(d.x) > 0.8 ? (d.x > 0 ? RIGHT : LEFT) : c.motion.speed > 3 ? RUNNING : c.motion.crouch > 0.5 ? LOW : FRONT;
    a.clip = fall.choose(c, list); a.fallen = 0; a.landed = false; a.from.forEach((x, i) => x.copy(c.bones[bones[i]].quaternion)); a.fromHips.copy(c.bones.pelvis.position); a.held.p.copy(c.socket.position); a.held.q.copy(c.socket.quaternion); a.drop = false; magazine(c, null);
    for (let i = 0; i < a.loose.length; i++) a.loose[i] = Math.random() * 2 - 1; return true;
  }
  const lists = (o) => Object.values(o).map((l) => l.map((n) => clips[n])), [FRONT, LOW, BEHIND, LEFT, RIGHT, RUNNING] = lists({ front: ['death_sit', 'death_sit_m', 'death_stagger', 'death_stagger_m', 'death_kneel'], low: ['death_sit', 'death_sit_m', 'death_kneel'], behind: ['death_kneel', 'death_kneel', 'death_stagger'], left: ['death_sit', 'death_stagger', 'death_kneel'], right: ['death_sit_m', 'death_stagger_m', 'death_kneel'], running: ['death_kneel', 'death_spin', 'death_spin_m'] });
  /** Legs do not fly up when he drops on his back: raised feet are held closer to the ground. */
  function heavyLegs(c, k, w) {
    const { rig, model } = c; if (!/sit|stagger/.test(k.id)) return; model.getWorldQuaternion(qm);
    for (const s of SIDES) {
      const o = s === 'l' ? 0 : 7, y = over.feet[o + 1], low = 0.1 + (y - 0.1) * 0.3; if (y < 0.12) continue;
      rig.pos(`thigh_${s}`, v); rig.pos(`calf_${s}`, pole); pole.sub(v); rig.pos(`foot_${s}`, t); al.copy(t).sub(v).normalize(); pole.addScaledVector(al, -pole.dot(al)); if (pole.lengthSq() < 1e-4) pole.set(0, 0.2, 0); pole.normalize(); pole.y += 0.25;
      rig.worldQuat(`foot_${s}`, qb); t.y += (low - y) * w; rig.ik(`thigh_${s}`, `calf_${s}`, `foot_${s}`, t, pole);
    }
  }

  function death(c, dt) {
    const a = c.anim, k = a?.clip; if (!k) return false; if (a.landed) return true; a.fallen += dt; const { rig, socket } = c, x = Math.min(1, a.fallen / k.duration), w = ease(a.fallen / 0.14);
    over.clear(); over.add(k, x, 1); over.finish(); rig.move('pelvis', over.hips[0], over.hips[1], over.hips[2]); c.bones.pelvis.position.lerp(a.fromHips, 1 - w);
    for (let i = 0; i < bones.length; i++) c.bones[bones[i]].quaternion.copy(a.from[i]).slerp(read(over, bones[i], q), w);
    for (const s of SIDES) rig.curl(s, lerp(0.62, 0.38, w));
    // No two men lie the same way: head, arms and legs a little different, in the plane of the ground.
    const z = ease((x - 0.35) / 0.6), R = a.loose; if (/sit/.test(k.id)) { rig.add('spine_03', 0.14 * z, 0, 0); rig.add('neck_01', 0.42 * z, 0, 0); } rig.add('head', 0, 0.4 * R[0] * z, 0.12 * R[1] * z); rig.add('upperarm_l', 0, 0, 0.3 * R[2] * z); rig.add('upperarm_r', 0, 0, 0.3 * R[3] * z); rig.add('thigh_l', 0, 0, (-0.08 + 0.1 * R[4]) * z); rig.add('thigh_r', 0, 0, (0.08 + 0.1 * R[5]) * z); rig.add('spine_02', 0, 0, 0.1 * R[6] * z);
    fall.apply(c, a.fallen, x); rig.refresh(); heavyLegs(c, k, w);
    // The weapon stays in the hand for a moment, then falls and comes to rest on its side.
    const h = a.held; if (!a.drop) { rig.pos('hand_r', palm); c.model.worldToLocal(palm); if (a.fallen < 0.02) h.v.copy(c.weaponPoints.hand_r).applyQuaternion(h.q).add(h.p).sub(palm); t.copy(h.p); socket.position.copy(palm).add(h.v).sub(v.copy(c.weaponPoints.hand_r).applyQuaternion(h.q)); if (a.fallen > 0.02 && dt > 0) h.spin.subVectors(socket.position, t).divideScalar(dt).clampLength(0, 2.2); h.p.copy(socket.position); if (a.fallen > 0.16) { a.drop = true; h.v.copy(h.spin); h.v.y = Math.min(h.v.y, 0.4); } }
    else if (h.p.y > REST || a.fallen < 0.3) { h.v.y -= 9.8 * dt; h.p.addScaledVector(h.v, dt); if (h.p.y < REST) { h.p.y = REST; h.v.set(h.v.x * 0.3, 0, h.v.z * 0.3); } }
    if (a.drop) { al.set(0, 0, -1).applyQuaternion(h.q); const yaw = Math.atan2(-al.x, -al.z); qa.setFromEuler(e.set(0, yaw, 1.5 * (c.seed > 3 ? 1 : -1), 'YXZ')); h.q.slerp(qa, 1 - Math.exp(-dt * (h.p.y > 0.25 ? 5 : 22))); }
    socket.position.copy(h.p); socket.quaternion.copy(h.q); if (x >= 1 && a.fallen > k.duration + 0.4) a.landed = true; return true;
  }
  const REST = 0.03;

  return { lib, attach, base, upper, play, die, death, on(name, fn) { listeners[name].push(fn); return () => { const i = listeners[name].indexOf(fn); if (i >= 0) listeners[name].splice(i, 1); }; } };
}
