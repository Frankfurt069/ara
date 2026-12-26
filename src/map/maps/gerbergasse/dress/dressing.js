// Small things that make the quarter lived in: greenery at the foot of the walls, ivy, litter, and what stood at the doors when everybody left. Nothing here is solid,
// so everything is low, thin or tight against a wall. Positions in metres; the ground height comes from the layout.
import * as THREE from 'three';
import { pose } from '../../../builder.js';
import { reseed, rnd, vary } from '../arch/shapes.js';
import { poster } from './posters.js';
import { kit, bottle, sack } from './recipes.js';
const H = Math.PI / 2, PI = Math.PI;

// [model, x, z, turn, scale, y above the ground, { tint, rx, rz }]
const THINGS = [
  // Brunnenplatz: terrace of the inn, bakery door, linden
  ['chalkboard', -8.1, -1.5, 1.25, 1], ['pottedplant', -8.62, -4.85, 0.5, 1.05], ['pottedplant', -8.62, -1.45, 2, 1], ['stool', -7.0, -4.9, 0.4, 1], ['stool', -5.3, -0.3, 1.1, 1, 0.21, { rx: H }], ['broom', -8.72, -0.62, H, 1, 0, { rx: 0.09 }], ['mjug', -2.35, -8.2, 0.6, 1.5], ['mjug', -2.05, -8.35, 1.6, 1.5], ['basket2', 5.2, 3.95, 0.4, 1.1, 0.48],
  ['bucket', 2.95, -1.0, 0.4, 0.95], ['pottedplant', 7.35, -7.7, 1, 0.95], ['pottedplant', 9.55, -7.65, 3, 0.95], ['trash', 9.45, 4.6, -H, 1], ['tyre', 9.72, 2.8, H, 1, 0, { rz: 0.1 }], ['ladder', 9.55, -4.35, H, 1.25], ['manhole', -2.6, 1.6, 0.3, 0.95, -0.045], ['manhole', 3.4, -11, 0, 0.95, -0.4], ['picture', 0, 0, 0, 0.001, -2],
  // Gerbergasse
  ['trash', -15.6, -19.35, 0.1, 1], ['trash', 5.0, -19.3, 0.2, 1], ['pottedplant', -18.95, -14.98, 0.3, 1], ['pottedplant', -21.0, -14.98, 1.4, 1], ['chalkboard', -9.55, -15.35, 0.35, 0.95], ['stool', 4.75, -14.85, 0.2, 1], ['boots', 5.2, -17.75, 2.7, 0.9], ['manhole', -8, -17.6, 0.5, 1, -0.045], ['manhole', 19.4, -16.4, 0.5, 1, -0.045], ['can', 12.4, -20.1, 0.5, 1.1], ['pottedplant', 12.45, -19.95, 0.2, 1.05], ['suitcase', -21.6, -15.0, 0.12, 1, 0, { tint: [1.5, 0.9, 0.6] }], ['basket', 21.6, -15.6, 0.3, 1.2], ['tyre', 20.6, -19.35, 0, 1, 0, { rx: -0.12 }], ['tyre', 20.75, -19.15, 0.1, 1, 0, { rx: -0.2 }],
  // Westgasse, Ostgasse
  ['pottedplant', -23.42, -7.7, 2, 1], ['pottedplant', -23.42, -10.0, 1, 1], ['trash', -23.6, 5.4, 1.4, 1], ['tyre', -27.95, 5.4, H, 1, 0, { rz: -0.15 }], ['rim', -28.0, 6.1, H, 1.1, 0, { rz: -0.15 }], ['stump', -27.6, 2.9, 0.4, 0.45], ['axe', -27.6, 2.9, 0.6, 1.15, 0.17, { rz: 0.25 }], ['bucket', -28.0, 11.2, 0.2, 1], ['manhole', -26.4, -13, 0.5, 1, -0.045], ['suitcase2', -24.2, 2.2, 1.0, 1], ['chair', -24.3, 3.7, 2.4, 1],
  ['bucket', 27.85, -4.9, 1, 1], ['basket2', 23.55, -12.9, 0.4, 1.2], ['broom', 23.12, -0.7, -H, 1, 0, { rx: 0.09 }], ['boots', 23.3, 0.4, -1.2, 0.95], ['spade', 28.42, 9.0, -H, 1.1, 0, { rx: 0.12 }], ['spade', 28.42, 9.35, -H, 1.0, 0, { rx: 0.14 }], ['manhole', 26.2, -6.2, 0.5, 1, -0.045], ['trash', 28.85, 1.6, -H, 1],
  // Alleys
  ['bucket', -12.95, 2.45, 0.3, 1], ['trash', -10.0, 2.5, 0.1, 1], ['pottedplant', -15.45, 5.55, 0.3, 0.9], ['ladder', -21.4, 5.55, 0.1, 1.1], ['tub', 17.3, -5.4, 0.3, 1], ['bucket', 20.6, -5.35, 1, 1], ['mjug', 13.3, -8.7, 0.2, 1.4],
  // Yards
  ['pottedplant', -17.9, 11.55, 0.3, 1], ['can', -17.4, 11.6, 1, 1.1], ['basket', -16.0, 13.6, 0.4, 1.7], ['stool', -17.3, 15.4, 1, 1], ['tub', -20.4, 16.9, 0.4, 1.05], ['spade', -22.7, 13.4, H, 1.1, 0, { rx: 0.13 }], ['claypot', -22.55, 14.2, 0, 1.3], ['claypot', -22.5, 14.5, 1, 1], ['stump', -9.6, 16.85, 0.6, 0.5], ['axe', -9.6, 16.85, 0.2, 1.2, 0.2, { rz: 0.25 }], ['bucket', -8.0, 11.65, 1, 1], ['trunk', -4.95, 11.9, 0.1, 0.4], ['ladder', 3.0, 11.75, 0.1, 1.3], ['rim', 5.6, 13.75, 0, 1.1, 0, { rx: -0.2 }], ['tub', 13.4, 16.6, 0.6, 1.05], ['bucket', 14.6, 15.3, 0.4, 1], ['boots', 16.0, 11.4, 0.3, 0.95], ['broom', 12.7, 11.12, 0, 1, 0, { rx: -0.09 }], ['spade', 22.7, 12.0, -H, 1.1, 0, { rx: 0.13 }],
  // Ditch
  ['bucket', -4.2, 20.7, 0.7, 1, 0.1, { rz: H }], ['tyre', 5.9, 20.6, 0.4, 1, -0.02, { rx: -1.35 }], ['trunk', -10.8, 18.3, 0.35, 0.6, -0.12], ['trunk', 16.2, 21.0, -0.1, 0.55, -0.1], ['rock', -6.2, 18.3, 0.4, 2.2, -0.08], ['rock', 9.8, 20.9, 1.4, 2.8, -0.1], ['rock', 17.3, 18.4, 2.4, 2, -0.06], ['rock', -15.4, 18.1, 2, 2.4, -0.08], ['mcrate', 0.4, 18.2, 0.5, 1.1, 0, { rz: 0.14 }],
  // Inn. y counts from the floor
  ['clock', -16.02, -3.9, H, 1], ['picture', -16.06, -13.6, H, 0.9, 1.35], ['picture', -22.76, -7.2, H, 1, 1.3], ['dartboard.001', -22.76, -10.55, H, 1, 1.5], ['picture', -9.24, 0.95 + 0.65, -H, 0.9, 1.35], ['picture', -13.4, -6.27, 0, 1.0, 1.45], ['picture', -10.6, -6.27, 0, 0.8, 1.6], ['cabinet', -17.7, -6.1, 0, 0.9], ['wallclock', -13.6, -14.26, 0, 1, 1.95], ['trash', -9.55, -13.9, 0.1, 0.75], ['mjug', -14.9, -14.0, 0.3, 1.3], ['bucket', -14.4, -14.0, 1, 0.9], ['broom', -9.3, -8.6, -H, 1, 0, { rx: 0.09 }], ['chair', -19.2, -12.0, 0.7, 1], ['stool', -22.4, -10.2, 0.3, 1], ['pottedplant', -22.4, -6.95, 0.3, 1], ['pottedplant', -9.55, 1.5, 0.6, 1.1], ['chair', -10.3, -1.4, 2.6, 1, 0.22, { rx: H }], ['basket2', -14.9, -6.95, 0, 1.2],
  // Saddler, cooper
  ['stool', 8.5, -12.6, 0.4, 1], ['stool', 5.45, -11.7, 0.4, 1], ['picture', 2.24, -13.6, H, 0.9, 1.4], ['wallclock', 5.86, -11.6, -H, 1, 2.0], ['basket', 6.4, -13.9, 0, 1.4], ['lantern', 3.2, -8.45, 0.3, 1, 1.02], ['bucket', 9.5, -8.6, 0.3, 0.9], ['suitcase', 2.5, -8.6, H, 1, 0, { tint: [1.6, 0.9, 0.5] }], ['shelf', -5.62, 7.25, -H, [0.8, 0.95, 0.6]], ['tub', -14.4, 10.45, 0.4, 0.95], ['bucket', -11.7, 10.55, 0.4, 1], ['broom', -14.72, 6.9, H, 1, 0, { rx: 0.09 }], ['ladder', -11.0, 6.55, 0.05, 1.2],
  // Tannery
  ['tub', 10.7, -4.3, 0.3, 1.1], ['bucket', 13.8, -4.3, 1.2, 1], ['bucket', 18.6, -4.35, 0.2, 1], ['spade', 10.32, -0.4, H, 1.15, 0, { rx: 0.12 }], ['broom', 10.32, -0.8, H, 1, 0, { rx: 0.09 }], ['boots', 17.9, -4.5, 0.3, 1], ['shelf', 11.3, 3.35, PI, [0.9, 0.9, 0.6], 0, { hide: true }], ['stool', 21.3, 9.0, 0.3, 1], ['wallclock', 20.3, 10.75, PI, 1, 2.35, { hide: true }], ['basket', 14.9, 10.3, 0.2, 1.6], ['bucket', 22.4, 4.4, 1, 1],
  ['basket', 11.0, -4.2, 0.2, 1.6, 'loft'], ['stool', 19.0, 9.9, 1, 1, 'loft'], ['ladder', 21.9, -0.6, H, 1.2, 'loft'], ['bucket', 10.6, 8.6, 1, 1, 'loft'], ['broom', 10.35, 9.4, H, 1, 'loft', { rx: 0.09 }], ['lantern', 19.5, -4.4, 0.4, 1, 'loft'],
];

