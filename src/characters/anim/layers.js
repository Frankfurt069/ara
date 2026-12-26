// Small procedural layers on top of the clips: stance, kneeling, leaning into a start, stop or turn, hits by body part, uneven ground, hand signals.
import * as THREE from 'three';
const V = THREE.Vector3, Q = THREE.Quaternion, { clamp, damp, lerp } = THREE.MathUtils;
const DOWN = new V(0, -1, 0), p = new V(), d = new V(), q = new Q(), q2 = new Q(), e = new THREE.Euler(), ease = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };

// ---- stance: x, y, z of the ankles and the pitch of the sole, model space -------------------------------------------------------------------------
const FIGHT = [[-0.03, 0, -0.05, 0], [0.045, 0, 0.09, 0]], KNEEL = [[-0.17, 0.1, -0.33, 0], [0.16, 0.185, 0.37, -1.12]];
/** Standing with bent knees and feet apart while ready to fire; crouching still on the right knee. stand, kneel: weights 0..1 */
export function stance(pose, stand, kneel) {
  const { feet, hips } = pose;
  for (let i = 0; i < 2; i++) {
    const o = i * 7, s = FIGHT[i], k = KNEEL[i]; feet[o] += s[0] * stand; feet[o + 2] += s[2] * stand;
    for (let j = 0; j < 3; j++) feet[o + j] = lerp(feet[o + j], k[j], kneel);
    if (kneel > 0) { q.set(feet[o + 3], feet[o + 4], feet[o + 5], feet[o + 6]).slerp(q2.setFromEuler(e.set(k[3], i ? -0.1 : 0.12, 0, 'YXZ')), kneel); feet[o + 3] = q.x; feet[o + 4] = q.y; feet[o + 5] = q.z; feet[o + 6] = q.w; }
  }
  hips[1] -= 0.04 * stand; hips[0] = lerp(hips[0], 0, kneel); hips[1] = lerp(hips[1], -0.545, kneel); hips[2] = lerp(hips[2], 0.075, kneel);
}

// ---- inertia --------------------------------------------------------------------------------------------------------------------------------------
/** a.lean.x forward, a.lean.y right (radians): the body leans into a start and a turn and against a stop. */
export function inertia(c, a, dt) {
  const m = c.motion, L = (a.lean ??= new THREE.Vector2()), yaw = c.root.rotation.y; if (!(dt > 0)) return L; if (a.was === undefined) { a.was = m.speed; a.wasSide = m.strafe; a.wasYaw = yaw; }
  let turn = yaw - a.wasYaw; turn -= Math.round(turn / (2 * Math.PI)) * 2 * Math.PI; if (Math.abs(turn) > 0.6) turn = 0;
  const f = clamp((m.speed - a.was) / dt / 26, -1, 1) * 0.2, s = clamp((m.strafe - a.wasSide) / dt / 26, -1, 1) * 0.17 - clamp((turn / dt) * m.speed * 0.016, -0.16, 0.16); a.was = m.speed; a.wasSide = m.strafe; a.wasYaw = yaw;
  L.x = damp(L.x, f, 9, dt); L.y = damp(L.y, s, 9, dt); return L;
}

