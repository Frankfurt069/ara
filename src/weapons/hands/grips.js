// Hands on the weapon. Every grip is worked out on the real surface of the loaded model: the palm is laid on, each finger closes until it touches,
// thumb and trigger finger look for their place. So it fits any barrel, foregrip or new model without new numbers. The tables below only say what kind of grip it is.
//
//   const grips = createGrips(weapons, ctx, { root })     root = arm model, already below weapons.rig.view; skinned, bone names of src/characters/rig.js with _r and _l
//   grips.update(dt)      every frame from arms.js, after all other hooks. Sets hand, finger and arm bones. No allocation.
//   grips.on(name, a, b)  pass on the hook events        grips.prepare()  works out all loaded weapons now (loading screen), later ones on 'model'
//   grips.pull            0..1 how far the trigger is pulled
//
// For animations (reload.js, arms/<id>/anim.js, melee.js, grenade.js): move weapons.rig.hands.r / .l as an offset from the rest pose; the solved hand follows rigidly. In userData:
//   attach: 'magazine', share: 0..1      the hand lets go and holds that node instead, wherever it moves. Fingers open on the way. Names: HOLDS below; grips.has('charge') tells if it exists
//   pose: 'open' | 'relaxed' | 'flat' | 'fist' | 'point' | 'pinch' | 'hook'   shape of the free fingers, mix: 0..1 (1)
//   pose: 'grenade'                      hands.l is the palm on the grenade (-Z along the fingers, +Y out of the back of the hand), userData: grip, share, open
//   trigger: true | false                right hand only: finger on the trigger or along the frame. Left out: decided by what the weapon does
// attach, share, mix and trigger are cleared after each frame, so nothing has to be cleaned up.
// During a reload without attach a left hand that is moved to the node `magazine` takes hold of it by itself.
import * as THREE from 'three';
import { Hand, Surface, Arm, FINGERS, frame, smooth, descend, between, solveArm } from './ik.js';
import { createGrenade, loadGrenades } from '../equipment/models.js';
const V = THREE.Vector3, Q = THREE.Quaternion, M = THREE.Matrix4, vec = (a) => new V(...a), rad = Math.PI / 180, UP = new V(0, 1, 0);

