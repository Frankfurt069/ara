// Hands on the weapon. Every grip is worked out on the real surface of the loaded model: the palm is laid on, each finger closes until it touches,
// thumb and trigger finger look for their place. So it fits any barrel, foregrip or new model without new numbers. The tables below only say what kind of grip it is.
//
//   const grips = createGrips(weapons, ctx, { root })     root = arm model, already below weapons.rig.view; skinned, bone names of src/characters/rig.js with _r and _l
//   grips.update(dt)      every frame from arms.js, after all other hooks. Sets hand, finger and arm bones. No allocation.
//   grips.on(name, a, b)  pass on the hook events        grips.prepare()  works out all loaded weapons now (loading screen), later ones on 'model'
//   grips.pull            0..1 how far the trigger is pulled
//
// Working out a weapon takes a second or more on a phone, so the results are kept in solved.js (node tools/arms/grips.mjs writes it: run that after a change to a weapon, an attachment under the
// barrel, the arms or the tables here). Every entry carries a mark of the models it was made for. If it no longer fits, the grip is worked out in the game as before: slower, never wrong.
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
import { ATTACHMENTS } from '../attachments/catalog.js';
import SOLVED from './solved.js';
import { createGrenade, loadGrenades } from '../equipment/models.js';
const V = THREE.Vector3, Q = THREE.Quaternion, M = THREE.Matrix4, vec = (a) => new V(...a), rad = Math.PI / 180, UP = new V(0, 1, 0);

// ---------------------------------------------------------------- tables. Angles in degrees, lengths in metres. Directions for the hand that is used.
/** Right hand. yaw: how far the palm goes around the back of the grip (0 = flat on its side), rake: lean of the grip (null: measured), up: height of the index knuckle above the trigger, low: how many millimetres below that it at least sits */
const RIGHT = { low: -4, yaw: 16, rake: null, up: 0.004, squash: 0.0022, thumb: 'over' };
const RIGHTS = { falk7: {}, wespe9: { rake: 20 }, brecher12: {}, lanze338: { low: 13 }, amboss6: {}, dorn45: { thumb: 'high' }, keiler762: {}, natter57: {}, marder308: {}, hammer44: {} };
/** Left hand. cup: handguard lies in the palm; stick: a vertical bar; wrap: around the right hand on a pistol. */
const LEFT = { kind: 'cup' };
// The thumb of the right hand lies high along the frame, so that the left palm can fill the grip below it; between them the gloves give way.
const LEFTS = { dorn45: { kind: 'wrap', low: 0.022 }, hammer44: { kind: 'wrap', low: 0.022, drop: 0.022 }, natter57: { kind: 'stick' } };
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
/** Parts a hand can hold. kind 'stick': like a bar, low = height above the lower end. 'tip': thumb and fingertips on a handle; 'ball': a knob in the hooked fingers; end = direction in which the handle sticks out of the weapon.
 *  along = fingers, back = back of the hand. solid: the rest of the weapon is in the way too. */
const MAGAZINE = { side: 'l', kind: 'stick', low: 0.045, solid: true, thumb: [-0.022, 0.06, -0.012], point: [0, 0.75, -0.65], thumbStart: [0, -0.8, 0, 0.1, 0.1] }, REAR = { side: 'l', kind: 'tip', end: [0, 0.1, 1], along: [0.45, -0.3, -0.85], back: [-0.3, 0.9, -0.4], solid: true }, PUMP = { side: 'l', kind: 'cup', solid: true };
const HOLDS = {
  falk7: { magazine: MAGAZINE, charge: REAR }, marder308: { magazine: MAGAZINE, charge: REAR }, brecher12: { pump: PUMP },
  wespe9: { magazine: MAGAZINE, charge: { side: 'l', kind: 'tip', end: [-1, 0.4, 0], along: [0.6, -0.05, -0.8], back: [-0.45, 0.85, -0.25], solid: true } },
  lanze338: { magazine: { ...MAGAZINE, low: 0.03 }, charge: { side: 'r', kind: 'ball', end: [0.8, -0.5, 0.3], along: [-0.1, 0.55, -0.83], back: [0.9, -0.42, 0], solid: true } },
  keiler762: { magazine: { ...MAGAZINE, low: 0.095 }, bolt: { side: 'r', kind: 'tip', end: [1, 0.2, 0], along: [-0.35, 0, -0.94], back: [0.6, 0.8, 0], solid: true } },
  amboss6: { magazine: MAGAZINE, charge: { side: 'r', kind: 'tip', end: [1, 0, 0], along: [-0.35, 0, -0.94], back: [0.6, 0.8, 0], solid: true }, cover: { side: 'l', kind: 'tip', end: [0, 0.4, 1], along: [0.4, -0.35, -0.85], back: [-0.2, 0.9, -0.4], solid: true } },
  natter57: { magazine: { side: 'l', kind: 'cup', along: [0.85, -0.35, -0.4], back: [-0.3, 0.92, -0.2], end: [0, 0, 1] }, charge: { side: 'l', kind: 'tip', end: [-1, 0, 0], along: [0.6, -0.05, -0.8], back: [-0.6, 0.78, -0.25], solid: true } },
  dorn45: { magazine: { ...MAGAZINE, low: 0.025, solid: false }, bolt: { side: 'l', kind: 'cup', end: [0, 0.3, 1], along: [0.88, -0.2, -0.42], back: [-0.2, 0.96, -0.15] } }, hammer44: { cylinder: { side: 'l', kind: 'stick', solid: true, thumb: [-0.02, 0.05, 0], point: [0, 0.6, -0.8], thumbStart: [0, -0.8, 0, 0.1, 0.1] } },
};
/** Attachments that change what the left hand touches. */
const NEAR = new Set(['under', 'side', 'barrel']), MAGS = /gross|schnell/;
const NOT_SOLID = /glass|reticle|beam|shade|led_/;
/** Shoulders in camera space and where the elbows want to go. */
const SINK = { shoulder: vec([-0.17, -0.62, -0.09]), elbow: vec([-0.5, -1, 0.35]) }; // left arm, see place of use
const SHOULDER = { r: vec([0.25, -0.27, 0.2]), l: vec([-0.2, -0.33, 0.0]) }, ELBOW = { r: vec([1, -0.6, 0]), l: vec([-1, -0.8, 0]) };