// ---- hits -----------------------------------------------------------------------------------------------------------------------------------------
const ZONES = [['head', 'head'], ['spine_03', 'chest'], ['spine_01', 'belly'], ['pelvis', 'belly'], ['upperarm_l', 'arm'], ['upperarm_r', 'arm'], ['lowerarm_l', 'arm'], ['lowerarm_r', 'arm'], ['thigh_l', 'leg'], ['thigh_r', 'leg'], ['calf_l', 'leg'], ['calf_r', 'leg']];
/** Reads where and from which side the shot came: { zone, x, z push in model space, twist, side }. info: { part, point, dir } (all optional). */
export function readHit(c, info, out) {
  out.zone = info?.part === 'head' ? 'head' : 'chest'; out.side = Math.random() < 0.5 ? -1 : 1; out.x = 0; out.z = 1; out.twist = out.side * 0.5; c.root.getWorldQuaternion(q).invert();
  if (info?.dir) { d.copy(info.dir).setY(0); if (d.lengthSq() > 1e-6) { d.normalize().applyQuaternion(q); out.x = d.x; out.z = d.z; } }
  if (info?.point) {
    if (info.part !== 'head') { let best = Infinity; for (const [b, zone] of ZONES) { if (b === 'head') continue; const l = c.rig.pos(b, p).distanceToSquared(info.point); if (l < best) { best = l; out.zone = zone; } } }
    p.copy(info.point).sub(c.rig.pos('spine_02', d)).applyQuaternion(q); out.twist = clamp((p.z * out.x - p.x * out.z) * 6, -1, 1); out.side = p.x < 0 ? -1 : 1;
  }
  if (info?.zone) out.zone = info.zone;
  return out;
}
/** Pelvis part of a hit, k = strength now. Returns metres by which the hips sink. */
export function hitSink(h, k) { return k * (h.zone === 'leg' ? 0.25 : h.zone === 'belly' ? 0.13 : 0.045); }
/** Chest, shoulders and head thrown by the shot, k = strength now (0..1). Angles about the model axes. */
export function hitBody(rig, h, k) {
  const leg = h.zone === 'leg', belly = h.zone === 'belly', head = h.zone === 'head', a = k * (leg ? 0.4 : belly ? 0.5 : head ? 0.35 : 1), fold = belly ? -0.75 * k : leg ? -0.5 * k : 0;
  rig.add('spine_01', 0.1 * a * h.z + fold * 0.5, 0.14 * a * h.twist, -0.1 * a * h.x - (leg ? 0.24 * h.side * k : 0)); rig.add('spine_03', 0.16 * a * h.z + fold * 0.5, 0.3 * a * h.twist, -0.14 * a * h.x);
  if (h.zone === 'arm') rig.add(h.side < 0 ? 'clavicle_l' : 'clavicle_r', 0, -0.35 * h.z * h.side * k, 0.12 * h.side * k);
  const w = head ? 1 : 0.42; rig.add('neck_01', 0.22 * w * k * h.z, 0, -0.2 * w * k * h.x); rig.add('head', (head ? 0.5 * h.z : -0.2) * k * w, (head ? 0.35 * h.side : 0) * k, -0.38 * w * k * h.x);
}

// ---- uneven ground --------------------------------------------------------------------------------------------------------------------------------
/** Height of the ground under each foot relative to the soldier's own height, smoothed; one ray per frame, only for soldiers near the camera. */
export function footing(c, a, world, dt) {
  const G = (a.ground ??= { l: 0, r: 0, wl: 0, wr: 0, hips: 0, next: 'l' }); if (!world?.raycast || (c.level ?? 0) > 1) { G.wl = G.wr = 0; }
  else {
    const k = (G.next = G.next === 'l' ? 'r' : 'l'); c.rig.pos(`foot_${k}`, p); const y = c.root.position.y; p.y = y + 0.48; const hit = world.raycast(p, DOWN, 0.9), h = hit && (hit.normal?.y ?? 1) > 0.6 ? 0.48 - hit.distance : 0;
    G[`w${k}`] = Math.abs(h) < 0.015 ? 0 : clamp(h, -0.34, 0.34);
  }
  G.l = damp(G.l, G.wl, 15, dt); G.r = damp(G.r, G.wr, 15, dt); G.hips = damp(G.hips, Math.min(0, G.wl, G.wr), 10, dt); return G;
}

// ---- hand signals with the left hand --------------------------------------------------------------------------------------------------------------
// Keys: share of the time, wrist relative to the left shoulder in model space, curl of the fingers. Fingers point along `along`, palm side by `side`.
export const SIGNALS = {
  halt: { time: 1.5, curl: 1, along: [0, 1, 0.05], side: [1, 0, 0], keys: [[0, -0.2, 0.16, -0.24], [1, -0.2, 0.2, -0.22]] },
  forward: { time: 1.35, curl: 0.12, along: [0.05, 0.75, -0.65], side: [1, 0, 0], keys: [[0, -0.2, 0.36, -0.02], [0.3, -0.18, 0.38, 0], [0.62, -0.1, 0.1, -0.5], [1, -0.1, 0.06, -0.5]] },
  point: { time: 1.2, curl: 0.9, index: 0.02, along: [0.08, 0.02, -1], side: [0.3, 1, 0], keys: [[0, -0.08, 0.02, -0.44], [0.35, -0.05, 0.06, -0.53], [1, -0.05, 0.05, -0.53]] },
  aside: { time: 1.4, curl: 0.15, along: [-0.9, 0.1, -0.4], side: [0, 0.3, -1], keys: [[0, -0.24, 0.1, -0.3], [0.4, -0.46, 0.1, -0.22], [0.6, -0.4, 0.13, -0.28], [0.8, -0.47, 0.09, -0.2], [1, -0.46, 0.08, -0.2]] },
};
export function signalPlace(s, x, out) { const K = s.keys; let i = 0; while (i < K.length - 2 && x > K[i + 1][0]) i++; const a = K[i], b = K[i + 1], k = ease((x - a[0]) / (b[0] - a[0])); return out.set(lerp(a[1], b[1], k), lerp(a[2], b[2], k), lerp(a[3], b[3], k)); }