// ---------------------------------------------------------------- tables. Angles in degrees, lengths in metres. Directions for the hand that is used.
/** Right hand. yaw: how far the hand stands behind the grip (0 = flat on its side), rake: lean of the grip (null: measured), up: height of the index knuckle above the trigger */
const RIGHT = { yaw: 24, rake: null, up: 0.003, squash: 0.0022, thumb: 'over' };
const RIGHTS = { falk7: {}, wespe9: {}, brecher12: {}, lanze338: {}, amboss6: {}, dorn45: {}, keiler762: {}, natter57: {}, marder308: {}, hammer44: {} };
/** Left hand. cup: handguard lies in the palm; stick: a vertical bar; wrap: around the right hand on a pistol. */
const LEFT = { kind: 'cup' };
const LEFTS = { dorn45: { kind: 'wrap' }, hammer44: { kind: 'wrap' }, natter57: { kind: 'stick' } };
const UNDER = { griff_senkrecht: { kind: 'stick' }, griff_schraeg: { kind: 'cup' } };
/** Free finger shapes: [spread, base, middle, tip], thumb [out, across, twist, middle, tip]. */
const FREE = {
  open: { thumb: [0.15, 0, 0, 0, 0], index: [0.1, 0.05, 0.12, 0.05], middle: [0.02, 0.08, 0.14, 0.06], ring: [-0.08, 0.1, 0.18, 0.08], pinky: [-0.2, 0.08, 0.22, 0.1] },
  relaxed: { thumb: [0, 0.15, 0, 0.2, 0.2], index: [0.05, 0.35, 0.45, 0.25], middle: [0, 0.5, 0.55, 0.3], ring: [-0.04, 0.6, 0.6, 0.35], pinky: [-0.1, 0.65, 0.6, 0.35] },
  flat: { thumb: [-0.2, 0.1, 0, 0.1, 0.05], index: [0, 0.02, 0.04, 0.02], middle: [0, 0.02, 0.04, 0.02], ring: [0, 0.02, 0.05, 0.02], pinky: [0, 0.03, 0.06, 0.03] },
  fist: { thumb: [-0.35, 0.65, 0, 0.7, 0.6], index: [0, 1.4, 1.75, 0.9], middle: [0, 1.45, 1.75, 0.9], ring: [0, 1.45, 1.75, 0.9], pinky: [0, 1.45, 1.7, 0.9] },
  point: { thumb: [-0.3, 0.5, 0, 0.5, 0.4], index: [0, 0.1, 0.15, 0.08], middle: [0, 1.2, 1.5, 0.8], ring: [0, 1.3, 1.6, 0.8], pinky: [0, 1.35, 1.6, 0.8] },
  pinch: { thumb: [-0.25, 0.75, 0, 0.35, 0.25], index: [0, 0.75, 0.75, 0.35], middle: [0, 0.8, 0.8, 0.4], ring: [-0.03, 0.75, 0.9, 0.5], pinky: [-0.08, 0.7, 0.9, 0.5] },
  hook: { thumb: [-0.1, 0.5, 0, 0.5, 0.4], index: [0, 0.35, 1.45, 0.8], middle: [0, 0.4, 1.5, 0.8], ring: [0, 0.5, 1.5, 0.8], pinky: [0, 0.6, 1.5, 0.8] },
};
/** Parts a hand can hold: node, hand, kind of grip. */
const HOLDS = {
  magazine: { side: 'l', kind: 'stick', low: 0.045 }, charge: { side: 'l', kind: 'tip' }, bolt: { side: 'l', kind: 'tip' }, pump: { side: 'l', kind: 'cup' }, cover: { side: 'l', kind: 'tip' }, belt: { side: 'l', kind: 'tip' }, cylinder: { side: 'l', kind: 'tip' },
};
const HOLDS_OF = { lanze338: { charge: { side: 'r', kind: 'tip' }, bolt: { side: 'r', kind: 'tip' } } };
const NOT_SOLID = /glass|reticle|beam|shade|led_/;
/** Shoulders in camera space and where the elbows want to go. */
const SHOULDER = { r: vec([0.21, -0.33, 0.2]), l: vec([-0.2, -0.33, 0.0]) }, ELBOW = { r: vec([0.8, -1, 0]), l: vec([-0.8, -1, 0]) };

// ---------------------------------------------------------------- solving one grip
const box = (c, r) => new THREE.Box3(new V(c.x - r, c.y - r, c.z - r), new V(c.x + r, c.y + r, c.z + r));
/** Visible solid meshes below node. skip: nodes that are left out together with their children. */
function meshes(node, skip = []) { const out = [], go = (o, first) => { if (skip.includes(o) || (!first && !o.visible)) return; if (o.isMesh && !NOT_SOLID.test(o.material?.name ?? '') && !NOT_SOLID.test(o.name)) out.push(o); for (const c of o.children) go(c, false); }; go(node, true); return out; }
const skin = (list, inverse, region, surface = new Surface()) => { for (const m of list) surface.add(m, inverse, region); return surface; };
const wristAt = (hand, quat, at) => ({ quat, pos: at.clone().sub(hand.palmPoint.clone().applyQuaternion(quat)) });
/** Penetration of a finger as a cost. */
const inside = (surface, lines, others, soft) => { let c = 0; for (const L of lines) { let g = surface.gap(L.a, L.b, L.ra, L.rb, 0.004); if (g < soft) c += (g - soft) ** 2; if (others) { g = others(L); if (g < -0.001) c += (g + 0.001) ** 2; } } return c; };
const keepLines = (hand, f, pose, wrist) => hand.lines(f, pose, wrist).map((L) => ({ a: L.a.clone(), b: L.b.clone(), ra: L.ra, rb: L.rb }));
const nearest = (list) => (L) => { let g = 1; for (const o of list) g = Math.min(g, between(L, o)); return g; };