// ---------------------------------------------------------------- solving one grip
const box = (c, r) => new THREE.Box3(new V(c.x - r, c.y - r, c.z - r), new V(c.x + r, c.y + r, c.z + r));
/** Visible solid meshes below node. skip: nodes that are left out together with their children. */
function meshes(node, skip = []) { const out = [], go = (o, first) => { if (skip.includes(o) || (!first && !o.visible)) return; if (o.isMesh && !NOT_SOLID.test(o.material?.name ?? '') && !NOT_SOLID.test(o.name)) out.push(o); for (const c of o.children) go(c, false); }; go(node, true); return out; }
const skin = (list, inverse, region, surface = new Surface()) => { for (const m of list) surface.add(m, inverse, region); return surface; };
const wristAt = (hand, quat, at) => ({ quat, pos: at.clone().sub(hand.palmPoint.clone().applyQuaternion(quat)) });
/** Penetration of a finger as a cost. */
const inside = (surface, lines, others, soft) => { let c = 0; for (const L of lines) { let g = surface.gap(L.a, L.b, L.ra, L.rb, 0.004); if (g < soft) c += (g - soft) ** 2; if (others) { g = others(L); if (g < -0.003) c += (g + 0.003) ** 2; } } return c; };
const keepLines = (hand, f, pose, wrist) => hand.lines(f, pose, wrist).map((L) => ({ a: L.a.clone(), b: L.b.clone(), ra: L.ra, rb: L.rb }));
const nearest = (list) => (L) => { let g = 1; for (const o of list) g = Math.min(g, between(L, o)); return g; };

/** The thumb looks for a place near `to`, pointing along `dir`, touching the surface, not inside of anything. */
function placeThumb(hand, surface, wrist, others, { to, dir, start = [0, 0.4, 0, 0.3, 0.3], w = 1 }) {
  const rest = start.slice(), min = [-0.9, start[1] < -0.5 ? -1 : -0.5, -0.5, -0.12, -0.25], max = [0.7, 1.35, 0.5, 0.95, 1.25], cost = (x) => {
    const L = hand.lines('thumb', x, wrist), touch = surface.gap(L[2].a, L[2].b, L[2].ra, L[2].rb, 0.03); let c = inside(surface, L.slice(1), others, -0.0008) * 220000 + Math.max(0, touch) ** 2 * 9000; if (touch < -0.012 || surface.gap(L[1].a, L[1].b, L[1].ra, L[1].rb, 0.03) < -0.012) c += 60; // the middle line is inside
    c += Math.max(0, -0.004 - surface.gap(L[0].a, L[0].b, L[0].ra, L[0].rb, 0.004)) ** 2 * 60000; if (to) c += hand.pad.distanceToSquared(to) * 900 * w; if (dir) c += (1 - hand.tipDir.dot(dir)) * 0.7; for (let i = 0; i < 5; i++) c += (x[i] - rest[i]) ** 2 * (i === 2 ? 0.12 : 0.03); return c;
  };
  // A coarse look at everything the thumb can do, then downhill from the best places. Going through a thin magazine is a dead end otherwise.
  const tries = [[cost(start), start]]; for (const o of [-0.85, -0.5, -0.15, 0.2, 0.5]) for (const c of [-0.4, 0, 0.4, 0.8, 1.2]) for (const b of [0.1, 0.6]) { const x = [o, c, 0, b * 0.8, b]; tries.push([cost(x), x]); } tries.sort((a, b) => a[0] - b[0]);
  let best = null, value = 1e9; for (const [, s] of tries.slice(0, 4)) { const x = s.slice(), c = descend(cost, x, [0.17, 0.2, 0.12, 0.2, 0.2], min, max); if (c < value) { value = c; best = x; } } return best;
}
/** Index finger with its pulp on `to`; face: direction the pulp looks; dir: direction of the last segment. */
function placeIndex(hand, surface, wrist, others, { to, face, dir, start, touch = 0, warm = false, slack = 0 }) {
  const min = [-0.5, -0.45, 0, 0], max = [0.4, 1.6, 1.85, 1.15], cost = (x) => { const L = hand.lines('index', x, wrist); let c = (free ? 0 : inside(surface, L, others, -0.0006) * 90000) + ((hand.pad.x - to.x) ** 2 + Math.max(0, Math.abs(hand.pad.y - to.y) - slack) ** 2 + (hand.pad.z - to.z) ** 2 + (hand.pad.y - to.y) ** 2 * 0.06) * 6000; if (face) c += (1 - hand.padDir.dot(face)) * 0.12; if (dir) c += (1 - hand.tipDir.dot(dir)) * 0.3; if (touch) c += Math.max(0, surface.gap(L[2].a, L[2].b, L[2].ra, L[2].rb, 0.02)) ** 2 * 9000; c += (x[3] - x[2] * 0.5) ** 2 * 0.04 + x[0] * x[0] * 0.05; return c; };
  let free = false, best = null, value = 1e9; const reach = start.slice(); if (!warm) { free = true; descend(cost, reach, [0.15, 0.2, 0.2, 0.15], min, max); free = false; } // first the way there, then around the edges
  for (const s of warm ? [start] : [reach, start, [start[0], start[1] + 0.35, start[2] - 0.3, start[3]], [start[0], start[1] - 0.35, start[2] + 0.4, start[3]]]) { const x = s.map((v, i) => Math.min(max[i], Math.max(min[i], v))), c = descend(cost, x, [0.1, 0.2, 0.2, 0.15], min, max); if (c < value) { value = c; best = x; } } return best;
}
/** Middle of the points between two heights, for the lean of a grip. */
function slice(surface, y0, y1, z0, z1) { let lo = 1e9, hi = -1e9, w = 0; surface.each((x, y, z) => { if (y < y0 || y > y1 || z < z0 || z > z1) return; if (z < lo) lo = z; if (z > hi) hi = z; w = Math.max(w, Math.abs(x)); }); return hi > lo ? { front: lo, back: hi, mid: (lo + hi) / 2, half: w } : null; }

