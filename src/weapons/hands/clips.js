// Clips: movements written down as key poses and played on the weapon, the parts, both hands, things in the hand, and the head.
// Used by ../reload.js and melee.js, and meant for src/weapons/arms/<id>/anim.js as well.
//
//   import { clipsOf, clip, off, at, palm, near, hold, GRIP } from '../../hands/clips.js';
//   const EMPTY = clip({ marks: [['mag_out', 0.2], ...],
//     gun:   [[0, 0,0,0, 0,0,0], [0.15, -0.02,0.05,0, 18,4,-24], ...]   offset at the grip: metres right, up, back; degrees muzzle up, muzzle left, roll left
//     head:  [[0, 0,0,0], [0.2, -0.8,0.5,1], ...]                       the player's head: degrees up, left, roll left. Never moves the aim, scaled by the camera setting
//     parts: { magazine: [[0.2, off()], [0.3, off(0,-0.1,0, 10)], [0.31, null], [0.5, at(-0.1,-0.5,-0.3)], ...] }
//     l:     [[0, GRIP], [0.12, hold('magazine')], [0.3, palm([-0.1,-0.4,-0.2], [0,-0.5,-1], [-1,0,0], 'relaxed')], ...],   r: [...]
//     things: { shell: [[0.1, inHand(...)], [0.5, onGun(...)], [0.6, null]] },
//     drop: 0.24,                       from here on the old magazine falls by itself (the path of `magazine` goes on with null and then the new one)
//     jolts: [[0.6, 0.004, 0.02, 0.01]] at this moment the weapon is knocked: up (m), pitch, roll (rad); the head feels a fifth of it
//     calm: 1 })                        1: written for the hip, gun and head move less while aiming
//   const k = clipsOf(weapons, ctx);    one player per game
//   anim.js: update(dt) { if (m.action !== 'reload') return false; k.play(EMPTY, m.progress, dt); return true; }, phases: () => EMPTY.marks
//
// Times are shares of the action, so attachments that make it faster need nothing. Marks drive the sounds (src/audio/parts/mechanics.js) and must fit data.js: magazine in before `commit`.
// Poses of a part:  off(x,y,z, pitch,yaw,roll)  moved from its place, axes of the weapon, about its pivot     at(x,y,z, ...)  place in front of the eye (camera space)     null  not there until the next key
// Poses of a hand:  GRIP  on the weapon    hold('magazine')  on that part, wherever it is (HOLDS in grips.js)    palm(point, fingers, back, shape, mix)  middle of the palm in camera space,
//                   pinchAt(point, ...): the same for the fingertips, with pinched(station) for the thing between them;
//                   carried(station, pose) for what lies in the hand
//                   direction of the fingers, direction of the back of the hand, free shape of grips.js            near(...)  the same in weapon space, moves with the weapon
// Poses of a thing: inHand(x,y,z, pitch,yaw,roll)  from the wrist (-Z along the fingers, +Y out of the back; the right hand's for things in clip.right)    onGun(...)  weapon space     null  not there
// Between two keys everything runs on a smooth curve that never swings past a key; at a turning point it comes to rest. Two equal keys make a pause.
// Leaving a clip early (cancelled, melee, death) blends over by itself. No allocation while playing.
import * as THREE from 'three';
import { movesOf, Spring, ease } from './moves.js';
import { frame } from './ik.js';
const RAD = Math.PI / 180, V = THREE.Vector3, Q = THREE.Quaternion, M = THREE.Matrix4, clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const euler = new THREE.Euler(), turn = (p, y, r) => new Q().setFromEuler(euler.set(p * RAD, y * RAD, r * RAD, 'YXZ'));
const pose = (kind) => (x = 0, y = 0, z = 0, pitch = 0, yaw = 0, roll = 0) => ({ in: kind, pos: new V(x, y, z), quat: turn(pitch, yaw, roll) });
const spread = (kind) => (point, fingers, back, shape = 'relaxed', mix = 1) => ({ in: kind, pos: new V(...point), quat: frame(new V(...fingers), new V(...back)).clone(), shape, mix });
export const off = pose('off'), at = pose('view'), inHand = pose('hand'), onGun = pose('gun'), palm = spread('view'), near = spread('gun'), GRIP = { in: 'grip' }, hold = (name) => ({ in: 'hold', name });
const PALM = new V(0.002, -0.017, -0.06), TIPS = new V(0.0035, -0.069, -0.092); // seen from the wrist: middle of the palm; between thumb and first two fingers in the shape 'pinch' (left hand, x mirrored on the right)
/** Like near(), but given by the point between the fingertips: takes hold of something small there. */
export const pinchAt = (point, fingers, back, shape = 'pinch') => { const n = near(point, fingers, back, shape); n.pos.sub(TIPS.clone().sub(PALM.clone().setX(-PALM.x)).applyQuaternion(n.quat)); return n; };
/** A thing that is at `pose` (at or onGun) while the left hand is at `station` (palm or near, the same space). For anything that is carried. */
export const carried = (station, pose) => { const h = inHand(), back = station.quat.clone().invert(), wrist = PALM.clone().setX(-PALM.x).applyQuaternion(station.quat).negate().add(station.pos); h.pos.copy(pose.pos).sub(wrist).applyQuaternion(back); h.quat.copy(back).multiply(pose.quat); return h; };
/** A thing between the fingertips that lies straight along the weapon when the hand is at `station` (made by pinchAt). grip: the point of the thing the fingers hold, in its own space. */
export const pinched = (station, grip = [0, 0, 0]) => { const h = inHand(); h.quat.copy(station.quat).invert(); h.pos.copy(TIPS).sub(new V(...grip).applyQuaternion(h.quat)); return h; };