/** The thumb looks for a place near `to`, pointing along `dir`, touching the surface, not inside of anything. */
function placeThumb(hand, surface, wrist, others, { to, dir, start = [0, 0.4, 0, 0.3, 0.3], w = 1 }) {
  const rest = start.slice(), min = [-0.9, -0.5, -0.5, -0.12, -0.25], max = [0.7, 1.35, 0.5, 0.95, 1.25], cost = (x) => {
    const L = hand.lines('thumb', x, wrist), touch = surface.gap(L[2].a, L[2].b, L[2].ra, L[2].rb, 0.03); let c = inside(surface, L.slice(1), others, -0.0008) * 90000 + Math.max(0, touch) ** 2 * 9000;
    c += Math.max(0, -0.004 - surface.gap(L[0].a, L[0].b, L[0].ra, L[0].rb, 0.004)) ** 2 * 60000; if (to) c += hand.pad.distanceToSquared(to) * 900 * w; if (dir) c += (1 - hand.tipDir.dot(dir)) * 0.35; for (let i = 0; i < 5; i++) c += (x[i] - rest[i]) ** 2 * (i === 2 ? 0.12 : 0.03); return c;
  };
  let best = null, value = 1e9; for (const s of [start, [start[0] - 0.35, start[1] + 0.35, 0, 0.15, 0.2], [start[0] + 0.3, start[1] - 0.3, 0, 0.3, 0.5]]) { const x = s.map((v, i) => Math.min(max[i], Math.max(min[i], v))), c = descend(cost, x, [0.2, 0.2, 0.12, 0.2, 0.2], min, max); if (c < value) { value = c; best = x; } } return best;
}
/** Index finger with its pulp on `to`; face: direction the pulp looks; dir: direction of the last segment. */
function placeIndex(hand, surface, wrist, others, { to, face, dir, start, touch = 0 }) {
  const min = [-0.5, -0.45, 0, 0], max = [0.4, 1.6, 1.85, 1.15], cost = (x) => { const L = hand.lines('index', x, wrist); let c = inside(surface, L, others, -0.0006) * 90000 + hand.pad.distanceToSquared(to) * 6000; if (face) c += (1 - hand.padDir.dot(face)) * 0.12; if (dir) c += (1 - hand.tipDir.dot(dir)) * 0.3; if (touch) c += Math.max(0, surface.gap(L[2].a, L[2].b, L[2].ra, L[2].rb, 0.02)) ** 2 * 9000; c += (x[3] - x[2] * 0.5) ** 2 * 0.04 + x[0] * x[0] * 0.05; return c; };
  let best = null, value = 1e9; for (const s of [start, [start[0], start[1] + 0.35, start[2] - 0.3, start[3]], [start[0], start[1] - 0.35, start[2] + 0.4, start[3]]]) { const x = s.map((v, i) => Math.min(max[i], Math.max(min[i], v))), c = descend(cost, x, [0.1, 0.2, 0.2, 0.15], min, max); if (c < value) { value = c; best = x; } } return best;
}
/** Middle of the points between two heights, for the lean of a grip. */
function slice(surface, y0, y1, z0, z1) { let lo = 1e9, hi = -1e9, w = 0; surface.each((x, y, z) => { if (y < y0 || y > y1 || z < z0 || z > z1) return; if (z < lo) lo = z; if (z > hi) hi = z; w = Math.max(w, Math.abs(x)); }); return hi > lo ? { front: lo, back: hi, mid: (lo + hi) / 2, half: w } : null; }