// Bills on walls and doors: [cell, x, height, z, turn, width, tilt]
const BILLS = [['notice', -8.785, 1.35, -2.25, H, 0.4, 0.02], ['market', -8.785, 1.35, 1.75, H, 0.42], ['notice', 9.785, 1.4, 3.0, -H, 0.4, -0.03], ['leather', 9.785, 1.35, 2.45, -H, 0.42], ['notice', 5.6, 1.4, -14.715, PI, 0.4], ['leather', 6.1, 1.35, -14.715, PI, 0.42, 0.02], ['notice', -18.75, 1.4, -14.715, PI, 0.4, 0.03], ['inn', -21.05, 1.3, -14.715, PI, 0.34], ['notice', -23.215, 1.4, -7.3, -H, 0.4], ['concert', -23.215, 1.35, -7.85, -H, 0.42, -0.02], ['cat', 23.215, 1.4, 0.7, H, 0.32, 0.04], ['notice', 23.215, 1.4, 0.2, H, 0.4], ['cat', -5.75, 1.45, 5.785, PI, 0.32, 0.03], ['notice', -13.95, 1.4, 5.785, PI, 0.4], ['concert', -16.07, 1.4, -3.2, H, 0.42], ['inn', -16.31, 1.45, -13.2, -H, 0.4], ['notice', 22.785, 1.4, 4.4, -H, 0.4]];