function solveRight(hand, model) {
  const cfg = { ...RIGHT, ...RIGHTS[model.id] }, inv = new M().copy(model.root.matrixWorld).invert(), trigger = model.parts.trigger, region = box(new V(0, 0, 0), 0.125), surface = skin(meshes(model.root, [trigger]), inv, region).build(), T = skin(meshes(trigger), inv, box(model.local.trigger.pos, 0.05)).build();
  // Trigger: the front face, a little below its middle.
  const box3 = new THREE.Box3(); T.each((x, y, z) => box3.expandByPoint(new V(x, y, z))); const t = model.local.trigger.pos.clone(); if (T.size > 20) { const y = Math.max(box3.min.y + (box3.max.y - box3.min.y) * 0.36, model.local.trigger.pos.y - 0.019); let z = 1e9; T.each((px, py, pz) => { if (Math.abs(py - y) < 0.003 && Math.abs(px) < 0.004) z = Math.min(z, pz); }); t.set(0, y, z < 1 ? z : t.z); } else t.y -= 0.01;
  // Lean of the grip from two slices through it.
  const back = model.data.shape.pistol ? 0.06 : 0.055, a = slice(surface, -0.012, -0.004, -0.045, back), b = slice(surface, -0.052, -0.044, -0.045, back), rake = cfg.rake ?? (a && b ? THREE.MathUtils.clamp(Math.atan2(b.mid - a.mid, 0.04) / rad, 0, 32) : 15), yaw = cfg.yaw * rad, r = rake * rad;
  const lean = new Q(), along = new V(), out = new V(), up = new V(0, 1, 0), quat = new Q(), half = a?.half ?? 0.016, tilt = (k) => { lean.setFromAxisAngle(new V(1, 0, 0), -r * k); along.set(Math.sin(yaw), 0, -Math.cos(yaw)).applyQuaternion(lean); out.set(Math.cos(yaw), 0, Math.sin(yaw)).applyQuaternion(lean); frame(along, out, quat); };
  tilt(1); const wrist = wristAt(hand, quat, new V(half, 0, a ? a.mid : 0)), palmAt = new V();
  // Then forward, until the fold between thumb and index finger lies at the back of the grip.
  const F = hand.fingers, web = { a: F.thumb.seg[0].a.clone(), b: F.index.joints[0].clone(), p: new V(), q: new V() }; web.a.lerp(F.thumb.joints[1], 0.85); web.b.lerp(web.a, 0.68).z += 0.009; // the skin hangs lower than a straight line
  const webGap = () => surface.gap(web.p.copy(web.a).applyQuaternion(quat).add(wrist.pos), web.q.copy(web.b).applyQuaternion(quat).add(wrist.pos), 0.0085, 0.0085, 0.004);
  // Height: the index finger runs level to the trigger.
  const height = (low) => { const y = web.p.copy(F.index.joints[0]).applyQuaternion(quat).y + wrist.pos.y; wrist.pos.addScaledVector(up, (t.y + cfg.up - low - y) / up.y); }, report = { rake: Math.round(rake) }; wrist.pos.addScaledVector(along, -0.012);
  const lay = (low, n) => { for (let i = 0; i < n; i++) { height(low); report.palm = hand.seat(wrist, out.clone().negate(), () => hand.palmGap(surface, wrist), { back: i ? 0.008 : 0.03, squash: cfg.squash }); report.web = hand.seat(wrist, along, () => webGap(), { back: 0.012, travel: 0.05, squash: 0.002 }); } };
  // As high as possible, but the middle finger has to pass below the trigger guard and the fold below the tail of the frame.
  // The bow of the trigger guard: the middle finger stays below it.
  let bow = 1; surface.each((x, y, z) => { if (Math.abs(x) < 0.005 && y < t.y - 0.004 && y > t.y - 0.032 && z > t.z - 0.022 && z < t.z - 0.004) bow = Math.min(bow, y); }); if (bow === 1) bow = t.y - 0.02;
  const above = (lines) => { let d = 0; for (const L of lines) for (const [p, rr] of [[L.a, L.ra], [L.b, L.rb]]) if (p.z < 0 && p.z < t.z + 0.03) d = Math.max(d, p.y + rr * 0.8 - bow); return d; };
  const reach = F.index.seg.reduce((n, e) => n + e.len, 0); let best = null; const attempt = (low, k) => {
    tilt(k); wrist.pos.copy(palmAt.set(half, 0, a ? a.mid : 0)).sub(web.p.copy(hand.palmPoint).applyQuaternion(quat)).addScaledVector(along, -0.012); lay(low / 1000, 2);
    const p = hand.close('middle', surface, wrist, { side: -0.1, open: [-0.15, 0.1, 0.05] }), m = clipOf(hand, surface, 'middle', p, wrist) + 0.002, b = webGap() + 0.003, q = hand.palmGap(surface, wrist) + 0.004, bad = (x) => Math.min(0.02, Math.max(0, -x));
    const far = web.p.copy(F.index.joints[0]).applyQuaternion(quat).add(wrist.pos).distanceTo(t), cost = Math.max(0, far - reach * 0.88) * 400 + Math.max(0, reach * 0.55 - far) * 300 + Math.min(0.02, above(hand.lines('middle', p, wrist))) * 500 + bad(m) * 400 + bad(b) * 450 + bad(q) * 450 + Math.max(0, 1.3 - p[1] - p[2]) * 5 + (low - cfg.low) * 0.15 + Math.max(0, low - Math.max(12, cfg.low)) * 0.25 + Math.abs(k - 0.7) * 1.2; if (!best || cost < best.cost) best = { cost, low, k, pos: wrist.pos.clone(), far: far / reach };
  };
  for (const k of [0.7, 0.25, -0.2]) for (let low = cfg.low; low <= Math.max(24, cfg.low + 12); low += 7) attempt(low, k); const first = best; for (const [d, e] of [[-3, 0], [3, 0], [0, 0.2], [0, -0.2]]) attempt(Math.max(cfg.low, first.low + d), first.k + e);
  tilt(best.k); wrist.pos.copy(best.pos); Object.assign(report, { low: best.low, tilt: +best.k.toFixed(2), cost: +best.cost.toFixed(1), far: +best.far.toFixed(2) });
  const pose = {}, placed = []; for (const f of ['middle', 'ring', 'pinky']) { pose[f] = hand.close(f, surface, wrist, { side: f === 'middle' ? -0.1 : f === 'ring' ? -0.1 : -0.08, open: [-0.15, 0.1, 0.05], others: placed.length ? nearest(placed) : null }); if (f !== 'middle') follow(hand, surface, wrist, pose, f, f === 'ring' ? 'middle' : 'ring'); placed.push(...keepLines(hand, f, pose[f], wrist)); }
  const others = nearest(placed), face = new V(0, 0.05, 1).normalize(), side = new V(-1, 0, -0.15).normalize(), pressed = t.clone().add(new V(0, 0, 0.0045)); pose.index = placeIndex(hand, surface, wrist, others, { to: t, face, dir: side, start: [0, 0.5, 0.8, 0.4], slack: 0.008 }); report.trigger = +(hand.lines('index', pose.index, wrist) && hand.pad.distanceTo(t) * 1000).toFixed(1);
  const pulled = placeIndex(hand, surface, wrist, others, { to: pressed, face, dir: side, start: pose.index, warm: true, slack: 0.008 }); let rail = 0; surface.each((x, y, z) => { if (Math.abs(y - t.y - 0.03) < 0.006 && Math.abs(z - t.z + 0.025) < 0.012) rail = Math.max(rail, x); });
  const ready = placeIndex(hand, surface, wrist, others, { to: new V(rail || 0.02, t.y + 0.03, t.z - 0.03), face: new V(-1, 0, 0), dir: new V(0, 0.05, -1).normalize(), start: [0.05, 0.15, 0.2, 0.1], touch: 1 });
  let left = 0; surface.each((x, y, z) => { if (Math.abs(y - t.y) < 0.012 && Math.abs(z + 0.01) < 0.015) left = Math.min(left, x); });
  pose.thumb = placeThumb(hand, surface, wrist, others, cfg.thumb === 'high' ? { to: new V((left || -0.016) - 0.001, t.y + 0.013, t.z + 0.028), dir: new V(0.03, 0.02, -1).normalize(), start: [-0.1, 0.35, 0, 0.15, 0.15] } : cfg.thumb === 'over' ? { to: new V((left || -0.016) - 0.001, t.y - 0.012, a ? a.mid - 0.022 : -0.025), dir: new V(0.05, -0.12, -1).normalize(), start: [-0.3, 0.55, 0, 0.35, 0.35] } : cfg.thumb);
  return { wrist, pose, trigger: t, pulled: { ...pose, index: pulled }, ready: { ...pose, index: ready }, report, clip: clipping(hand, surface, wrist, pose), rake: r };
}
const clipOf = (hand, surface, f, pose, wrist) => { let g = 1; for (const L of hand.lines(f, pose, wrist)) g = Math.min(g, surface.gap(L.a, L.b, L.ra, L.rb, 0.004)); return g; };
/** Deepest point of every finger in the weapon, millimetres. For tests. */
function clipping(hand, surface, wrist, pose) { const out = {}; for (const f of FINGERS) { let g = 1; for (const L of hand.lines(f, pose[f], wrist).slice(f === 'thumb' ? 1 : 0)) g = Math.min(g, surface.gap(L.a, L.b, L.ra, L.rb, 0.02)); out[f] = +(g * 1000).toFixed(1); } out.palm = +(hand.palmGap(surface, wrist, 0, 0.02) * 1000).toFixed(1); return out; }