function solveRight(hand, model) {
  const cfg = { ...RIGHT, ...RIGHTS[model.id] }, inv = new M().copy(model.root.matrixWorld).invert(), trigger = model.parts.trigger, region = box(new V(0, 0, 0), 0.125), surface = skin(meshes(model.root, [trigger, model.parts.hand_r]), inv, region).build(), T = skin(meshes(trigger), inv, box(model.local.trigger.pos, 0.05)).build();
  // Trigger: the front face, a little below its middle.
  const box3 = new THREE.Box3(); T.each((x, y, z) => box3.expandByPoint(new V(x, y, z))); const t = model.local.trigger.pos.clone(); if (T.size > 20) { const y = box3.min.y + (box3.max.y - box3.min.y) * 0.36; let z = 1e9; T.each((px, py, pz) => { if (Math.abs(py - y) < 0.003 && Math.abs(px) < 0.004) z = Math.min(z, pz); }); t.set(0, y, z < 1 ? z : t.z); } else t.y -= 0.01;
  // Lean of the grip from two slices through it.
  const back = model.data.shape.pistol ? 0.06 : 0.055, a = slice(surface, -0.012, -0.004, -0.045, back), b = slice(surface, -0.052, -0.044, -0.045, back), rake = cfg.rake ?? (a && b ? THREE.MathUtils.clamp(Math.atan2(b.mid - a.mid, 0.04) / rad, 0, 32) : 15), yaw = cfg.yaw * rad, r = rake * rad;
  const lean = new Q().setFromAxisAngle(new V(1, 0, 0), -r), along = new V(-Math.sin(yaw), 0, -Math.cos(yaw)).applyQuaternion(lean), out = new V(Math.cos(yaw), 0, -Math.sin(yaw)).applyQuaternion(lean), up = new V(0, 1, 0).applyQuaternion(lean), quat = frame(along, out), half = a?.half ?? 0.016, wrist = wristAt(hand, quat, new V(half, 0, a ? a.mid : 0));
  // Then forward, until the fold between thumb and index finger lies at the back of the grip.
  const F = hand.fingers, web = { a: F.thumb.seg[0].a.clone(), b: F.index.joints[0].clone(), p: new V(), q: new V() }; web.a.lerp(web.b, 0.3); web.b.lerp(web.a, 0.25); const webGap = () => surface.gap(web.p.copy(web.a).applyQuaternion(quat).add(wrist.pos), web.q.copy(web.b).applyQuaternion(quat).add(wrist.pos), 0.0105, 0.0105, 0.004);
  // Height: the index finger runs level to the trigger.
  const height = () => { const y = web.p.copy(F.index.joints[0]).applyQuaternion(quat).y + wrist.pos.y; wrist.pos.addScaledVector(up, (t.y + cfg.up - y) / up.y); }, report = { rake: Math.round(rake) }; wrist.pos.addScaledVector(along, -0.012);
  for (let i = 0; i < 2; i++) { height(); report.palm = hand.seat(wrist, out.clone().negate(), () => hand.palmGap(surface, wrist), { back: i ? 0.008 : 0.03, squash: cfg.squash }); report.web = hand.seat(wrist, along, () => Math.min(webGap(), hand.palmGap(surface, wrist) + 0.0015), { back: 0, travel: 0.05, squash: 0.002 }); }
  for (let i = 0; i < 20 && webGap() < -0.0035; i++) wrist.pos.addScaledVector(up, -0.001);
  const pose = {}, placed = []; for (const f of ['middle', 'ring', 'pinky']) { pose[f] = hand.close(f, surface, wrist, { side: f === 'middle' ? 0.02 : f === 'ring' ? 0 : 0.04, open: [-0.15, 0.1, 0.05], others: placed.length ? nearest(placed) : null }); if (hand.free && f === 'pinky') pose[f] = [pose[f][0], ...pose.ring.slice(1)]; placed.push(...keepLines(hand, f, pose[f], wrist)); }
  const others = nearest(placed), face = new V(0, 0.05, 1).normalize(), side = new V(-1, 0, -0.15).normalize(), pressed = t.clone().add(new V(0, 0, 0.0045)); pose.index = placeIndex(hand, surface, wrist, others, { to: t, face, dir: side, start: [0, 0.5, 0.8, 0.4] }); report.trigger = +(hand.lines('index', pose.index, wrist) && hand.pad.distanceTo(t) * 1000).toFixed(1);
  const pulled = placeIndex(hand, surface, wrist, others, { to: pressed, face, dir: side, start: pose.index }); let rail = 0; surface.each((x, y, z) => { if (Math.abs(y - t.y - 0.03) < 0.006 && Math.abs(z - t.z + 0.025) < 0.012) rail = Math.max(rail, x); });
  const ready = placeIndex(hand, surface, wrist, others, { to: new V(rail || 0.02, t.y + 0.03, t.z - 0.03), face: new V(-1, 0, 0), dir: new V(0, 0.05, -1).normalize(), start: [0.05, 0.15, 0.2, 0.1], touch: 1 });
  let left = 0; surface.each((x, y, z) => { if (Math.abs(y - t.y) < 0.012 && Math.abs(z + 0.01) < 0.015) left = Math.min(left, x); });
  pose.thumb = placeThumb(hand, surface, wrist, others, cfg.thumb === 'over' ? { to: new V((left || -0.016) - 0.001, t.y - 0.012, a ? a.mid - 0.022 : -0.025), dir: new V(0.05, -0.12, -1).normalize(), start: [-0.3, 0.55, 0, 0.35, 0.35] } : cfg.thumb);
  return { wrist, pose, pulled: { ...pose, index: pulled }, ready: { ...pose, index: ready }, report, clip: clipping(hand, surface, wrist, pose), rake: r };
}
/** Deepest point of every finger in the weapon, millimetres. For tests. */
function clipping(hand, surface, wrist, pose) { const out = {}; for (const f of FINGERS) { let g = 1; for (const L of hand.lines(f, pose[f], wrist).slice(f === 'thumb' ? 1 : 0)) g = Math.min(g, surface.gap(L.a, L.b, L.ra, L.rb, 0.02)); out[f] = +(g * 1000).toFixed(1); } out.palm = +(hand.palmGap(surface, wrist, 0, 0.02) * 1000).toFixed(1); return out; }