export function dressing(ctx, L, b, M, plain) { // models go into the fine cells of dress/models.js by themselves
  reseed(4711); const world = new THREE.Matrix4(), W = kit(b, world, M, plain, 4711), floor = (x, z) => { for (const h of Object.values(L.buildings)) if (h.floorY != null) { const [x0, x1, z0, z1] = h.footprint; if (x > x0 && x < x1 && z > z0 && z < z1) return h.floorY; } return L.groundY(x, z); };
  for (const [name, x, z, ry, s, y = 0, o = {}] of THINGS) if (!o.hide && !(plain && /^(pottedplant|chandelier|lantern|boots|can|rock|trunk|manhole)$/.test(name))) W.model(name, x, y === 'loft' ? 3.6 : floor(x, z) + y, z, ry, s, o);
  for (const [name, x, z, ry, s, y = 0] of THINGS) if (name === 'picture' && s > 0.1) { const n = Math.sin(ry), c = Math.cos(ry); poster(W, x * 7 % 2 > 1 || z < -10 ? 'print1' : 'print2', x + n * 0.006, floor(x, z) + y + 0.03 * s, z + c * 0.006, ry, 0.53 * s); }
  for (const [name, x, y, z, ry, w, tilt = 0] of BILLS) poster(W, name, x, floor(x, z) + y, z, ry, w, { tilt });
  greens(ctx, L, W, plain); ivy(b, W, L, plain); if (!plain) litter(L, W);
  // Rows of bottles behind the bar, coats and hides on hooks
  const q = W.sub(-16.33, 1.32, -11.7, -H); for (const y of [0, 0.42]) { q.wood(0, y, -0.02, 2.4, 0.03, 0.2, { mat: 'timber' }); for (const x of [-1, 0, 1]) q.wood(x, y - 0.14, -0.03, 0.03, 0.14, 0.16, { mat: 'timber' }); for (let i = 0; i < (plain ? 8 : 19); i++) { const x = -1.12 + i * 2.25 / (plain ? 8 : 19); if (rnd() < 0.85) (i % 6 === 4 ? q.model('goblet', x, y + 0.03, -0.02, i, 0.62) : bottle(q, x, y + 0.03, -0.02 + rnd(-0.03, 0.03), rnd(0.85, 1.05), i)); } }
}

