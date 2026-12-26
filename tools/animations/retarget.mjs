// Puts a sampled source clip onto ARA's soldier skeleton: rotations by anatomical frames, hips by leg length, feet by IK, planted feet without sliding.
import * as THREE from 'three';
import { Rig, basis } from '../../src/characters/rig.js';
import { BONES, loadGlb, pose } from './source.mjs';
const Q = THREE.Quaternion, V = THREE.Vector3, SIDES = ['l', 'r'];
const dirOf = (P, a, b) => new V().subVectors(P[b].p, P[a].p).normalize(), smooth = (t) => t * t * (3 - 2 * t);

export async function loadTarget(path) {
  const g = await loadGlb(path); let root = null; g.scene.traverse((o) => { if (o.isBone && !o.parent.isBone) root ??= o; });
  const model = new THREE.Group(), bones = {}; root.removeFromParent(); model.add(root); root.traverse((b) => { bones[b.name] = b; }); model.updateMatrixWorld(true);
  return { model, bones, rig: new Rig(model, bones), rest: pose(model) };
}

/** Bend axis of the source elbows in the rest frame of the upper arm, averaged over all frames in which the arm is bent. */
export function elbowAxes(clips) {
  const out = {};
  for (const s of SIDES) { const sum = new V(); for (const c of clips) { const inv = c.rest[`upperarm_${s}`].q.clone().invert(); for (const f of c.frames) { const n = dirOf(f, `upperarm_${s}`, `lowerarm_${s}`).cross(dirOf(f, `lowerarm_${s}`, `hand_${s}`)); if (n.length() > 0.35) sum.add(n.normalize().applyQuaternion(f[`upperarm_${s}`].q.clone().multiply(inv).invert())); } } out[s] = sum.normalize(); }
  return out;
}

/** Source rest rotation -> soldier rotation, per bone. */
function bindings(src, target, elbow) {
  const T = target.rest, X = new V(1, 0, 0), out = {}, frame = (a, n) => basis(new Q(), a, n);
  const bind = (b, fs, ft) => { out[b] = src[b].q.clone().invert().multiply(fs).multiply(ft.invert()).multiply(T[b].q); };   // model rotation of the soldier = source rotation * out
  for (const b of BONES) bind(b, new Q(), new Q());
  for (const s of SIDES) {
    for (const [a, b] of [['thigh', 'calf'], ['calf', 'foot']]) bind(`${a}_${s}`, frame(dirOf(src, `${a}_${s}`, `${b}_${s}`), X), frame(dirOf(T, `${a}_${s}`, `${b}_${s}`), X));
    const nt = dirOf(T, `upperarm_${s}`, `lowerarm_${s}`).cross(dirOf(T, `lowerarm_${s}`, `hand_${s}`)).normalize();
    for (const [a, b] of [['upperarm', 'lowerarm'], ['lowerarm', 'hand']]) bind(`${a}_${s}`, frame(dirOf(src, `${a}_${s}`, `${b}_${s}`), elbow[s]), frame(dirOf(T, `${a}_${s}`, `${b}_${s}`), nt));
    const hand = (P) => frame(dirOf(P, `hand_${s}`, `middle_01_${s}`), dirOf(P, `pinky_01_${s}`, `index_01_${s}`)); bind(`hand_${s}`, hand(src), hand(T));
  }
  return out;
}

/** -> frames of { q: {bone: model rotation}, hips: Vector3, feet: {l, r: ankle Vector3}, knee: {l, r} } in soldier proportions */
export function transfer(clip, target, elbow, { hipScale = 1, width = 1 } = {}) {
  const T = target.rest, S = clip.rest, bind = bindings(S, target, elbow), leg = (P) => P.thigh_l.p.distanceTo(P.calf_l.p) + P.calf_l.p.distanceTo(P.foot_l.p), k = leg(T) / leg(S);
  const foot = (p, s) => new V(p.x * k * width, (p.y - S[`foot_${s}`].p.y) * k + T[`foot_${s}`].p.y, (p.z - S.pelvis.p.z) * k + T.pelvis.p.z);
  return clip.frames.map((f) => {
    const q = {}; for (const b of BONES) q[b] = f[b].q.clone().multiply(bind[b]);
    // Hips: height of the hip joints over the ground, scaled by leg length.
    const js = new V().addVectors(f.thigh_l.p, f.thigh_r.p).multiplyScalar(0.5), hipOffset = new V().addVectors(T.thigh_l.p, T.thigh_r.p).multiplyScalar(0.5).sub(T.pelvis.p).applyQuaternion(q.pelvis.clone().multiply(T.pelvis.q.clone().invert()));
    const hips = new V(js.x * k, (js.y - S.foot_l.p.y) * k * hipScale + T.foot_l.p.y, (js.z - S.pelvis.p.z) * k + T.pelvis.p.z).sub(hipOffset), feet = {}, knee = {};
    for (const s of SIDES) { feet[s] = foot(f[`foot_${s}`].p, s); const a = f[`thigh_${s}`].p, b = f[`calf_${s}`].p, c = f[`foot_${s}`].p, n = new V().subVectors(c, a).normalize(), u = new V().subVectors(b, a); knee[s] = u.addScaledVector(n, -u.dot(n)).normalize(); if (new V().subVectors(b, a).normalize().dot(n) > 0.9995) knee[s].set(0, 0, -1).applyQuaternion(f[`thigh_${s}`].q.clone().multiply(S[`thigh_${s}`].q.clone().invert())); }
    return { q, hips, feet, knee };
  });
}