// ---------------------------------------------------------------- curves
/** Slope that never leads past a key (Fritsch and Butland). a, b: slopes before and after; ha, hb: lengths of the two pieces. */
const slope = (a, b, ha, hb) => (a * b <= 0 ? 0 : (3 * (ha + hb)) / ((2 * hb + ha) / a + (hb + 2 * ha) / b));
const hermite = (a, b, ma, mb, h, s) => { const s2 = s * s, s3 = s2 * s; return (2 * s3 - 3 * s2 + 1) * a + (s3 - 2 * s2 + s) * h * ma + (3 * s2 - 2 * s3) * b + (s3 - s2) * h * mb; };
/** Numbers over time: keys [[t, a, b, ...]]. track.read(t, out) */
export function track(keys, scale) {
  if (!keys?.length) return null; const n = keys[0].length - 1, T = keys.map((k) => k[0]), X = keys.map((k) => k.slice(1).map((x, j) => x * (scale?.[j] ?? 1))), S = X.map((x, i) => x.map((_, j) => (i === 0 || i === X.length - 1 ? 0 : slope((X[i][j] - X[i - 1][j]) / (T[i] - T[i - 1]), (X[i + 1][j] - X[i][j]) / (T[i + 1] - T[i]), T[i] - T[i - 1], T[i + 1] - T[i]))));
  return { n, read(t, out) { let i = 0; while (i < T.length - 2 && t >= T[i + 1]) i++; const h = T[i + 1] - T[i], s = T.length < 2 ? 0 : clamp01((t - T[i]) / h); for (let j = 0; j < n; j++) out[j] = T.length < 2 ? X[0][j] : hermite(X[i][j], X[i + 1][j], S[i][j], S[i + 1][j], h, s); return out; } };
}
const DEG = [1, 1, 1, RAD, RAD, RAD];
export function clip(c) { return { calm: 1, marks: [], jolts: [], ...c, gunTrack: track(c.gun, DEG), headTrack: track(c.head, [RAD, RAD, RAD]), partList: Object.entries(c.parts ?? {}), thingList: Object.entries(c.things ?? {}) }; }