/** A finger that found nothing, or got stuck stretched out, bends like the one next to it. */
function follow(hand, surface, wrist, pose, f, like) { const p = pose[f], n = pose[like], bent = (x) => x[1] + x[2]; if (!hand.free && Math.abs(p[1] - n[1]) < 0.75 && bent(p) > bent(n) * 0.55 && clipOf(hand, surface, f, p, wrist) < 0.003) return;
  for (const k of [1.2, 1.1, 1, 0.9, 0.8, 0.65]) { const c = [p[0], n[1] * (n[1] > 0 ? k : 1), n[2] * k, n[3] * k]; if ((bent(c) > bent(p) - 0.1 || Math.abs(p[1] - n[1]) > 0.75) && clipOf(hand, surface, f, c, wrist) > -0.003) { pose[f] = c; return; } } if (hand.free) pose[f] = [p[0], ...n.slice(1)]; }
/** A finger that still goes through something: lift it or roll it up, whatever is clear and closest to the way it was. */
const AWAY = [[-0.1, 0.35, 0.2], [-0.35, 0.3, 0.2], [0.2, 1.2, 0.7], [0.6, 1.5, 0.8], [1.1, 1.6, 0.8], [1.4, 1.75, 0.9], [-0.42, 0.05, 0.05], [-0.42, 1.2, 0.7]];
function clear(hand, surface, wrist, pose, f) {
  const now = clipOf(hand, surface, f, pose[f], wrist); if (now > -0.0035) return; let best = null, value = 1e9;
  for (const a of AWAY) { const p = [pose[f][0], ...a], g = clipOf(hand, surface, f, p, wrist), v = Math.max(0, -0.0015 - g) * 400 + Math.abs(a[0] - pose[f][1]) + Math.abs(a[1] - pose[f][2]) * 0.6 + (a[0] < 0 && a[1] < 1 ? 1.2 : 0); if (g > now + 0.002 && v < value) { value = v; best = p; } } if (best) pose[f] = best;
}
/** Middle of the part that sticks out furthest in the direction dir. */
function end(surface, dir, out, depth) { let far = -1e9; surface.each((x, y, z) => { far = Math.max(far, x * dir.x + y * dir.y + z * dir.z); }); const b = new THREE.Box3(), v = new V(); surface.each((x, y, z) => { if (x * dir.x + y * dir.y + z * dir.z > far - depth) b.expandByPoint(v.set(x, y, z)); }); return b.getCenter(out); }
/** The left hand on `surface` around the point `at`. kind: cup, stick, wrap, tip, ball. m = -1: directions below are for a left hand. */
function solveLeft(hand, surface, at, cfg, m = hand.m) {
  const s = -m, dirs = { // [fingers, back of the hand, direction of the last push, thumb]
    cup: [[0.78 * s, -0.16, -0.6], [-0.2 * s, -0.98, 0]], stick: [[0.08 * s, 0.05, -1], [-1 * s, 0, -0.08]], wrap: [[0.12 * s, -0.42, -0.9], [-1 * s, -0.05, -0.1]], tip: [[0.5 * s, 0.25, -0.83], [-0.62 * s, 0.78, -0.1]], ball: [[0.35 * s, 0.3, -0.9], [-0.95 * s, -0.2, 0]],
  }[cfg.kind], along = vec(cfg.along ?? dirs[0]).normalize(), out = vec(cfg.back ?? dirs[1]).normalize(), quat = frame(along, out), wrist = wristAt(hand, quat, at.clone().addScaledVector(out, 0.012)), pose = {}, placed = [], report = {};
  out.set(0, 1, 0).applyQuaternion(quat); along.set(0, 0, -1).applyQuaternion(quat); report.seat = hand.seat(wrist, out.clone().negate(), () => { let g = hand.palmGap(surface, wrist); if (cfg.kind === 'cup') for (const f of ['index', 'middle', 'ring']) { const L = hand.lines(f, [0, -0.2, 0.1, 0.05], wrist)[0]; g = Math.min(g, surface.gap(L.a, L.b, L.ra, L.rb) + 0.0005); } return g; }, { back: 0.045, travel: 0.07, squash: cfg.squash ?? 0.002 });
  if (cfg.kind === 'ball') { // a knob that points into the hand: index and middle finger hook around it, its end lies under their first joints, the thumb closes it from behind
    const hook = { index: [0.03, 0.42, 1.2, 0.5], middle: [0, 0.48, 1.25, 0.55], ring: [0, 0.62, 1.35, 0.6], pinky: [0, 0.75, 1.4, 0.6] }, I = hand.fingers.index.joints[0], K = hand.fingers.middle.joints[0], q = new V(I.x * 0.6 + K.x * 0.4, 0, K.z - 0.01).applyQuaternion(quat), back = along.clone().negate(), gap = (from, to) => { let g = 0.006; for (const f of ['index', 'middle']) for (const L of hand.lines(f, hook[f], wrist).slice(from, to)) g = Math.min(g, surface.gap(L.a, L.b, L.ra, L.rb)); return g; };
    wrist.pos.copy(at).sub(q).addScaledVector(out, 0.03).addScaledVector(along, 0.012); for (const o of [0.03, 0.01]) { report.seat = hand.seat(wrist, out.clone().negate(), () => Math.min(hand.palmGap(surface, wrist), gap(0, 1)), { back: o, travel: 0.06, squash: 0.0015 }); hand.seat(wrist, back, () => gap(1, 3), { back: o * 0.5, travel: 0.03, squash: 0.001 }); }
    for (const f of ['middle', 'index', 'ring', 'pinky']) { pose[f] = hook[f].slice(); clear(hand, surface, wrist, pose, f); placed.push(...keepLines(hand, f, pose[f], wrist)); }
    pose.thumb = placeThumb(hand, surface, wrist, nearest(placed), { to: at.clone().addScaledVector(along, -0.012).addScaledVector(out, -0.004), dir: null, start: FREE.pinch.thumb, w: 3 }); return { wrist, pose, report, clip: clipping(hand, surface, wrist, pose) };
  }
  if (cfg.kind === 'tip') { // the handle goes between the pulps of thumb, index and middle finger
    const p = FREE.pinch, a = hand.lines('index', p.index) && hand.pad.clone(), b = hand.lines('thumb', p.thumb) && hand.pad.clone(), mid = a.lerp(b, 0.42).applyQuaternion(quat); wrist.pos.copy(at).sub(mid); const lift = () => { let g = hand.palmGap(surface, wrist); for (const f of ['index', 'middle', 'ring']) for (const L of hand.lines(f, [0, 0.25, 0.3, 0.15], wrist)) g = Math.min(g, surface.gap(L.a, L.b, L.ra, L.rb)); return g; };
    for (let i = 0; i < 16 && lift() < -0.002; i++) wrist.pos.addScaledVector(out, 0.002); // the knuckles stay clear of the receiver
    pose.index = placeIndex(hand, surface, wrist, null, { to: at.clone().addScaledVector(along, 0.006), face: along.clone().negate(), dir: null, start: p.index.slice() }); placed.push(...keepLines(hand, 'index', pose.index, wrist));
    for (const f of ['middle', 'ring', 'pinky']) { pose[f] = hand.close(f, surface, wrist, { side: FREE.pinch[f][0], open: [0.25, 0.3, 0.15], max: [1.15, 1.3, 0.7], others: placed.length ? nearest(placed) : null }); if (hand.free) pose[f] = [p[f][0], ...pose.index.slice(1).map((x, i) => x + [0.06, 0.1, 0.05][i])]; clear(hand, surface, wrist, pose, f); placed.push(...keepLines(hand, f, pose[f], wrist)); }
    pose.thumb = placeThumb(hand, surface, wrist, nearest(placed), { to: at, dir: null, start: p.thumb, w: 3 }); return { wrist, pose, report, clip: clipping(hand, surface, wrist, pose) };
  }
  for (const f of ['middle', 'index', 'ring', 'pinky']) { pose[f] = hand.close(f, surface, wrist, { side: { middle: 0, index: 0.03, ring: 0, pinky: 0.02 }[f], open: [-0.2, 0.1, 0.05], others: placed.length ? nearest(placed) : null }); const like = { index: 'middle', ring: 'middle', pinky: 'ring' }[f]; if (like) follow(hand, surface, wrist, pose, f, like); clear(hand, surface, wrist, pose, f); placed.push(...keepLines(hand, f, pose[f], wrist)); }
  const to = cfg.thumb ? at.clone().add(vec(cfg.thumb)) : null, dir = cfg.point ? vec(cfg.point).normalize() : cfg.kind === 'stick' ? new V(0.15 * s, 0.2, -0.95).normalize() : new V(0.05 * s, 0.35, -0.95).normalize(); pose.thumb = placeThumb(hand, surface, wrist, nearest(placed), { to, dir, start: cfg.thumbStart ?? (cfg.kind === 'cup' ? [0.1, -0.1, 0, 0.1, 0.1] : cfg.kind === 'wrap' ? [-0.45, 0.2, 0, 0.1, 0.1] : [-0.2, 0.5, 0, 0.35, 0.3]), w: cfg.kind === 'wrap' || cfg.thumbStart ? 2 : 0.5 });
  return { wrist, pose, report, clip: clipping(hand, surface, wrist, pose) };
}