// ---- planted feet -------------------------------------------------------------------------------------------------------------------------------
const HEEL = new V(0, 0, 0.055), TOE = new V(0, 0, -0.045);
/** Heel and ball contact points of the sole in model space (rest: sole at y = 0). */
function sole(F, s, T) {
  const t = F.q[`foot_${s}`].clone().multiply(T[`foot_${s}`].q.clone().invert()), a = T[`foot_${s}`].p, heel = new V(HEEL.x, -a.y, HEEL.z).applyQuaternion(t).add(F.feet[s]);
  const b = T[`ball_${s}`].p, ball = new V(b.x - a.x, -a.y, b.z - a.z + TOE.z).applyQuaternion(t).add(F.feet[s]); return { heel, ball };
}
/** Contact windows of a loop. dir = travel direction of the body in the ground plane (unit). Returns per side { on, off } as frame numbers (off may exceed n). */
export function contacts(frames, n, T, dir) {
  const out = {};
  for (const s of SIDES) {
    const P = []; for (let i = 0; i < n; i++) P.push(sole(frames[i], s, T)); const at = (i) => P[((i % n) + n) % n], ahead = (i) => (at(i).heel.x + at(i).ball.x) * 0.5 * dir.x + (at(i).heel.z + at(i).ball.z) * 0.5 * dir.z, low = (i) => Math.min(at(i).heel.y, at(i).ball.y), min = Math.min(...P.map((_, i) => low(i)));
    // Longest run of frames in which the sole is low and moves against the travel direction.
    let best = [0, 0], start = -1; const ok = (i) => low(i) < min + 0.03 && ahead(i + 1) - ahead(i - 1) < 0;
    for (let i = 0; i < 2 * n; i++) { if (ok(i)) { if (start < 0) start = i; if (i - start > best[1] - best[0] && i - start < n) best = [start, i]; } else start = -1; }
    out[s] = { on: best[0] % n, off: (best[0] % n) + best[1] - best[0], min };
  }
  return out;
}
/** Median speed of the planted sole = the speed at which the clip does not slide. */
export function naturalSpeed(frames, n, T, dir, win, fps) {
  const v = []; for (const s of SIDES) for (let i = win[s].on; i < win[s].off; i++) { const a = sole(frames[i % n], s, T), b = sole(frames[(i + 1) % n], s, T), k = a.ball.y + b.ball.y < a.heel.y + b.heel.y ? 'ball' : 'heel'; v.push(-((b[k].x - a[k].x) * dir.x + (b[k].z - a[k].z) * dir.z) * fps); }
  v.sort((a, b) => a - b); return v[Math.floor(v.length * 0.6)] ?? 0;
}
/** Makes the planted sole of a loop move straight back at `speed`, spreads the difference over the swing. */
export function plant(frames, n, T, dir, win, speed, fps) {
  for (const s of SIDES) {
    const { on, off } = win[s], c = [new V()], len = off - on;
    for (let i = on; i < off; i++) { const a = sole(frames[i % n], s, T), b = sole(frames[(i + 1) % n], s, T), w = THREE.MathUtils.smoothstep(a.heel.y + b.heel.y - a.ball.y - b.ball.y, -0.02, 0.02), d = new V().lerpVectors(b.heel, b.ball, w).sub(new V().lerpVectors(a.heel, a.ball, w)); c.push(c[c.length - 1].clone().add(new V((-dir.x * speed) / fps - d.x, 0, (-dir.z * speed) / fps - d.z))); }
    const mid = c[len >> 1].clone(); c.forEach((x) => x.sub(mid)); for (let i = 0; i <= len; i++) { const p = sole(frames[(on + i) % n], s, T); c[i].y = -Math.min(p.heel.y, p.ball.y); }
    const swing = n - len, add = []; for (let i = 0; i < n; i++) { const j = (i - on + n) % n; add[i] = j <= len ? c[j] : c[len].clone().lerp(c[0], smooth((j - len) / swing)); }
    for (let i = 0; i < n; i++) { frames[i].feet[s].add(add[i]); const p = sole(frames[i], s, T), y = Math.min(p.heel.y, p.ball.y); if (y < 0) frames[i].feet[s].y -= y; }
  }
  frames[n] = frames[0];
}
/** One-shots and idles: nothing below the ground, feet that rest on it lie flat at y = 0. */
export function ground(frames, T, lift = 0.02) { for (const F of frames) for (const s of SIDES) { const p = sole(F, s, T), y = Math.min(p.heel.y, p.ball.y); if (y < lift) F.feet[s].y -= y < 0 ? y : y * (1 - y / lift); } }

/** Solves the legs and returns local rotations and the hip offset, as the game stores them. */
export function solve(frames, target) {
  const { rig, bones, model, rest } = target, out = [], v = new V();
  for (const F of frames) {
    rig.reset(); v.subVectors(F.hips, rest.pelvis.p); rig.move('pelvis', v.x, v.y, v.z); model.updateMatrixWorld(true);
    for (const b of BONES) { rig.setWorldQuat(b, F.q[b]); bones[b].updateWorldMatrix(false, true); }
    for (const s of SIDES) { rig.ik(`thigh_${s}`, `calf_${s}`, `foot_${s}`, F.feet[s], F.knee[s]); rig.setWorldQuat(`foot_${s}`, F.q[`foot_${s}`]); bones[`foot_${s}`].updateWorldMatrix(false, true); rig.setWorldQuat(`ball_${s}`, F.q[`ball_${s}`]); }
    model.updateMatrixWorld(true); out.push({ q: BONES.map((b) => bones[b].quaternion.clone().normalize()), hips: v.clone(), reach: Math.max(...SIDES.map((s) => new V().setFromMatrixPosition(bones[`foot_${s}`].matrixWorld).distanceTo(F.feet[s]))) });
  }
  return out;
}