/** The left hand on `surface` around the point `at`. kind: cup, stick, wrap, tip. m = -1: directions below are for a left hand. */
function solveLeft(hand, surface, at, cfg, m = hand.m) {
  const s = -m, dirs = { // [fingers, back of the hand, direction of the last push, thumb]
    cup: [[0.8 * s, 0.12, -0.6], [-0.45 * s, -0.87, -0.2]], stick: [[0.42 * s, 0, -0.9], [-0.9 * s, 0, -0.42]], wrap: [[0.62 * s, -0.5, -0.6], [-0.78 * s, -0.1, -0.62]], tip: [[0.5 * s, 0.25, -0.83], [-0.62 * s, 0.78, -0.1]],
  }[cfg.kind], along = vec(cfg.along ?? dirs[0]).normalize(), out = vec(cfg.back ?? dirs[1]).normalize(), quat = frame(along, out), wrist = wristAt(hand, quat, at.clone().addScaledVector(out, 0.012)), pose = {}, placed = [], report = {};
  out.set(0, 1, 0).applyQuaternion(quat); along.set(0, 0, -1).applyQuaternion(quat); if (cfg.kind !== 'tip') report.seat = hand.seat(wrist, out.clone().negate(), () => hand.palmGap(surface, wrist), { back: 0.045, travel: 0.07, squash: cfg.squash ?? 0.002 });
  for (const f of ['middle', 'index', 'ring', 'pinky']) { pose[f] = hand.close(f, surface, wrist, { side: { middle: 0, index: 0.03, ring: 0, pinky: 0.02 }[f], open: [-0.2, 0.1, 0.05], others: placed.length ? nearest(placed) : null }); const like = { index: 'middle', ring: 'middle', pinky: 'ring' }[f]; if (hand.free && like) pose[f] = [pose[f][0], ...pose[like].slice(1)]; placed.push(...keepLines(hand, f, pose[f], wrist)); }
  const to = cfg.thumb ? at.clone().add(vec(cfg.thumb)) : null, dir = cfg.point ? vec(cfg.point).normalize() : cfg.kind === 'stick' ? new V(0.4 * s, 0.15, -0.9).normalize() : new V(0.05 * s, 0.35, -0.95).normalize(); pose.thumb = placeThumb(hand, surface, wrist, nearest(placed), { to, dir, start: cfg.kind === 'cup' ? [0.1, -0.1, 0, 0.1, 0.1] : [-0.2, 0.5, 0, 0.35, 0.3], w: 0.5 });
  return { wrist, pose, report, clip: clipping(hand, surface, wrist, pose) };
}