/** Grass, weeds, nettles and ferns where a wall meets the ground and no foot steps. */
function greens(ctx, L, W, plain) {
  const doors = [], feet = [], open = (x, z, r) => x > L.bounds.x0 + 0.2 && x < L.bounds.x1 - 0.2 && z > L.bounds.z0 + 0.2 && z < L.bounds.z1 - 0.2 && !L.blocks.some((k) => x > k.x0 - r && x < k.x1 + r && z > k.z0 - r && z < k.z1 + r) && !Object.values(L.buildings).some((h) => h.floorY != null && x > h.footprint[0] - 0.2 - r && x < h.footprint[1] + 0.2 + r && z > h.footprint[2] - 0.2 - r && z < h.footprint[3] + 0.2 + r);
  for (const w of [...L.perimeter, ...Object.values(L.buildings).flatMap((h) => (h.walls ?? []).filter((v) => !v.upper))]) { for (const [a, c, lo] of w.openings ?? []) if (lo < 0.3) doors.push(w.axis === 'x' ? [(a + c) / 2, w.at] : [w.at, (a + c) / 2]); for (const s of [-1, 1]) feet.push([w.axis, w.at + s * ((w.t ?? 0.4) / 2 + 0.12), w.from, w.to]); }
  for (const k of L.blocks) for (const f of k.front) feet.push(f === 'n' || f === 's' ? ['x', f === 'n' ? k.z0 - 0.14 : k.z1 + 0.14, k.x0, k.x1] : ['z', f === 'w' ? k.x0 - 0.14 : k.x1 + 0.14, k.z0, k.z1]);
  let n = 0; for (const [axis, at, from, to] of feet) for (let s = from + rnd(0.1, 0.8); s < to; s += rnd(0.6, 2.4) * (plain ? 6 : 1)) {
    const [x, z] = axis === 'x' ? [s, at] : [at, s]; if (!open(x, z, 0.02) || doors.some(([a, c]) => Math.hypot(a - x, c - z) < 1.35)) continue; const y = L.groundY(x, z), yard = z > 11.3, ditch = y < -1.2, r = rnd(); n++;
    if (ditch && r < 0.5) W.model(`fern.${Math.floor(rnd(0, 4))}`, x, y - 0.02, z, rnd(0, 6), rnd(0.6, 1)); else if ((yard || ditch) && r < 0.68) for (let i = 0; i < 2; i++) W.model(`nettles.${[0, 1, 4, 5][Math.floor(rnd(0, 4))]}`, x + rnd(-0.15, 0.15), y, z + rnd(-0.05, 0.05), rnd(0, 6), rnd(2.2, 3.6)); else if (r < 0.8) W.model(`grass.${Math.floor(rnd(0, 6))}`, x, y - 0.01, z, rnd(0, 6), rnd(0.55, yard ? 1.5 : 0.95)); else W.model(`weeds.${Math.floor(rnd(0, 5))}`, x, y - 0.005, z, rnd(0, 6), rnd(0.8, 1.5));
  }
  if (plain) return; for (let i = 0; i < 30; i++) { const x = rnd(-17, 19), z = rnd(17.9, 21.2), y = L.groundY(x, z); if (open(x, z, 0.1)) W.model(`${i % 3 ? 'grass' : 'weeds'}.${Math.floor(rnd(0, 5))}`, x, y - 0.02, z, rnd(0, 6), rnd(0.8, 1.7), { tint: [1.3, 1.15, 0.7] }); }
}