// ---------------------------------------------------------------- player
const made = new WeakMap();
export const clipsOf = (w, ctx) => { let k = made.get(w); if (!k) made.set(w, (k = create(w, ctx))); return k; };
function create(w, ctx) {
  const rig = w.rig, moves = movesOf(w, ctx), KEYS = Array.from({ length: 2 }, () => Array.from({ length: 4 }, () => new Float64Array(7))), res = new Float64Array(7), row = [0, 0, 0, 0, 0, 0], head = [0, 0, 0], one = new V(1, 1, 1);
  const v = new V(), v2 = new V(), q = new Q(), q2 = new Q(), m = new M(), viewMount = new M(), viewPart = new M(), mountInv = new M(), things = new Map();
  const hands = { l: { pos: new V(), quat: new Q(), from: new V(), fromQ: new Q(), on: false }, r: { pos: new V(), quat: new Q(), from: new V(), fromQ: new Q(), on: false } }, gun = { pos: new V(), quat: new Q(), from: new V(), fromQ: new Q() }, look = [0, 0, 0], lookFrom = [0, 0, 0];
  const nod = new Spring(16, 0.5), tilt = new Spring(13, 0.45), fall = { on: false, t: 0, node: null, vel: new V(), spin: new V(), group: new THREE.Group(), copies: new WeakMap() }; fall.group.name = 'old magazine'; rig.view.add(fall.group);
  let viewIn = viewMount, depth = 0, tracks = null, source = null, last = 0, dropped = false, blend = 1, over = 0.14, scale = 1, idle = true, seated = false; const hidden = new Set(), extra = new Set(), nowP = new V(), nowQ = new Q(), camIs = new Q(), camWas = new Q();

  /** One key pose as position and quaternion in `out`. side: hand it is for; part: node it is for (then in the space of its parent, otherwise in weapon space). */
  function resolve(k, out, side, part, time) {
    if (k.in === 'off') { v.copy(k.pos).add(part.position); q.copy(k.quat).multiply(part.quaternion); }
    else if (k.in === 'grip' || k.in === 'hold') {
      const set = w.hooks?.arms?.grips?.set, g = set?.[side]?.wrist, rest = rig.model.local['hand_' + side], h = k.in === 'hold' ? set?.holds[k.name] : null; v.copy((g ?? rest).pos); q.copy((g ?? rest).quat);
      if (k.in === 'hold') {
        const own = h && h.side === side, n = own ? h.node : rig.model.parts[k.name], moved = time !== undefined && depth === 0 && tracks?.[k.name] ? at4(k.name, time) : false; n.updateWorldMatrix(true, false);
        if (own) m.compose(h.rel.pos, h.rel.quat, one).premultiply(n.matrixWorld).premultiply(mountInv).decompose(v, q, v2); // solved on the real surface
        else { v.copy((g ?? rest).pos); q.copy((g ?? rest).quat); v.add(v2.setFromMatrixPosition(n.matrixWorld).applyMatrix4(mountInv)).sub(k.name === 'pump' ? rig.model.local.pump.pos : rest.pos); }
        if (moved) { n.position.copy(nowP); n.quaternion.copy(nowQ); }
      }
    } else if (k.in === 'hand') { const h = hands[side]; v.copy(k.pos).applyQuaternion(h.quat).add(h.pos); q.copy(h.quat).multiply(k.quat); }
    else {
      v.copy(k.pos); q.copy(k.quat); if (k.shape) v.sub(v2.set(side === 'r' ? PALM.x : -PALM.x, PALM.y, PALM.z).applyQuaternion(q)); // from the palm back to the wrist
      if (k.in === 'view') { m.compose(v, q, one).premultiply(viewIn).decompose(v, q, v2); }
    }
    out[0] = v.x; out[1] = v.y; out[2] = v.z; out[3] = q.x; out[4] = q.y; out[5] = q.z; out[6] = q.w; return out;
  }
  /** Puts a part to where its track has it at another time; the old place is kept in nowP and nowQ. A hand on its way to a part heads for the place where they will meet. */
  function at4(name, time) {
    const n = rig.model.parts[name]; nowP.copy(n.position); nowQ.copy(n.quaternion); const r = n.userData.rest; n.position.copy(r.pos); n.quaternion.copy(r.quat); const old = viewIn; viewIn = viewPart; partSpace(n); depth++; const i = path(tracks[name], time, 'l', n); depth--; viewIn = old; if (i > -2) { n.position.copy(v); n.quaternion.copy(q); } return true;
  }
  const partSpace = (n) => { if (n.parent === rig.mount) { viewPart.copy(viewMount); return; } n.parent.updateWorldMatrix(true, false); viewPart.copy(n.parent.matrixWorld).invert().multiply(rig.view.matrixWorld); };
  const near4 = (a, b) => { if (a[3] * b[3] + a[4] * b[4] + a[5] * b[5] + a[6] * b[6] < 0) for (let j = 3; j < 7; j++) b[j] = -b[j]; };
  /** Writes the pose at time t to v and q. Returns the piece number; -1 while the thing is not there (then the pose it comes back with), -2 when it stays away. */
  function path(keys, t, side, part) {
    const P = KEYS[depth]; let i = 0; while (i < keys.length - 1 && t >= keys[i + 1][0]) i++; const a = keys[i], b = keys[i + 1]; if (!a[1]) { if (!b?.[1]) return -2; resolve(b[1], res, side, part, b[0]); v.fromArray(res); q.set(res[3], res[4], res[5], res[6]); return -1; }
    if (!b?.[1] || t <= a[0] || a[1] === b[1]) { resolve(a[1], res, side, part); v.fromArray(res); q.set(res[3], res[4], res[5], res[6]); return i; }
    const z = i > 0 ? keys[i - 1] : null, c = keys[i + 2], A = resolve(a[1], P[1], side, part, a[0]), B = resolve(b[1], P[2], side, part, b[0]), h = b[0] - a[0], s = clamp01((t - a[0]) / h); near4(A, B); const Z = z?.[1] ? resolve(z[1], P[0], side, part, z[0]) : null, C = c?.[1] ? resolve(c[1], P[3], side, part, c[0]) : null; if (Z) near4(A, Z); if (C) near4(B, C);
    for (let j = 0; j < 7; j++) { const d = (B[j] - A[j]) / h, ma = Z ? slope((A[j] - Z[j]) / (a[0] - z[0]), d, a[0] - z[0], h) : 0, mb = C ? slope(d, (C[j] - B[j]) / (c[0] - b[0]), h, c[0] - b[0]) : 0; res[j] = hermite(A[j], B[j], ma, mb, h, s); }
    v.fromArray(res); q.set(res[3], res[4], res[5], res[6]).normalize(); return i;
  }

  function spaces() { rig.view.updateWorldMatrix(true, false); rig.mount.updateWorldMatrix(true, false); mountInv.copy(rig.mount.matrixWorld).invert(); viewMount.multiplyMatrices(mountInv, rig.view.matrixWorld); }
  /** The hand target that puts the solved wrist to pos and quat (grips.js carries the grip along with the target). */
  function setHand(side, pos, quat) {
    const h = rig.hands[side], rest = rig.model.local['hand_' + side], g = w.hooks?.arms?.grips?.set?.[side]?.wrist; if (!g) { h.position.copy(pos); h.quaternion.copy(quat); return; }
    q2.copy(g.quat).invert().premultiply(quat); h.quaternion.copy(q2).multiply(rest.quat); h.position.copy(g.pos).sub(rest.pos).applyQuaternion(q2).negate().add(pos);
  }
  function hand(side, keys, t) {
    const st = hands[side], h = rig.hands[side], u = h.userData, busy = u.pose !== 'grip'; if (busy) { st.on = false; return; } // moves.js needs this hand for a wall
    if (!keys && blend >= 1) { st.on = false; resolve(GRIP, res, side); st.pos.fromArray(res); st.quat.set(res[3], res[4], res[5], res[6]); return; }
    let i = -1, s = 0; if (keys) { i = path(keys, t, side); const b = keys[i + 1]; s = b ? clamp01((t - keys[i][0]) / (b[0] - keys[i][0])) : 0; } else { resolve(GRIP, res, side); v.fromArray(res); q.set(res[3], res[4], res[5], res[6]); }
    if (blend < 1) { const k = ease(blend); v.lerpVectors(st.from, v, k); q.copy(q2.copy(st.fromQ).slerp(q, k)); } st.pos.copy(v); st.quat.copy(q); st.on = true; setHand(side, st.pos, st.quat); if (!keys) return;
    const a = keys[i][1], b = keys[i + 1]?.[1] ?? a, na = a.in === 'hold' ? a.name : null, nb = b.in === 'hold' ? b.name : null;
    // Fingers: open on the way, closed around the part on arrival. The path already leads there, so the pull of `share` changes nothing about the place.
    if (na && na === nb) { u.attach = na; u.share = blend < 1 ? blend : 1; } else if (na && s < 0.3) { u.attach = na; u.share = 1 - s / 0.3; } else if (nb && s > 0.6) { u.attach = nb; u.share = (s - 0.6) / 0.4; }
    const wa = a.shape ? a.mix : na ? 1 : 0, wb = b.shape ? b.mix : nb ? 1 : 0, x = wa + (wb - wa) * ease(s); if (x > 0.001) { u.pose = (s < 0.5 ? a.shape ?? b.shape : b.shape ?? a.shape) ?? 'open'; u.mix = x; }
  }

  // ---------------- the old magazine
  function copyOf(node) { const model = rig.model, key = model.equipped.join(); let c = fall.copies.get(model); if (!c || c.key !== key) { try { c = { key, node: node.clone(true) }; } catch { c = { key, node: null }; } fall.copies.set(model, c); } return c.node; }
  function release(node) {
    dropped = true; const c = copyOf(node); if (!c) return; node.updateWorldMatrix(true, false); fall.group.clear(); fall.group.add(c); c.position.set(0, 0, 0); c.quaternion.identity(); c.scale.set(1, 1, 1);
    m.copy(rig.view.matrixWorld).invert().multiply(node.matrixWorld).decompose(fall.group.position, fall.group.quaternion, v2); v2.set(0, -1, 0).applyQuaternion(fall.group.quaternion); fall.vel.copy(v2).multiplyScalar(0.55); fall.spin.set(-1.5 - Math.random() * 1.5, 0.4, 1 + Math.random() * 1.5); fall.on = true; fall.t = 0;
  }
  function sink(dt) { const g = fall.group; g.visible = fall.on; if (!fall.on) return; fall.t += dt; fall.vel.y -= 9.81 * dt; g.position.addScaledVector(fall.vel, dt); g.quaternion.premultiply(q2.setFromEuler(euler.set(fall.spin.x * dt, fall.spin.y * dt, fall.spin.z * dt))); if (g.position.y < -0.75 || fall.t > 0.8) fall.on = g.visible = false; }

  // ---------------- the head
  function apply(dt, x, y, z) {
    const c = ctx.camera; if (camIs.equals(c.quaternion)) c.quaternion.copy(camWas); // nobody has set the camera since then
    camWas.copy(c.quaternion); camIs.set(0, 0, 0, 0); const s = ctx.settings?.ui?.reducedMotion ? 0 : Math.min(1, ctx.settings?.cameraShake ?? 1); x = (x + nod.step(0, dt)) * s; y *= s; z = (z + tilt.step(0, dt)) * s;
    if (Math.abs(x) + Math.abs(y) + Math.abs(z) < 1e-5 || ctx.debug?.pinned || ctx.player?.alive === false) return; q.setFromEuler(euler.set(x, y, z, 'YXZ')); c.quaternion.multiply(q); camIs.copy(c.quaternion); c.updateMatrixWorld?.(); rig.view.quaternion.copy(c.quaternion); rig.camera.quaternion.copy(c.quaternion);
  }

  const api = {
    get playing() { return source; }, things, moves,
    /** A mesh that clips may move as `things`. Lives in the space of the weapon. */
    thing(name, object) { object.visible = false; object.name ||= name; things.set(name, object); rig.mount.add(object); return object; },
    /** Shakes the weapon and, a little, the head. */
    jolt(y = 0, rx = 0, rz = 0, cam = 0.2) { const h = moves.feel.heavy, s = moves.settle; s.y.kick(y * h); s.rx.kick(rx * h); s.rz.kick(rz * h); nod.kick(rx * cam); tilt.kick(rz * cam); },
    /** Shakes only the head, radians. */
    nod(pitch, roll = 0) { nod.kick(pitch); tilt.kick(roll); },
    clear() { tidy(); source = null; blend = 1; idle = true; fall.on = false; dropped = false; for (const s of [nod, tilt]) s.clear(); look.fill(0); gun.pos.set(0, 0, 0); gun.quat.identity(); for (const o of things.values()) o.visible = false; },
    /** Every frame while a clip runs. p 0..1; over: seconds to blend in from whatever was there before; weight 0..1 of gun and head. */
    play(c, p, dt, { blendIn = 0.12, weight = 1 } = {}) {
      if (source !== c || p < last - 0.02) { start(blendIn); source = c; dropped = false; last = p > 0.06 ? p - 1e-6 : -1; } frameOf(c, p, dt, weight); last = p;
    },
    /** Every frame without a clip: comes back to rest. */
    rest(dt, back = 0.16) { if (source) { start(back); source = null; } frameOf(null, 0, dt, 1); },
  };
  function start(time) { over = time; blend = time > 0 && !idle ? 0 : 1; gun.from.copy(gun.pos); gun.fromQ.copy(gun.quat); for (let j = 0; j < 3; j++) lookFrom[j] = look[j]; for (const s in hands) { hands[s].from.copy(hands[s].pos); hands[s].fromQ.copy(hands[s].quat); } }
  function tidy() { for (const n of hidden) n.visible = true; hidden.clear(); for (const n of extra) { const r = n.userData.rest; n.position.copy(r.pos); n.quaternion.copy(r.quat); } extra.clear(); }
  function frameOf(c, p, dt, weight) {
    tidy(); if (blend < 1) blend = Math.min(1, blend + dt / over); if (seated) for (const o of things.values()) o.visible = false; seated = false; sink(dt);
    if (!c && blend >= 1) { idle = true; gun.pos.set(0, 0, 0); gun.quat.identity(); look.fill(0); apply(dt, 0, 0, 0); return; }
    if (idle) { idle = false; spaces(); for (const s in hands) { resolve(GRIP, res, s); hands[s].pos.fromArray(res); hands[s].quat.set(res[3], res[4], res[5], res[6]); } }
    const l = rig.layers.action, ads = w.machine.ads, k = weight * (1 - (c?.calm ?? 1) * 0.85 * ads), e = ease(blend); if (c?.gunTrack) { c.gunTrack.read(p, row); v.set(row[0], row[1], row[2]).multiplyScalar(k); q.setFromEuler(euler.set(row[3] * k, row[4] * k, row[5] * k, 'YXZ')); } else { v.set(0, 0, 0); q.identity(); }
    if (blend < 1) { v.lerpVectors(gun.from, v, e); q2.copy(gun.fromQ).slerp(q, e); q.copy(q2); } gun.pos.copy(v); gun.quat.copy(q); l.position.copy(v); l.quaternion.copy(q);
    if (c?.headTrack) c.headTrack.read(p, head); else head.fill(0); for (let j = 0; j < 3; j++) look[j] = lookFrom[j] * (1 - e) + head[j] * (blend < 1 ? e : 1) * k; if (blend >= 1) lookFrom.fill(0);
    if (c) for (const j of c.jolts) if (last < j[0] && p >= j[0]) api.jolt(j[1], j[2], j[3], j[4]);
    spaces();
    tracks = c?.parts ?? null; if (c) {
      for (const [name, keys] of c.partList) {
        const n = rig.model.parts[name] ?? rig.model.by[name]; if (!n) continue; if (!rig.model.parts[name]) { n.userData.rest ??= { pos: n.position.clone(), quat: n.quaternion.clone(), scale: n.scale.clone() }; extra.add(n); } // the rig only resets the nodes of PARTS
        if (name === 'magazine' && c.drop !== undefined && p >= c.drop && !dropped && last < c.drop + 0.25) release(n); partSpace(n); viewIn = viewPart;
        const i = path(keys, p, 'l', n); viewIn = viewMount; if (i > -2) { n.position.copy(v); n.quaternion.copy(q); } if (i < 0 && n.visible) { n.visible = false; hidden.add(n); }
      }
    }
    hand('l', c?.l, p); hand('r', c?.r, p);
    if (c) for (const [name, keys] of c.thingList) { const o = things.get(name); if (!o) continue; const i = p < keys[0][0] ? -1 : path(keys, p, c.right ? 'r' : 'l'); o.visible = i >= 0; seated = true; if (i >= 0) { o.position.copy(v); o.quaternion.copy(q); } }
    apply(dt, look[0], look[1], look[2]);
  }
  return api;
}