// ---------------------------------------------------------------- in the game
export function createGrips(w, ctx, { root, bones: given = null }) {
  const bones = given ?? {}, skins = []; root.traverse((o) => { if (o.isBone && !given) bones[o.name.replace(/[.](?=[lr]$)/, '_')] ??= o; if (o.isSkinnedMesh) skins.push(o); }); const hands = {}, arms = {}, sides = ['r', 'l'];
  for (const s of sides) { const H = bones[`hand_${s}`], inside = (o) => { for (let p = o; p; p = p.parent) if (p === H) return true; return false; }; hands[s] = new Hand(bones, skins.filter((m) => m.skeleton.bones.some(inside)), s); arms[s] = new Arm(bones, s, hands[s]); }
  const rig = w.rig, solved = new WeakMap(), quats = () => Array.from({ length: 15 }, () => new Q()), free = {}; for (const s of sides) { free[s] = {}; for (const n in FREE) free[s][n] = hands[s].bake(FREE[n]); }
  const bake = (s, g) => { g.quats = hands[s].bake(g.pose); if (g.pulled) g.pulledQ = hands[s].bake(g.pulled); if (g.ready) g.readyQ = hands[s].bake(g.ready); return g; };

  // ---- results from solved.js, as long as arms and weapon are still the same models
  const sum = (a) => a.reduce((h, x) => (Math.imul(h, 31) + Math.round(x)) | 0, 7).toString(36), mm = (p) => [p.x * 1000, p.y * 1000, p.z * 1000], mark = sum(sides.flatMap((s) => FINGERS.flatMap((f) => hands[s].fingers[f].joints.flatMap(mm)))), made = {}, table = SOLVED[mark] ?? {}, r4 = (x) => Math.round(x * 1e4) / 1e4, r5 = (x) => Math.round(x * 1e5) / 1e5;
  const points = (node, skip) => { let n = 0; const go = (o) => { if (skip.has(o)) return; if (o.isMesh) n += o.geometry.attributes.position.count; for (const c of o.children) go(c); }; go(node); return n; }, none = new Set();
  const signature = (model, extra = []) => { const skip = new Set(); for (const p of model.mounted.values()) { skip.add(p.node); for (const e of p.extra) skip.add(e); } const l = model.local; return sum([points(model.root, skip), ...extra.map((a) => (model.mounted.has(a) ? points(model.mounted.get(a).node, none) : 0)), ...mm(l.hand_r.pos), ...mm(l.hand_l.pos), ...mm(l.trigger.pos)]); };
  function known(key, sig, work) {
    const e = !w.freshGrips && table[key]; if (e && e.s === sig) { const pose = {}; FINGERS.forEach((f, i) => { pose[f] = e.p[i]; }); const g = { wrist: { pos: new V().fromArray(e.w), quat: new Q().fromArray(e.w, 3).normalize() }, pose, report: { known: true }, clip: {} }; if (e.t) { g.trigger = vec(e.t); g.pulled = { ...pose, index: e.i }; g.ready = { ...pose, index: e.j }; } return g; }
    const g = work(); made[key] = { s: sig, w: [...g.wrist.pos.toArray().map(r5), ...g.wrist.quat.toArray().map(r5)], p: FINGERS.map((f) => g.pose[f].map(r4)), ...(g.trigger ? { t: g.trigger.toArray().map(r5), i: g.pulled.index.map(r4), j: g.ready.index.map(r4) } : {}) }; return g;
  }

  /** All grips of a weapon in its present fit. Cached for every combination that changes them. */
  function solve(model) {
    let book = solved.get(model); if (!book) solved.set(model, (book = { stamp: null, now: null, all: new Map() })); if (book.stamp === model.local.hand_l) return book.now; book.stamp = model.local.hand_l;
    const key = model.equipped.map((a) => a + (model.mounted.get(a)?.file ? '+' : '')).join(); if (book.all.has(key)) return (book.now = book.all.get(key)); const t0 = performance.now(); model.rest(); model.root.updateWorldMatrix(true, true); const inv = new M().copy(model.root.matrixWorld).invert(), set = { l: null, r: null, holds: {}, points: 0 };
    try {
      const near = model.equipped.filter((a) => UNDER[a] || NEAR.has(ATTACHMENTS[a]?.kind)).sort(), sig = signature(model); set.r = bake('r', book.right ??= known(`${model.id}`, sig, () => solveRight(hands.r, model))); const under = model.equipped.find((a) => UNDER[a]), cfg = { ...LEFT, ...LEFTS[model.id], ...UNDER[under] }, at = model.local.hand_l.pos.clone();
      set.l = bake('l', known([model.id, 'l', ...near].join(), signature(model, near), () => { const surface = skin(meshes(model.root), inv, box(at, 0.125));
      if (cfg.kind === 'wrap') { for (const f of FINGERS) if (f !== 'thumb') for (const L of keepLines(hands.r, f, set.r.pose[f], set.r.wrist)) surface.capsule(L.a, L.b, L.ra, L.rb); const t = set.r.trigger; at.set(-0.03, -0.004 - (cfg.low ?? 0), -0.012); cfg.thumb = [t.x - 0.017 - at.x, t.y + 0.008 - (cfg.drop ?? 0) - at.y, t.z + 0.012 - at.z]; cfg.point = [0.06, 0.05, -1]; }
      surface.build(); const contact = (g) => FINGERS.reduce((n, f) => n + (Math.abs(g.clip[f]) < 3.5 ? 1 : 0), Math.abs(g.clip.palm) < 3.5 ? 2 : 0); let left = solveLeft(hands.l, surface, at, cfg);
      if (cfg.kind === 'cup' && contact(left) < 5) for (const z of [-0.018, -0.036, 0.018]) { const g = solveLeft(hands.l, surface, at.clone().setZ(at.z + z), cfg); if (contact(g) > contact(left) + 0.5) left = g; } // a magazine or a bracket in the way: a little further on
      set.points = surface.count; return left; }));
      const list = HOLDS[model.id] ?? {}; for (const n in list) {
        const h = list[n], node = model.parts[n], part = meshes(node); if (!part.length || model.placeholder) continue; const k = `${n}|${model.equipped.filter((a) => MAGS.test(a))}`; book.parts ??= {}; if (!book.parts[k]) {
          const g = bake(h.side, known(`${model.id},${k}`, signature(model, model.equipped.filter((a) => MAGS.test(a))), () => {
            const b = new THREE.Box3(); for (const m of part) { m.geometry.computeBoundingBox(); b.union(m.geometry.boundingBox.clone().applyMatrix4(new M().multiplyMatrices(inv, m.matrixWorld))); } const c = b.getCenter(new V()); if (h.low) c.y = b.min.y + Math.min(h.low, (b.max.y - b.min.y) * 0.5); const own = skin(part, inv, b).build(); if (h.end) end(own, vec(h.end), c, h.kind === 'cup' ? 0.05 : 0.014);
            return solveLeft(hands[h.side], h.solid ? skin(meshes(model.root), inv, box(c, 0.125)).build() : own, c, h);
          })), rel = new M().multiplyMatrices(new M().copy(node.matrixWorld).invert(), model.root.matrixWorld).multiply(new M().compose(g.wrist.pos, g.wrist.quat, new V(1, 1, 1))); g.rel = { pos: new V(), quat: new Q() }; rel.decompose(g.rel.pos, g.rel.quat, new V()); g.node = node; g.side = h.side; book.parts[k] = g;
        } set.holds[n] = book.parts[k];
      }
    } catch (e) { console.error(`[grips] ${model.id}`, e); ctx.errors?.push({ name: `grips/${model.id}`, message: String(e?.message ?? e) }); }
    set.ms = Math.round(performance.now() - t0); book.all.set(key, set); return (book.now = set);
  }

  // Grenades are held by the same rules, on their own model.
  const bombs = {}; loadGrenades(ctx).then(() => { for (const kind of ['frag', 'smoke']) { const g = createGrenade(ctx, kind), h = g.points.hand_l; g.root.updateWorldMatrix(true, true); h.updateWorldMatrix(true, false); bombs[kind] = bake('l', known(kind, sum([points(g.root, none), ...mm(h.position)]), () => { const inv = new M().copy(h.matrixWorld).invert(), surface = skin(meshes(g.root, [g.parts.ring]), inv, box(new V(0, -0.03, 0), 0.14)).build(); return solveLeft(hands.l, surface, new V(0, 0, 0), { kind: 'stick', along: [0, 0, -1], back: [0, 1, 0], thumb: [-0.012, -0.05, 0.03], point: [-0.35, -0.9, 0.15], thumbStart: [-0.2, 0.75, 0, 0.55, 0.5] }); })); } }).catch((e) => console.warn('[grips] grenades', e));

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
    const M0 = rig.mount.matrixWorld; st.wrist.pos.copy(G.pos).applyMatrix4(M0); st.wrist.quat.setFromRotationMatrix(m.extractRotation(M0)).multiply(G.quat);
    // A hand raised in front of the face brings the open end of the sleeve into the picture: the elbow sinks below the lower edge then, and stays nearly straight, because the cloth folds through itself in a sharp bend.
    v.copy(st.wrist.pos).applyMatrix4(m.copy(view).invert()); const high = s === 'l' ? smooth((v.y + 0.17) / 0.13) : 0;
    shoulder.copy(SHOULDER[s]).lerp(SINK.shoulder, high).applyMatrix4(view); hint.copy(ELBOW[s]).lerp(SINK.elbow, high).transformDirection(view); solveArm(arms[s], st.wrist, shoulder, hint, 0.8 + 0.15 * high);
    let n = 0; for (const f of FINGERS) for (const b of hands[s].fingers[f].bones) b.quaternion.copy(st.quats[n++]); arms[s].H.updateMatrixWorld(true); u.attach = u.share = u.mix = u.open = undefined; return true;
  }
  const api = {
    hands, solve, bombs, free, made, mark, get pull() { return pull; }, get finger() { return finger; }, get set() { return rig.model ? solve(rig.model) : null; }, has: (n) => !!api.set?.holds[n],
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