/** Ivy: leaves that lie on the wall like tiles, on stems that fork upwards. [axis, wall face, middle along it, foot, width, height, direction out] */
const IVY = [['z', -9.0 + 0.2, 1.6, 0, 1.1, 5.4, 1], ['z', 10 - 0.2, 9.4, 0, 2.2, 5.2, -1], ['x', 17.6 + 0.22, -14.5, -1.9, 3.4, 2.2, 1], ['x', 17.6 + 0.22, 8.8, -1.9, 2.6, 2.2, 1], ['z', -23 + 0.22, 12.6, -0.6, 2, 2.3, 1], ['x', 21.4, -18.6, -1.9, 2.8, 6, -1], ['x', 21.4, 7.6, -1.9, 3.2, 6.6, -1], ['x', 11 + 0.02, 9.2, -0.6, 1.4, 5.6, 1]];
function ivy(b, W, L, plain) {
  for (const [axis, face, mid, y0, w, h, out] of IVY) {
    const pos = [], nor = [], n = Math.round(w * h * (plain ? 30 : 150)), V = (u, v, o) => (axis === 'x' ? [mid + u, y0 + v, face + out * o] : [face + out * o, y0 + v, mid + u]);
    const stems = Array.from({ length: Math.ceil(w * 2.2) }, () => ({ u: rnd(-w / 2, w / 2) * 0.55, a: rnd(-0.45, 0.45), h: h * rnd(0.45, 1), f: rnd(1, 3), p: rnd(0, 6) })), along = (s, v) => s.u + s.a * v * 0.6 + 0.14 * Math.sin(v * s.f + s.p);
    for (let i = 0; i < n; i++) { const s = stems[Math.floor(rnd(0, stems.length))], v = s.h * Math.sqrt(rnd(0, 1)) , spread = 0.1 + 0.42 * (1 - v / s.h) , u = along(s, v) + rnd(-1, 1) * spread * Math.sqrt(rnd()), o = 0.02 + rnd(0, 0.1) * (1 - v / h * 0.5), k = rnd(0.045, 0.09) * (plain ? 2 : 1), t = rnd(-0.9, 0.9), c = Math.cos(t), si = Math.sin(t), tilt = rnd(0.2, 0.8);
      const p = (x, y) => V(u + (x * c - y * si) * k, v + (x * si + y * c) * k, o - y * k * tilt * 0.5), shape = [[0, 0.9], [-0.85, 0.35], [-0.5, -0.55], [0, -1.15], [0.5, -0.55], [0.85, 0.35]].map(([x, y]) => p(x, y)), N = V(rnd(-0.4, 0.4), 0.5 + rnd(-0.2, 0.3), 1).map((q, j) => q - V(0, 0, 0)[j]), l = Math.hypot(...N) || 1, nn = N.map((q) => q / l);
      for (const [a, d, e] of [[0, 1, 2], [0, 2, 3], [0, 3, 4], [0, 4, 5]]) { pos.push(...shape[a], ...shape[d], ...shape[e]); nor.push(...nn, ...nn, ...nn); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); b.add('leaf', g, { collide: false });
    for (const s of stems) for (let v = 0; v < s.h * 0.8; v += 0.5) b.cyl('timber', V(along(s, v), v, 0.01), V(along(s, v + 0.5), v + 0.5, 0.01), Math.max(0.005, 0.022 * (1 - v / h)), { collide: false, seg: 5, shadow: false, tint: [0.7, 0.62, 0.55] });
  }
}

/** Dry leaves under the linden and in the corners, papers of the evacuation. */
function litter(L, W) {
  const leaf = (x, z, r) => { const y = L.groundY(x, z), k = rnd(0.03, 0.05); W.add('leather', new THREE.CircleGeometry(k, 5), { at: pose(x, y + 0.012 + rnd(0, 0.012), z, -H + rnd(-0.35, 0.35), rnd(0, 6), 0), tint: vary([[1.2, 0.9, 0.3], [0.9, 0.55, 0.25], [0.7, 0.8, 0.3]][r % 3], 0.3), shadow: false }); };
  for (let i = 0; i < 260; i++) { const a = rnd(0, 6.283), r = 0.9 + 4.4 * Math.sqrt(rnd()); const x = 6 + Math.cos(a) * r, z = 3.3 + Math.sin(a) * r; if (x < 9.7 && z < 5.8) leaf(x, z, i); }
  for (const [cx, cz, n, s] of [[-8.6, 5.7, 26, 0.7], [-4, 5.6, 18, 0.8], [9.5, 5.4, 40, 0.8], [-22.5, 5.6, 20, 0.6], [-14.6, -15.2, 20, 0.7], [22.6, -8.6, 18, 0.7], [-22, 17, 22, 0.8], [21.8, 17, 22, 0.8], [5.4, -17.4, 16, 0.6]]) for (let i = 0; i < n; i++) leaf(cx + rnd(-1, 1) * s, cz + rnd(-0.35, 0.35) * s, i);
  for (const [x, z] of [[-3.2, 3.1], [1.9, 2.7], [-6.2, -3.3], [-13, -16.6], [3.3, -16.7], [20.2, -15.7], [-24.4, -5.1], [-25.5, 10.4], [24.7, 5.2], [26, 9], [-16, 4.4], [0.9, -12.6], [11.6, -6.9]]) for (let i = 0; i < 3; i++) W.wood(x + rnd(-0.6, 0.6), L.groundY(x, z) + 0.012, z + rnd(-0.6, 0.6), 0.21, 0.003, 0.297, { mat: 'paint', c: 0, ry: rnd(0, 6), rx: rnd(-0.03, 0.03), tint: [0.85, 0.83, 0.76], shadow: false });
}