// ---------------------------------------------------------------- in the game
export function createGrips(w, ctx, { root, bones: given = null }) {
  const bones = given ?? {}, skins = []; root.traverse((o) => { if (o.isBone && !given) bones[o.name.replace(/[.](?=[lr]$)/, '_')] ??= o; if (o.isSkinnedMesh) skins.push(o); }); const hands = {}, arms = {}, sides = ['r', 'l'];
  for (const s of sides) { const H = bones[`hand_${s}`], inside = (o) => { for (let p = o; p; p = p.parent) if (p === H) return true; return false; }; hands[s] = new Hand(bones, skins.filter((m) => m.skeleton.bones.some(inside)), s); arms[s] = new Arm(bones, s, hands[s]); }
  const rig = w.rig, solved = new WeakMap(), quats = () => Array.from({ length: 15 }, () => new Q()), free = {}; for (const s of sides) { free[s] = {}; for (const n in FREE) free[s][n] = hands[s].bake(FREE[n]); }
  const bake = (s, g) => { g.quats = hands[s].bake(g.pose); if (g.pulled) g.pulledQ = hands[s].bake(g.pulled); if (g.ready) g.readyQ = hands[s].bake(g.ready); return g; };

  /** All grips of a weapon in its present fit. Cached for every combination that changes them. */
  function solve(model) {
    let book = solved.get(model); if (!book) solved.set(model, (book = { stamp: null, now: null, all: new Map() })); if (book.stamp === model.local.hand_l) return book.now; book.stamp = model.local.hand_l;
    const key = model.equipped.map((a) => a + (model.mounted.get(a)?.file ? '+' : '')).join(); if (book.all.has(key)) return (book.now = book.all.get(key)); const t0 = performance.now(); model.rest(); model.root.updateWorldMatrix(true, true); const inv = new M().copy(model.root.matrixWorld).invert(), set = { l: null, r: null, holds: {} };
    try {
      set.r = bake('r', book.right ??= solveRight(hands.r, model)); const under = model.equipped.find((a) => UNDER[a]), cfg = { ...LEFT, ...LEFTS[model.id], ...UNDER[under] }, at = model.local.hand_l.pos.clone(), surface = skin(meshes(model.root), inv, box(at, 0.125));
      if (cfg.kind === 'wrap') { for (const f of FINGERS) for (const L of keepLines(hands.r, f, set.r.pose[f], set.r.wrist)) surface.capsule(L.a, L.b, L.ra, L.rb); at.set(-0.03, 0.0, -0.03); }
      set.l = bake('l', solveLeft(hands.l, surface.build(), at, cfg));
      const list = { ...HOLDS, ...HOLDS_OF[model.id] }; for (const n in list) {
        const h = list[n], node = model.parts[n], part = meshes(node); if (!part.length) continue; const k = `${n}|${model.equipped.filter((a) => /gross|schnell/.test(a))}`; book.parts ??= {}; if (!book.parts[k]) {
          const b = new THREE.Box3(); for (const m of part) { m.geometry.computeBoundingBox(); b.union(m.geometry.boundingBox.clone().applyMatrix4(new M().multiplyMatrices(inv, m.matrixWorld))); } const c = b.getCenter(new V()); if (h.low) c.y = b.min.y + Math.min(h.low, (b.max.y - b.min.y) * 0.5);
          const g = bake(h.side, solveLeft(hands[h.side], skin(part, inv, box(c, 0.125)).build(), c, h)), rel = new M().multiplyMatrices(new M().copy(node.matrixWorld).invert(), model.root.matrixWorld).multiply(new M().compose(g.wrist.pos, g.wrist.quat, new V(1, 1, 1))); g.rel = { pos: new V(), quat: new Q() }; rel.decompose(g.rel.pos, g.rel.quat, new V()); g.node = node; g.side = h.side; book.parts[k] = g;
        } set.holds[n] = book.parts[k];
      }
    } catch (e) { console.error(`[grips] ${model.id}`, e); ctx.errors?.push({ name: `grips/${model.id}`, message: String(e?.message ?? e) }); }
    set.points = surface.count; set.ms = Math.round(performance.now() - t0); book.all.set(key, set); return (book.now = set);
  }

  // Grenades are held by the same rules, on their own model.
  const bombs = {}; loadGrenades(ctx).then(() => { for (const kind of ['frag', 'smoke']) { const g = createGrenade(ctx, kind), h = g.points.hand_l; g.root.updateWorldMatrix(true, true); h.updateWorldMatrix(true, false); const inv = new M().copy(h.matrixWorld).invert(), surface = skin(meshes(g.root, [g.parts.ring]), inv, box(new V(0, -0.03, 0), 0.14)).build(); bombs[kind] = bake('l', solveLeft(hands.l, surface, new V(0, 0, 0), { kind: 'stick', along: [0, 0, -1], back: [0, 1, 0], point: [0.7, 0.3, -0.6] })); } }).catch((e) => console.warn('[grips] grenades', e));

  // ---------------- every frame
  const S = {}; for (const s of sides) S[s] = { quats: quats(), goal: quats(), pos: new V(), quat: new Q(), old: quats(), oldPos: new V(), oldQuat: new Q(), blend: 1, set: null, held: 0, wrist: { pos: new V(), quat: new Q() } };
  const v = new V(), v2 = new V(), q = new Q(), q2 = new Q(), one = new V(), m = new M(), mr = new M(), view = new M(), shoulder = new V(), hint = new V(), G = { pos: new V(), quat: new Q() }, B = { pos: new V(), quat: new Q() }; let finger = 0, pull = 0, sinceShot = 1;
  const mix = (to, from, k) => { if (k <= 0) return; for (let i = 0; i < 15; i++) to[i].slerp(from[i], k); }, set = (to, from) => { for (let i = 0; i < 15; i++) to[i].copy(from[i]); };
  const place = (node, rel, out) => { node.updateWorldMatrix(true, false); m.compose(rel.pos, rel.quat, one.set(1, 1, 1)).premultiply(node.matrixWorld).premultiply(mr).decompose(out.pos, out.quat, one); return out; };
  function oneHand(s, set0, dt) {
    const st = S[s], g = set0[s], h = rig.hands[s], u = h.userData, rest = rig.model.local[`hand_${s}`], goal = st.goal; if (!g) return false; const pose = u.pose ?? 'grip';
    if (st.set !== g) { if (st.set && st.model === rig.model) { set(st.old, st.quats); st.oldPos.copy(st.pos); st.oldQuat.copy(st.quat); st.blend = 0; } st.set = g; st.model = rig.model; }
    // The solved wrist follows every offset other files gave to the hand.
    q.copy(rest.quat).invert().premultiply(h.quaternion); G.pos.copy(g.wrist.pos).sub(rest.pos).applyQuaternion(q).add(h.position); G.quat.copy(q).multiply(g.wrist.quat); set(goal, g.quats);
    if (s === 'r') { mix(goal, g.readyQ, 1 - finger); if (finger > 0.5) mix(goal, g.pulledQ, pull); }
    if (pose === 'grenade' && s === 'l') {
      const b = bombs[u.grip] ?? bombs.frag, k = smooth(u.share ?? 1); if (b) { B.quat.copy(h.quaternion).multiply(b.wrist.quat); B.pos.copy(b.wrist.pos).applyQuaternion(h.quaternion).add(h.position); G.pos.lerp(B.pos, k); G.quat.slerp(B.quat, k); mix(goal, b.quats, k); mix(goal, free.l.open, Math.max(smooth(u.open ?? 0) * k, 2.4 * k * (1 - k))); }
    } else if (free[s][pose]) mix(goal, free[s][pose], smooth(u.mix ?? 1));
    let name = u.attach, share = u.share ?? 1; if (!name && s === 'l' && pose === 'grip' && w.machine.action === 'reload' && set0.holds.magazine) { // older animations only move the hand to the magazine
      const p = rig.model.parts.magazine; p.updateWorldMatrix(true, false); v.setFromMatrixPosition(p.matrixWorld).applyMatrix4(mr); const moved = h.position.distanceTo(rest.pos); if (moved > 0.02) { name = 'magazine'; share = (1 - v.distanceTo(h.position) / 0.12) * Math.min(1, moved / 0.05); } }
    const hold = name && pose !== 'grenade' ? set0.holds[name] : null; if (hold && hold.side === s && share > 0) { const k = smooth(share); place(hold.node, hold.rel, B); G.pos.lerp(B.pos, k); G.quat.slerp(B.quat, k); mix(goal, hold.quats, k); mix(goal, free[s].open, 2.2 * k * (1 - k)); }
    // Another foregrip or a new model: slide over instead of jumping.
    if (st.blend < 1) { st.blend = Math.min(1, st.blend + dt / 0.22); const k = smooth(st.blend); G.pos.lerp(st.oldPos, 1 - k); G.quat.slerp(st.oldQuat, 1 - k); mix(goal, st.old, 1 - k); }
    st.pos.copy(G.pos); st.quat.copy(G.quat); const f = st.ready ? 1 - Math.exp(-28 * dt) : 1; for (let i = 0; i < 15; i++) st.quats[i].slerp(goal[i], f); st.ready = true;
    // Into the world, then the arm behind it.
    const M0 = rig.mount.matrixWorld; st.wrist.pos.copy(G.pos).applyMatrix4(M0); st.wrist.quat.setFromRotationMatrix(m.extractRotation(M0)).multiply(G.quat); shoulder.copy(SHOULDER[s]).applyMatrix4(view); hint.copy(ELBOW[s]).transformDirection(view); solveArm(arms[s], st.wrist, shoulder, hint);
    let n = 0; for (const f of FINGERS) for (const b of hands[s].fingers[f].bones) b.quaternion.copy(st.quats[n++]); arms[s].H.updateMatrixWorld(true); u.attach = u.share = u.mix = u.open = undefined; return true;
  }
  const api = {
    hands, solve, bombs, free, get pull() { return pull; }, get finger() { return finger; }, get set() { return rig.model ? solve(rig.model) : null; }, has: (n) => !!api.set?.holds[n],
    prepare() { for (const model of rig.models.values()) if (!model.placeholder || model === rig.model) solve(model); },
    on(name) { if (name === 'model') api.prepare(); else if (name === 'shot') sinceShot = 0; else if (name === 'reset' || name === 'switch') { for (const s of sides) S[s].ready = false; } },
    update(dt) {
      const model = rig.model; if (!model) return; const book = solve(model), mach = w.machine, act = mach.action, wish = rig.hands.r.userData.trigger; rig.hands.r.userData.trigger = undefined; rig.view.updateWorldMatrix(true, false); view.copy(rig.view.matrixWorld); rig.mount.updateWorldMatrix(true, false); mr.copy(rig.mount.matrixWorld).invert(); root.updateWorldMatrix(true, false);
      // Finger on the trigger while the weapon is ready, along the frame while running, reloading and looking at it.
      const on = wish ?? (mach.sprint < 0.35 && !['reload', 'inspect', 'melee', 'raise', 'lower', 'cook', 'throw'].includes(act)); finger += ((on ? 1 : 0) - finger) * (1 - Math.exp(-(on ? 26 : 13) * dt)); sinceShot += dt;
      const fire = on && ctx.state === 'playing' && ctx.input?.down?.('fire') ? 1 : 0, want = Math.max(fire, sinceShot < 0.06 ? 1 : 0); pull += (want - pull) * (1 - Math.exp(-(want ? 70 : 30) * dt));
      const t = model.parts.trigger, r = t.userData.rest; if (pull * finger > 0.01 && t.quaternion.equals(r.quat)) t.quaternion.multiply(q2.setFromAxisAngle(v2.set(1, 0, 0), -0.2 * pull * finger)); // nobody else moves it
      for (const s of sides) oneHand(s, book, dt);
    },
  };
  api.prepare(); return api;
}
