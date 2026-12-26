// What people worked with in the Siedehalle: hoist, steam line, control stand, conveyor to the bridge, sack scale, rake rack, gates, floor drains.
import * as THREE from 'three';
import { foot, steel, runs, mound, skin, windowOf, glazing, slidingLeaf, lagged, hanger, axes, plate, sheetOf, rough, noise } from './kit.js';
import { gauge, wheel, valve, swivelChair, telephone, tubeLight, wallSwitch, fileRow, pallet } from '../../salzwerk/things.js';

export function shell(ctx, L, b) {
  const h = L.buildings.siedehalle, [x0, x1, z0, z1] = h.footprint, Y = h.floorY, glass = [], inner = { x0: x0 + 0.25, x1: x1 - 0.25, z0: z0 + 0.25, z1: z1 - 0.25 };
  // floor on the slab: screed in fields, thicker crust of salt and dirt in the corners is laid by the other parts
  b.box('swHallFloor', (x0 + x1) / 2, Y - 0.02, (z0 + z1) / 2, x1 - x0 - 0.41, 0.026, z1 - z0 - 0.41, { shadow: false });
  for (const w of h.walls) {
    const side = w.axis === 'x' ? Math.sign((z0 + z1) / 2 - w.at) : Math.sign((x0 + x1) / 2 - w.at), a = w.from + 0.2, c = w.to - 0.2, more = w.axis === 'x' ? 0 : 0.021;
    foot(b, w, side, a + (more ? 0.057 : 0), c - (more ? 0.057 : 0), Y); skin(b, 'swHallWall', w, side, a + more, c - more, 0.44, 3.3, 0.02); skin(b, 'swPlaster', w, side, a + more, c - more, 3.36, h.height - 0.002, 0.012); const k = w.t / 2; b.along(w.axis, 'concrete', a, c, 3.3, 3.36, w.at + side * k, w.at + side * (k + 0.05), { bevel: 0.006, shadow: false }); // above the ledge the lime wash is thin
    for (const o of w.openings) if (o[4] === 'window') windowOf(b, w, o, glass, { putty: o[2] < 4 });
    if (!b.plain && w.axis === 'x') for (let s = a + 0.4; s < c - 0.6; s += 2.6) if (w.openings.every(([p, q, , t]) => t < 3 || s < p - 0.4 || s > q + 0.4)) { b.box('swSteel', s, 3.36, w.at + side * (k + 0.02), 0.05, 0.03, 0.02, { shadow: false }); }
  }
  corners(b, h, 'swHallWall', 3.3, 'swPlaster', h.height - 0.002);
  return [glazing(ctx, glass, 'salzwerk hall windows')];
}

/** Plastered piers in the four corners of a room, over the masonry that reaches in there */
export function corners(b, h, low, y1, high, y2, s = 0.245) { const [x0, x1, z0, z1] = h.footprint; for (const [x, i] of [[x0 + 0.2, 1], [x1 - 0.2, -1]]) for (const [z, k] of [[z0 + 0.2, 1], [z1 - 0.2, -1]]) { b.span(low, x - i * 0.01, x + i * s, h.floorY, y1, z - k * 0.01, z + k * s, { shadow: false }); if (high) b.span(high, x - i * 0.01, x + i * s, y1, y2, z - k * 0.01, z + k * s, { shadow: false }); } }

export function gates(b, L, solid) {
  const h = L.buildings.siedehalle, Y = h.floorY, [x0, x1, , z1] = h.footprint, zi = z1 - 0.265, xi = x1 - 0.265, high = 3.72;
  const track = (axis, s0, s1, at, n) => { const y = Y + high + 0.115; b.along(axis, 'swBlack', s0, s1, y - 0.07, y - 0.005, at - 0.006, at + 0.006); b.along(axis, 'swBlack', s0, s1, y - 0.085, y - 0.071, at - 0.022, at + 0.022, { shadow: true }); for (let s = s0 + 0.12; s < s1; s += 0.9) b.along(axis, 'swBlack', s - 0.03, s + 0.03, y - 0.05, y + 0.1, at + n * 0.007, at + n * 0.045); };
  const leaf = (x, z, turn, w, o) => { slidingLeaf(b.at(x, Y + 0.035, z, turn), w, high - 0.03, o); if (turn) solid(x, Y, z, 0.14, high, w); else solid(x, Y, z, w, high, 0.14); };
  leaf(-36.15, zi - 0.0, Math.PI, 4.2, { diag: -1 }); track('x', -38.3, -29.9, zi - 0.03, 1); leaf(-22.15, zi, Math.PI, 4.2, {}); track('x', -24.3, -15.9, zi - 0.03, 1);
  leaf(xi, -25.3, -Math.PI / 2, 2.6, {}); leaf(xi, -17.65, -Math.PI / 2, 2.6, { diag: -1 }); track('z', -26.65, -16.3, xi - 0.03, 1);
  b.along('x', 'swBlack', -34, -30, Y + 0.0, Y + 0.012, z1 - 0.2, z1 - 0.14); b.along('x', 'swBlack', -20, -16, Y, Y + 0.012, z1 - 0.2, z1 - 0.14);
}

/** Channel with grating along a line of the floor; frame a hair above the screed */
export function drain(b, axis, s0, s1, at, y, w = 0.3) {
  const n = Math.max(1, Math.round((s1 - s0) / 1)), l = (s1 - s0) / n; b.along(axis, 'swShadow', s0, s1, y + 0.0075, y + 0.0105, at - w / 2, at + w / 2, { shadow: false }); for (const s of [-1, 1]) b.along(axis, 'galvanisedOld', s0, s1, y + 0.0, y + 0.018, at + s * (w / 2 + 0.012) - 0.012, at + s * (w / 2 + 0.012) + 0.012, { shadow: false });
  for (let i = 0; i < n; i++) { const c = s0 + (i + 0.5) * l; if (b.plain) continue; const k = Math.round(l / 0.04); for (let j = 0; j < k; j++) b.along(axis, 'galvanisedOld', c - l / 2 + (j + 0.5) * (l / k) - 0.006, c - l / 2 + (j + 0.5) * (l / k) + 0.006, y + 0.011, y + 0.017, at - w / 2, at + w / 2, { shadow: false }); for (const s of [-1, 1]) b.along(axis, 'galvanisedOld', c + s * (l / 2 - 0.012) - 0.01, c + s * (l / 2 - 0.012) + 0.01, y + 0.011, y + 0.0182, at - w / 2 + 0.001, at + w / 2 - 0.001, { shadow: false }); }
}

/** Monorail under the trusses with an electric chain hoist and a draining tub full of salt that nobody emptied */
export function hoist(b, L, text) {
  const h = L.buildings.siedehalle, xs = h.frames.xs, z = -18.75, lo = h.frames.trussY[0] - 0.052, H = 0.24, y = lo - 0.02 - H / 2, M = 'swOchre'; steel(b, M, 'I', [-38.7, y, z], [-13, y, z], H, 0.13, { t: 0.01, shadow: true });
  for (const x of xs) { b.box('swGreen', x, lo - 0.02, z, 0.16, 0.02, 0.26, { bevel: 0.002 }); if (!b.plain) for (const s of [-1, 1]) for (const e of [-1, 1]) b.bolt('swSteel', [x + s * 0.045, y + H / 2 - 0.012, z + e * 0.095], [0, -1, 0], { r: 0.011 }); } for (const x of [-38.68, -13.02]) b.box('swRed', x, y - 0.09, z, 0.02, 0.18, 0.12, { bevel: 0.003 });
  if (b.plain) return; const x = -21.8, t = b.at(x, y - H / 2, z); // the lower flange is y 0 of the trolley
  for (const s of [-1, 1]) { t.box('swBlack', 0, -0.16, s * 0.088, 0.36, 0.24, 0.014, { bevel: 0.004 }); for (const e of [-0.11, 0.11]) { t.cyl('swSteel', [e, 0.047, s * 0.024], [e, 0.047, s * 0.08], 0.036, { seg: 18 }); t.bolt('swSteel', [e, 0.047, s * 0.095], [0, 0, s], { r: 0.014 }); } } t.cyl('swSteel', [0, -0.11, -0.12], [0, -0.11, 0.12], 0.016);
  t.box(M, 0, -0.5, 0, 0.3, 0.34, 0.26, { bevel: 0.02, shadow: true }); t.cyl('swGrey', [0.15, -0.33, 0], [0.42, -0.33, 0], 0.115, { seg: 24, shadow: true }); for (let i = 0; i < 6; i++) t.cyl('swGrey', [0.19 + i * 0.036, -0.33, 0], [0.198 + i * 0.036, -0.33, 0], 0.13, { seg: 24 }); t.cyl('swBlack', [-0.15, -0.33, 0], [-0.3, -0.33, 0], 0.13, { seg: 24 }); t.box('swBlack', 0, -0.17, 0, 0.08, 0.1, 0.05); text.put('500 KG', x, y - H / 2 - 0.35, z + 0.131, 'south', { height: 0.07, color: 0x16181a });
  const hook = 3.62, chain = (cx, cz, ya, yb, r = 0.004, p = 0.03) => { const n = Math.floor((ya - yb) / p), g = new THREE.TorusGeometry(p * 0.42, r, 3, 6).scale(0.72, 1.25, 1); for (let i = 0; i < n; i++) b.add('swSteel', g, { matrix: new THREE.Matrix4().makeRotationY(i % 2 ? 1.57 : 0).setPosition(cx, ya - (i + 0.5) * p, cz), shadow: i % 3 === 0 }); };
  chain(x - 0.05, z, y - H / 2 - 0.5, hook + 0.17, 0.0045, 0.034); chain(x + 0.05, z, y - H / 2 - 0.5, hook + 0.17, 0.0045, 0.034); b.box(M, x, hook + 0.03, z, 0.17, 0.15, 0.07, { bevel: 0.015, shadow: true }); for (const s of [-1, 1]) b.box('swBlack', x, hook + 0.065, z + s * 0.0365, 0.1, 0.02, 0.006); b.pipe('swBlack', [[x, hook + 0.03, z], [x, hook - 0.03, z], [x + 0.045, hook - 0.06, z], [x + 0.045, hook - 0.12, z], [x - 0.01, hook - 0.15, z], [x - 0.05, hook - 0.1, z]], 0.013, { bend: 0.024 });
  // pendant switch on its cable
  b.cable('swRubber', [x + 0.2, y - H / 2 - 0.5, z + 0.08], [x + 0.55, 2.2, z + 0.5], 0.008, { sag: 0.12 }); const pend = b.at(x + 0.55, 1.9, z + 0.5, 0.4); pend.box(M, 0, 0, 0, 0.075, 0.3, 0.06, { bevel: 0.012 }); for (const [yy, m] of [[0.24, 'swRed'], [0.18, 'swBlack'], [0.12, 'swBlack']]) pend.cyl(m, [0, yy, 0.03], [0, yy, 0.042], 0.015, { seg: 14 });
  // tub: perforated steel, two lugs, salt inside, crust below
  const ty = hook - 0.98, tub = b.at(x - 0.0, ty, z, 0.3), W = 1.1, D = 0.75, T = 0.6; for (const s of [-1, 1]) { tub.box('galvanisedOld', 0, 0, s * D / 2, W, T, 0.006, { shadow: true }); tub.box('galvanisedOld', s * W / 2, 0, 0, 0.006, T, D, { shadow: true }); tub.box('swOchre', 0, T - 0.03, s * (D / 2 + 0.018), W + 0.07, 0.05, 0.03, { bevel: 0.004 }); tub.box('swOchre', s * (W / 2 + 0.018), T - 0.03, 0, 0.03, 0.05, D + 0.005, { bevel: 0.004 }); tub.box('swOchre', 0, 0, s * (D / 2 + 0.014), W + 0.05, 0.05, 0.022); }
  tub.box('galvanisedOld', 0, 0, 0, W, 0.008, D, { shadow: true }); for (const s of [-1, 1]) { for (let i = 0; i < 13; i++) for (let j = 0; j < 5; j++) tub.cyl('swShadow', [-0.48 + i * 0.08, 0.1 + j * 0.085, s * (D / 2 + 0.002)], [-0.48 + i * 0.08, 0.1 + j * 0.085, s * (D / 2 + 0.0045)], 0.009, { seg: 6, shadow: false }); runs(tub, 'swSalt', (q, v, o) => [s * q, v, s * (D / 2 + 0.034 + o)], -0.5, 0.5, T + 0.02, { hi: 0.2, lo: 0.02, from: 0.3, seed: s * 4 }); tub.pipe('swBlack', [[s * (W / 2 + 0.03), T - 0.06, 0], [s * (W / 2 + 0.03), T + 0.1, 0], [0, hook - 0.115 - ty, 0]], 0.0085, { bend: 0.03, shadow: true }); }
  tub.add('swSalt', sheetOf(22, 14, (i, j) => { const u = -W / 2 + 0.006 + ((W - 0.012) * i) / 22, v = D / 2 - 0.006 - ((D - 0.012) * j) / 14, e = Math.min(W / 2 - Math.abs(u), D / 2 - Math.abs(v)); return [u, T - 0.05 + 0.17 * (1 - Math.exp(-e * 6)) + 0.05 * rough(u * 6, v * 6), v]; }));
}

/** Steam line on the south columns, lagged; one drop with valve and trap to the wash place */
export function steam(b, L) {
  const h = L.buildings.siedehalle, z = h.frames.columnZ[1] - 0.36, y = 4.9, r = 0.115, [x0, x1] = h.footprint; lagged(b, [[x0 + 0.15, y, z], [-23.4, y, z], [-23.4, y, z - 1.1], [-20.6, y, z - 1.1], [-20.6, y, z], [x1 - 0.15, y, z]], r);
  for (const x of h.frames.xs) { b.box('swGreen', x, y - r - 0.075, z + 0.06, 0.08, 0.07, 0.4, { bevel: 0.003, shadow: true }); if (!b.plain) { steel(b, 'swGreen', 'L', [x, y - 0.52, z + 0.235], [x, y - 0.2, z - 0.1], 0.05, 0.05); b.box('swBlack', x, y - r - 0.006, z, 0.1, 0.012, 0.14); } }
  if (b.plain) return; const x = -28.2; b.pipe('swTeal', [[x, y - r, z], [x, 1.1, z], [x, 1.1, z + 0.12]], 0.024, { bend: 0.05 }); valve(axes(b, [x, 1.75, z], [0, 1, 0], [0, 0, -1]), 0.027); hanger(b, x, 1.1, z + 0.02, 0.024, 1.1); b.cyl('swRubber', [x, 1.1, z + 0.12], [x, 1.06, z + 0.2], 0.02);
}

/** Control stand on the west wall: desk with sloping panel, four cabinets, clock, telephone, the chair pushed back in a hurry */
export function control(b, m, L, text, solid) {
  const Y = L.buildings.siedehalle.floorY + 0.006, X = -39.765, z = -15.9, f = b.at(X, Y, z, Math.PI / 2), M = 'swGrey'; // x along the wall to the north is -x here: local x = -z, local z = into the hall
  // podium of chequer plate so that the feet stay dry
  f.box('swBlack', 0.9, 0, 0.98, 6.1, 0.1, 1.86, { bevel: 0.004 }); f.box('swChecker', 0.9, 0.1, 0.98, 6.14, 0.012, 1.9, { bevel: 0.002 }); solid(X + 0.98, Y, z - 0.9, 1.9, 0.112, 6.14, 'move'); const g = f.at(0, 0.112, 0);
  // cabinets
  for (let i = 0; i < 4; i++) {
    const c = g.at(1.55 + i * 0.63, 0, 0.21), H = 1.96; cabinet(c, i, { H }); if (b.plain) continue; for (const e of [-0.1, 0.02]) c.cyl('galvanised', [e, H, -0.13], [e, H + 1.24, -0.13], 0.0125); c.box('galvanised', -0.04, H + 0.6, -0.15, 0.2, 0.025, 0.05); if (i) text.put(`FELD ${i}`, X + 0.433, Y + 1.92, z - 1.55 - i * 0.63 + 0.02, 'east', { height: 0.04, color: 0x1a1a18 });
  }
  solid(X + 0.21, Y, z - 2.495, 0.42, 2.07, 2.52); f.box('galvanised', 1.35, 3.21, 0.16, 4.3, 0.05, 0.24, { bevel: 0.002, shadow: true });
  // desk: plinth, sloping panel with instruments, flat edge to write on
  const k = g.at(-0.35, 0, 0), w = 2.4; for (const s of [-1, 0, 1]) k.box(M, s * (w / 2 - 0.02), 0, 0.33, 0.035, 0.74, 0.58, { bevel: 0.004, shadow: true }); k.box(M, 0, 0.1, 0.06, w - 0.05, 0.62, 0.014); k.board('swVeneer', 0, 0.74, 0.52, w + 0.03, 0.032, 0.36, { bevel: 0.004 }); k.box(M, 0, 0.735, 0.175, w, 0.034, 0.31);
  plate(axes(k, [-w / 2, 0, 0], [0, 0, 1], [0, 1, 0]), M, [[0.02, 0.77], [0.335, 0.77], [0.335, 0.8], [0.13, 1.16], [0.02, 1.16]], 0.02); plate(axes(k, [w / 2, 0, 0], [0, 0, 1], [0, 1, 0]), M, [[0.02, 0.77], [0.335, 0.77], [0.335, 0.8], [0.13, 1.16], [0.02, 1.16]], 0.02);
  const lean = Math.atan2(0.205, 0.36), P = axes(k, [0, 0.98, 0.2325], [1, 0, 0], [0, Math.cos(lean), -Math.sin(lean)]); P.box('swGreen', 0, -0.207, -0.006, w - 0.022, 0.414, 0.012, { bevel: 0.002 }); k.box(M, 0, 1.146, 0.076, w - 0.022, 0.014, 0.112); k.box(M, 0, 0.77, 0.026, w - 0.022, 0.375, 0.012); solid(X + 0.36, Y, z + 0.35, 0.72, 0.9, 2.46); solid(X + 0.12, Y + 0.9, z + 0.35, 0.24, 0.38, 2.42);
  if (!b.plain) {
    for (let i = 0; i < 6; i++) gauge(P.at(-0.98 + i * 0.21, 0.09, 0), 0.078, { at: [0.02, 0.62, 0.02, 0.35, 0.02, 0.02][i], stem: 0 }); for (let i = 0; i < 3; i++) meter(P.at(0.38 + i * 0.17, 0.09, 0.001), 0.14, [0.05, 0.4, 0][i]); // recorder with its paper strip
    const R = P.at(0.95, 0.03, 0); R.box('swBlack', 0, -0.13, 0.014, 0.26, 0.29, 0.028, { bevel: 0.006 }); R.box('swPaper', 0, -0.1, 0.0302, 0.19, 0.22, 0.005, { shadow: false }); R.box('swRed', 0.02, 0.02, 0.0329, 0.1, 0.0022, 0.0006, { shadow: false }); R.box('swSteel', 0, 0.03, 0.031, 0.21, 0.006, 0.005, { shadow: false });
    for (let i = 0; i < 14; i++) { const u = -1.06 + i * 0.105; if (u > 0.72) break; lamp(P.at(u, -0.055, 0), ['swGreen', 'swGreen', 'swRed', 'swOchre', 'swWhite'][(i * 7) % 5]); if (i % 3 === 2) { P.cyl('swBlack', [u, -0.13, 0], [u, -0.13, 0.016], 0.021, { seg: 18 }); P.box('swBlack', u, -0.15, 0.022, 0.012, 0.042, 0.018, { bevel: 0.003, rotZ: 0.6 * (i % 2 ? 1 : -1) }); } else { P.cyl('swAlu', [u, -0.13, 0], [u, -0.13, 0.006], 0.018, { seg: 18 }); P.cyl(i % 2 ? 'swRed' : 'swBlack', [u, -0.13, 0.006], [u, -0.13, 0.014], 0.0125, { seg: 14 }); } P.box('swLabel', u, -0.182, 0.0005, 0.07, 0.014, 0.0008, { shadow: false }); }
    P.box('swWhite', -0.98 + 0.105 * 1, 0.186, 0.002, 0.36, 0.022, 0.006, { shadow: false }); telephone(k.at(0.86, 0.772, 0.52, -0.25), { mat: 'swGrey', off: true }); swivelChair(g.at(0.35, 0, 1.28), { turn: 2.7 });
    for (const [id, x, zz, t] of [['clipboard', -0.45, 0.53, 0.4], ['kettle', -1.0, 0.5, 2.4], ['papers', 0.2, 0.54, 0.05]]) m.put(id, m.at(x, id === 'kettle' ? 0.7725 : 0.777, zz, t, id === 'papers' ? 0.5 : 1), { parent: k.matrix });
    m.put('wall_clock', m.at(-0.9, 2.45, 0.012, 0), { parent: g.matrix }); wallSwitch(f.at(-1.86, 1.3, -0.012), { up: 1.9 }); wallSwitch(f.at(-1.98, 1.3, -0.012), { socket: true });
    // shelf with the shift books over the desk, notice with the shift plan
    g.board('swTimber', -0.1, 1.72, 0.12, 1.1, 0.025, 0.26); for (const s of [-1, 1]) { g.box('swBlack', -0.1 + s * 0.42, 1.55, 0.008, 0.03, 0.17, 0.005); g.box('swBlack', -0.1 + s * 0.42, 1.713, 0.11, 0.03, 0.005, 0.22); } fileRow(g.at(-0.62, 1.745, -0.01), 0.95, { gaps: 0.35 }); g.box('swLabel', -1.5, 1.5, -0.0065, 0.21, 0.297, 0.004, { shadow: false }); g.box('swLabel', -1.27, 1.56, -0.0065, 0.21, 0.297, 0.004, { shadow: false, rotZ: 0.03 });
    tubeLight(f.at(-0.3, 3.08, 0.75), 1.5, { on: false }); for (const s of [-1, 1]) f.box('swBlack', -0.3 + s * 0.6, 3.08, 0.38, 0.025, 0.025, 0.78);
  }
}
/** Switch cabinet standing at the origin of c, 0.62 wide, 0.4 deep, looking to +z: door, instruments, lamps, main switch, louvres */
export function cabinet(c, i, { M = 'swGrey', w = 0.62, H = 1.96, d = 0.4 } = {}) {
  c.box('swBlack', 0, 0, 0, w - 0.02, 0.1, d - 0.04); c.box(M, 0, 0.1, 0, w - 0.004, H - 0.1, d, { bevel: 0.006, shadow: true }); c.box(M, 0, 0.13, d / 2 + 0.009, w - 0.04, H - 0.17, 0.018, { bevel: 0.004 });
    c.box('swBlack', w / 2 - 0.075, 1.02, d / 2 + 0.024, 0.026, 0.15, 0.012, { bevel: 0.003 }); c.cyl('swSteel', [w / 2 - 0.075, 1.05, d / 2 + 0.018], [w / 2 - 0.075, 1.05, d / 2 + 0.036], 0.011); for (const y of [0.3, 1.8]) c.cyl(M, [-w / 2 + 0.018, y, d / 2 + 0.018], [-w / 2 + 0.018, y + 0.06, d / 2 + 0.018], 0.008); if (c.plain) return;
    c.box('swLabel', -0.02, 1.76, d / 2 + 0.019, 0.17, 0.05, 0.001, { shadow: false }); c.box('swBlack', -0.04, 1.44, d / 2 + 0.0195, 0.4, 0.24, 0.006); for (const s of [-1, 1]) meter(c.at(-0.04 + s * 0.095, 1.56, d / 2 + 0.0225), 0.13, 0.1 + 0.1 * i); for (let k = 0; k < 5; k++) lamp(c.at(-0.2 + k * 0.08, 1.33, d / 2 + 0.018), ['swRed', 'swGreen', 'swOchre'][(k + i) % 3]);
    if (i < 3) { c.lathe('swBlack', -0.04, 1.14, d / 2 + 0.018, [[0.045, 0], [0.042, 0.012], [0.03, 0.02], [0.03, 0.03], [0, 0.03]], { rotX: Math.PI / 2, seg: 20 }); c.box('swRed', -0.04, 1.105, d / 2 + 0.052, 0.016, 0.07, 0.014, { bevel: 0.003, rotZ: 0 }); } for (let k = 0; k < 7; k++) c.box('swShadow', -0.04, 0.3 + k * 0.03, d / 2 + 0.02, 0.3, 0.009, 0.005, { shadow: false });
}
/** Square moving coil instrument looking to +z */
export function meter(b, s = 0.13, at = 0) { b.box('swBlack', 0, -s / 2, 0.009, s, s, 0.018, { bevel: 0.004 }); b.box('swDial', 0, -s * 0.2, 0.0205, s * 0.84, s * 0.6, 0.004, { shadow: false }); if (b.plain) return; for (let i = 0; i <= 8; i++) { const a = -0.8 + i * 0.2; b.box('swShadow', Math.sin(a) * s * 0.46, -s * 0.24 + Math.cos(a) * s * 0.5, 0.0228, 0.0016, s * (i % 4 ? 0.05 : 0.09), 0.0006, { rotZ: -a, shadow: false }); } const a = -0.8 + at * 1.6, l = s * 0.5; b.box('swRed', Math.sin(a) * l / 2, -s * 0.24 + Math.cos(a) * l / 2 - l / 2, 0.0237, 0.0018, l, 0.0007, { rotZ: -a, shadow: false }); b.box('swBlack', 0, -s * 0.42, 0.0245, s * 0.5, s * 0.2, 0.004, { bevel: 0.0015, shadow: false }); }
/** Signal lamp, dark */
export function lamp(b, m) { b.cyl('swAlu', [0, 0, 0], [0, 0, 0.005], 0.0135, { seg: 14, shadow: false }); b.lathe(m, 0, 0, 0.005, [[0.0105, 0], [0.0105, 0.006], [0.006, 0.011], [0, 0.012]], { rotX: Math.PI / 2, seg: 14, shadow: false }); }

/** Trough belt from the hopper in the corner through the wall up to the bridge */
export function conveyor(b, L, solid) {
  const h = L.buildings.siedehalle, br = L.foerderbruecke, Y = h.floorY, x = -12.62, w = 0.5, A = [x, Y + 0.72, -12.35], C = [x, br.y + 1.05, br.beltZ - 0.35], M = 'swOchre', f = axes(b, [(A[0] + C[0]) / 2, (A[1] + C[1]) / 2, (A[2] + C[2]) / 2], ...slope(A, C)), l = Math.hypot(C[1] - A[1], C[2] - A[2]), tall = 0.16; // local x runs up along the belt, y is up from it, z to the right (west)
  for (const s of [-1, 1]) steel(f, M, 'U', [-l / 2, -0.1, s * (w / 2 + 0.05)], [l / 2, -0.1, s * (w / 2 + 0.05)], tall, 0.05, { t: 0.006, side: s, shadow: true });
  // belt: flat with raised edges, returning below; rollers under it
  for (const [y, k] of [[0.03, 1], [-0.17, 0]]) { f.box('swRubber', 0, y, 0, l - 0.1, 0.009, k ? 0.24 : 0.46, { shadow: true }); if (k) for (const s of [-1, 1]) f.box('swRubber', 0, y + 0.028, s * 0.178, l - 0.1, 0.009, 0.135, { rotX: -s * 0.45 }); }
  for (const s of [-1, 1]) { f.cyl('swSteel', [s * (l / 2 - 0.06), -0.065, -w / 2 - 0.02], [s * (l / 2 - 0.06), -0.065, w / 2 + 0.02], 0.098, { seg: 26, shadow: true }); for (const e of [-1, 1]) { f.box('swBlack', s * (l / 2 - 0.06), -0.13, e * (w / 2 + 0.11), 0.16, 0.13, 0.05, { bevel: 0.01 }); } }
  const n = Math.floor(l / 0.9); for (let i = 1; i < n; i++) { const u = -l / 2 + i * (l / n); f.cyl('swSteel', [u, -0.004, -0.115], [u, -0.004, 0.115], 0.031, { seg: 14 }); if (b.plain) continue; for (const s of [-1, 1]) f.cyl('swSteel', [u, 0.004, s * 0.13], [u, 0.062, s * 0.24], 0.03, { seg: 14 }); if (i % 3 === 0) f.cyl('swSteel', [u, -0.21, -0.25], [u, -0.21, 0.25], 0.028, { seg: 14 }); f.box(M, u, -0.1, 0, 0.05, 0.03, w + 0.04); }
  // salt that stayed on the belt
  if (!b.plain) f.add('swSalt', sheetOf(90, 6, (i, j) => { const u = -l / 2 + 0.2 + ((l * 0.55) * i) / 90, v = (0.5 - j / 6) * -0.3, e = 1 - Math.abs(j / 3 - 1) ** 2; return [u, 0.035 + e * 0.11 * Math.max(0, rough(u * 1.3 + 3, j * 0.2) * 1.7 - 0.45) * Math.min(1, i / 6) * Math.min(1, (90 - i) / 20) + (e > 0 ? 0.004 : 0), -v * -1]; }), { shadow: false });
  // hopper of sheet steel on legs above the lower end
  const H = b.at(x - 0.02, Y, -12.2), top = 1.42, wall = (p) => { H.quad('swTeal', p, { shadow: true }); H.quad('swTeal', [p[1], p[0], p[3], p[2]].map(([a, y, z]) => [a * 0.985, y + 0.002, z * 0.985]), { shadow: false }); }, a = 0.36, d = 0.48, c = 0.17, e = 0.26, yb = 0.98; wall([[-c, yb, e], [c, yb, e], [a, top, d], [-a, top, d]]); wall([[c, yb, -e], [-c, yb, -e], [-a, top, -d], [a, top, -d]]); wall([[c, yb, e], [c, yb, -e], [a, top, -d], [a, top, d]]); wall([[-c, yb, -e], [-c, yb, e], [-a, top, d], [-a, top, -d]]);
  for (const s of [-1, 1]) { H.box('swTeal', 0, top, s * d, 2 * a + 0.05, 0.035, 0.045, { bevel: 0.004 }); H.box('swTeal', s * a, top, 0, 0.045, 0.035, 2 * d - 0.045, { bevel: 0.004 }); for (const q of [-1, 1]) { steel(b, 'swTeal', 'L', [x - 0.02 + s * (a - 0.02), Y + 0.006, -12.2 + q * (d - 0.02)], [x - 0.02 + s * (a - 0.02), Y + top, -12.2 + q * (d - 0.02)], 0.05, 0.05, { up: [s, 0, 0], side: 1, shadow: true }); H.box('swTeal', s * (a - 0.02), 0.006, q * (d - 0.02), 0.1, 0.008, 0.1); } }
  H.add('swSalt', sheetOf(12, 12, (i, j) => { const u = -0.31 + (0.62 * i) / 12, v = 0.42 - (0.84 * j) / 12, q = Math.max(Math.abs(u) / 0.31, Math.abs(v) / 0.42); return [u, 1.36 + 0.13 * (1 - q * q) + 0.03 * rough(u * 9, v * 9) - (q > 0.9 ? 0.02 : 0), v]; }));
  solid(x, Y, -12.2, 0.78, 1.45, 1.0);
  // drive at the lower end, legs of the belt, frame and rubber flaps where it leaves the hall
  if (!b.plain) { const g = b.at(x - 0.02, Y, -11.45); g.box('swBlack', 0, 0, 0, 0.5, 0.03, 0.32); g.cyl('swBlue', [-0.18, 0.17, 0], [0.12, 0.17, 0], 0.1, { seg: 24, shadow: true }); g.box('swGrey', 0.18, 0.05, 0, 0.12, 0.24, 0.22, { bevel: 0.012 }); }
  const at = (z) => A[1] + ((z - A[2]) * (C[1] - A[1])) / (C[2] - A[2]), zw = h.footprint[3]; for (const z of [-10.3, -8.9]) for (const s of [-1, 1]) { steel(b, M, 'L', [x + s * (w / 2 + 0.03), Y + 0.008, z], [x + s * (w / 2 + 0.03), at(z) - 0.15, z], 0.05, 0.05, { up: [s, 0, 0], shadow: true }); b.box(M, x + s * (w / 2 + 0.03), Y + 0.006, z, 0.12, 0.008, 0.12); }
  const yw = at(zw); for (const s of [-1, 1]) { const zz = zw + s * 0.235; b.box('swBlack', x - 0.02, yw - 0.42, zz, 0.72, 0.84, 0.024, { bevel: 0.002 }); b.box('swShadow', x - 0.02, yw - 0.36, zz + s * 0.0142, 0.6, 0.72, 0.005, { shadow: false }); } for (let i = 0; i < 5; i++) b.box('swRubber', x - 0.24 + i * 0.11, yw + 0.08, zw - 0.262, 0.104, 0.28, 0.006, { rotX: b.random(0.1, 0.3) });
  const lz = 4.2, g = new THREE.BoxGeometry(0.62, 0.36, Math.hypot(lz, lz * 0.47)); g.rotateX(-Math.atan2(C[1] - A[1], C[2] - A[2])).translate(x, at(-10) - 0.08, -10); b.collider(g, 'metal'); const o = new THREE.BoxGeometry(0.62, 0.36, 5.4); o.rotateX(-Math.atan2(C[1] - A[1], C[2] - A[2])).translate(x, at(-5.6) - 0.08, -5.6); b.collider(o, 'metal');
}
const slope = (A, C) => { const d = Math.hypot(C[1] - A[1], C[2] - A[2]), u = [0, (C[1] - A[1]) / d, (C[2] - A[2]) / d]; return [u, [0, u[2], -u[1]]]; };

/** Rake rack, sack scale and wash place on the south wall between the gates */
export function tools(b, m, L, text, solid) {
  const h = L.buildings.siedehalle, Y = h.floorY + 0.006, z = h.footprint[3] - 0.22, f = b.at(-27.1, Y, z, Math.PI); // x of f runs to the west
  // board with hooks, rakes and shovels hanging from it
  f.board('swTimber', 0, 1.78, 0.02, 2.6, 0.12, 0.03); f.board('swTimber', 0, 0.98, 0.02, 2.6, 0.1, 0.03); const tool = (x, kind, tilt = 0) => { const g = f.frame(new THREE.Matrix4().makeRotationZ(tilt).setPosition(x, 1.84, 0.075)); f.cyl('swSteel', [x, 1.85, 0.03], [x, 1.868, 0.11], 0.005); const long = kind === 'rake' ? 1.72 : 1.45; g.cyl('swTimber', [0, 0.22, 0], [0, 0.22 - long, 0], 0.0155, { seg: 10, shadow: true }); if (kind === 'rake') { g.board('swTimber', 0, 0.2 - long, 0, 0.56, 0.1, 0.022); for (const s of [-1, 1]) g.box('swSteel', s * 0.1, 0.24 - long, 0.013, 0.22, 0.02, 0.004, { rotZ: s * 0.5 }); } else { g.box('swSteel', 0, -0.28 + 0.22 - long + 0.06, 0.012, 0.26, 0.32, 0.004, { rotX: -0.06 }); g.cyl('swSteel', [0, 0.32 - long, 0.004], [0, 0.16 - long, 0.012], 0.021, { seg: 10 }); g.box('swTimber', 0, 0.21, 0, 0.12, 0.03, 0.03, { bevel: 0.006 }); } };
  if (!b.plain) { tool(-1.05, 'shovel', 0.02); tool(-0.55, 'rake'); tool(0.1, 'rake', -0.015); tool(0.62, 'shovel', -0.02); for (const x of [1.0, 1.2]) f.cyl('swSteel', [x, 1.85, 0.03], [x, 1.868, 0.11], 0.005); m.put('rubber_boots', m.at(1.12, 0, 0.26, 0.4), { parent: f.matrix }).put('life_jacket', m.at(1.1, 0.93, 0.13, 0), { parent: f.matrix }); m.put('bucket', m.at(-1.55, 0, 0.3, 1), { parent: f.matrix }).put('extinguisher', m.at(1.95, 0.55, 0.02, 0), { parent: f.matrix }); text.put('SCHAUFELN HIER AUFHÄNGEN', -27.1, Y + 2.24, z - 0.002, 'north', { height: 0.055, color: 0x2a2a26, style: 'paint' }); }
  if (!b.plain) { // platform scale with a sack that was being filled, full ones beside it, one of them burst
    const g = b.at(-24.92, Y, -8.98, Math.PI); g.box('swGreen', 0, 0.03, 0.1, 0.56, 0.12, 0.72, { bevel: 0.012, shadow: true }); g.box('swChecker', 0, 0.15, 0.1, 0.55, 0.012, 0.71, { bevel: 0.002 }); for (const q of [-1, 1]) for (const e of [-0.2, 0.4]) g.cyl('swBlack', [q * 0.25, 0.04, e], [q * 0.29, 0.04, e], 0.04, { seg: 14 });
    g.box('swGreen', 0, 0.03, -0.32, 0.13, 1.12, 0.1, { bevel: 0.01, shadow: true }); g.box('swGreen', 0.02, 1.15, -0.3, 0.62, 0.05, 0.07, { bevel: 0.006 }); g.box('swBrass', 0.02, 1.24, -0.28, 0.56, 0.022, 0.012); g.cyl('swBrass', [0.12, 1.2, -0.27], [0.12, 1.28, -0.27], 0.02, { seg: 14 }); for (const q of [-0.24, 0.27]) g.box('swGreen', q, 1.2, -0.29, 0.018, 0.09, 0.03, { bevel: 0.003 });
    openSack(g.at(0, 0.162, 0.12, 0.3)); for (const [x, y, d, t, r] of [[-0.75, 0, 0.32, 0.12, 0], [-0.77, 0.145, 0.3, -0.1, 0.02], [-0.73, 0.29, 0.34, 0.2, -0.02]]) sack(g.frame(new THREE.Matrix4().makeRotationY(t).setPosition(x, y, d)), r); sack(g.frame(new THREE.Matrix4().makeRotationX(1.36).setPosition(-1.36, 0.36, 0.02)), 3); mound(b, 'swSalt', -24.75, Y + 0.002, -9.75, 0.5, 0.3, 0.05, { seed: 4, rag: 0.55 }); m.put('spade', m.at(-24.28, 0.02 + Y, -8.62, 0.3, 1, -0.2), {});
  }
  solid(-24.92, Y, -8.95, 0.56, 1.2, 0.8); solid(-24.17, Y, -9.3, 0.5, 0.42, 0.75);
}
/** Full jute sack lying on its side, 0.48 x 0.145 x 0.74, its long side along z */
export function sack(b, seed = 0, m = 'swJute') { const g = new THREE.SphereGeometry(1, 20, 12), P = g.attributes.position, pw = (v, e) => Math.sign(v) * Math.abs(v) ** e; for (let i = 0; i < P.count; i++) { let x = pw(P.getX(i), 0.42), y = P.getY(i), z = pw(P.getZ(i), 0.42); const end = Math.max(0, Math.abs(z) - 0.8) / 0.2, w = 1 + 0.05 * (rough(x * 3 + seed, z * 3) - 0.5); y = pw(y, 0.75) * (1 - 0.75 * end ** 2) * (1 - 0.35 * Math.abs(x) ** 4) + 0.12 * (rough(x * 4 + seed * 3, z * 5) - 0.5); P.setXYZ(i, x * 0.24 * w * (1 + 0.06 * end), 0.072 + y * 0.072, z * 0.37 * w); } g.computeVertexNormals(); b.add(m, g, { shadow: true }); for (const s of [-1, 1]) b.box('swRope', 0, 0.066, s * 0.368, 0.44, 0.006, 0.014, { shadow: false }); }
function openSack(b) { const n = 32, m = 11, T = [[0.2, 0], [0.23, 0.05], [0.24, 0.16], [0.235, 0.28], [0.215, 0.38], [0.205, 0.46], [0.215, 0.5], [0.235, 0.5], [0.24, 0.455], [0.235, 0.42], [0.225, 0.44], [0.195, 0.43]]; b.add('swJute', sheetOf(n, m, (i, j) => { const a = -(i % n) / n * Math.PI * 2, [r, y] = T[j], k = 1 + 0.09 * (noise(Math.cos(a) * 3 + 5, Math.sin(a) * 3 + y * 3) - 0.5) + (j > 3 ? 0.035 * Math.sin(a * 9) : 0); return [Math.cos(a) * r * k, y + (j > 4 ? 0.02 * Math.sin(a * 3) : 0), Math.sin(a) * r * k * 0.82]; }), { shadow: true }); mound(b, 'swSalt', 0, 0.4, 0, 0.215, 0.175, 0.075, { seg: 20, rings: 5, rag: 0.05, seed: 2, crumbs: 0 }); }

/** The north aisle under the catwalk and what stands about: stock, drums, a compressor, the tool cart at the fan somebody was repairing, lamps, painted walkway */
export function stock(b, m, L, text, solid) {
  const h = L.buildings.siedehalle, Y = h.floorY + 0.006, [x0, x1, z0, z1] = h.footprint, N = z0 + 0.24;
  // painted edge of the walkway: long strokes, worn by feet
  const line = (axis, s0, s1, at) => { const hgt = 0.62, k = Math.round((s1 - s0) / hgt), M = Math.PI / 2; for (let i = 0; i < k; i++) { const s = s0 + (i + 0.5) * hgt; text.put('I', axis === 'x' ? s : at, Y + 0.001 + (i % 2) * 0.0045, axis === 'x' ? at : s, 0, { height: hgt + 0.012, color: 0xc89a2e, style: 'paint', pitch: -M, roll: axis === 'x' ? M : 0 }); } };
  line('x', -36.4, -15.7, -15.75); line('x', -36.4, -15.7, -11.3); line('z', -22.6, -17.3, -27.5); if (b.plain) return; text.put('GANG FREIHALTEN', -27.6, Y + 0.001, -14.9, 0, { height: 0.34, color: 0xc89a2e, style: 'paint', pitch: -Math.PI / 2 });
  // stock against the north wall, clear of the way
  const put = (id, x, z, t = 0, o = {}) => { m.put(id, m.at(x, Y + (o.y ?? 0), z, t), o); const [w, tall, d] = m.size(id); if (!o.y && !o.soft) { const c = Math.abs(Math.cos(t)), s = Math.abs(Math.sin(t)); solid(x, Y, z, w * c + d * s, tall, w * s + d * c); } };
  put('steel_shelf', -27.6, N + 0.3); put('steel_shelf', -26.4, N + 0.3); put('compressor', -22.3, N + 0.42, Math.PI / 2); put('barrel_plastic', -38.9, N + 0.45, 0.3); put('barrel_plastic', -38.15, N + 0.42, 1.7); put('barrel_plastic', -38.6, N + 1.12, 2.4); put('trash_can', -16.4, N + 0.45, 0.2); put('tool_cart', -26.35, -21.75, 1.72); put('toolbox', -25.75, -18.95, 0.7, { soft: true }); put('hand_truck', -24.3, -12.0, 0.5, { soft: true }); put('jerrycan', -23.7, N + 0.3, 1.3, { soft: true }); put('gas_bottle', -21.05, N + 0.35, 0.4); put('ladder', -18.6, N + 0.5, 0.2);
  goods(b, m, b.at(-27.6, Y, N + 0.3), 'steel_shelf', [['flanges', 0, -0.35], ['flanges', 0, -0.08, 0.05], ['crate_army', 1, -0.05, 0, 0.06], ['oil_tin', 2, -0.42, 0.05, 0.3], ['oil_tin', 2, -0.28, 0, 1.2], ['oil_tin', 2, -0.13, 0.06, 2.4], ['box', 2, 0.3, 0, 0.1], ['coil', 3, -0.25], ['coil', 3, 0.22, 0.03]]);
  goods(b, m, b.at(-26.4, Y, N + 0.3), 'steel_shelf', [['jerrycan', 0, -0.25, 0, 0.1], ['jerrycan', 0, 0.2, 0, -0.15], ['valve', 1, -0.3], ['valve', 1, 0.05], ['elbow', 1, 0.38], ['box', 2, -0.3, 0, -0.08], ['box', 2, 0.05, 0, 0.05], ['toolbox', 3, 0.1, 0, 0.1], ['box', 4, -0.2, 0, 0.2]]);
  put('crate_long', -29.6, N + 0.4, 1.55); put('crate_long', -29.62, N + 0.38, 1.62, { y: 0.466 });
  // pallet with full sacks, tied across each other
  const P = b.at(-33.6, Y, N + 0.52, 0.03); pallet(P); for (let k = 0; k < 4; k++) for (let i = 0; i < (k === 3 ? 1 : 2); i++) sack(P.frame(new THREE.Matrix4().makeRotationY(b.random(-0.04, 0.04) + (i ? Math.PI : 0)).setPosition(-0.29 + i * 0.52 + b.random(-0.02, 0.02) + (k === 3 ? 0.16 : 0), 0.144 + k * 0.137, b.random(-0.02, 0.02))), k * 2 + i); solid(-33.6, Y, N + 0.52, 1.2, 0.7, 0.8);
  // hose on its hook, wall lamps with their conduit, pendant lamps under the trusses
  for (const [i, r] of [0.27, 0.25, 0.262, 0.24].entries()) { const q = []; for (let k = 0; k <= 7; k++) { const a = (k / 7) * Math.PI * 2; q.push([r + Math.cos(a) * 0.014, Math.sin(a) * 0.014]); } b.lathe('swRubber', -31.7, 1.42 - i * 0.012, N - 0.02 + 0.03 + i * 0.027, q, { rotX: Math.PI / 2 + 0.04 * (i - 1.5), seg: 30 }); } b.pipe('swSteel', [[-31.7, 1.66, N - 0.02], [-31.7, 1.66, N + 0.13], [-31.7, 1.74, N + 0.13]], 0.009, { bend: 0.02 }); b.cable('swRubber', [-31.45, 1.3, N + 0.06], [-31.3, 0.5, N + 0.02], 0.014, { sag: 0.05 });
  const lamp = (x, z, t) => { m.put('lamp_wall', m.at(x, 3.72, z, t)); }; for (const x of [-28.8, -14]) lamp(x, z1 - 0.215, Math.PI); for (const z of [-28.2, -11.2]) lamp(x0 + 0.215, z, Math.PI / 2); for (const x of h.frames.xs) for (const z of [-23.4, -11.4]) if (x !== -25) m.put('lamp_hall', m.at(x, h.frames.trussY[0] - 0.05, z, x));
}

/** Spare parts on the boards of the scanned shelves. f stands where the shelf stands, turned like it. */
export function goods(b, m, f, id, list) {
  if (b.plain) return; const at = { steel_shelf: [0.135, 0.645, 1.155, 1.655, 2.14], metal_rack: [0.437, 0.927, 1.417, 1.907] }[id]; for (const [what, level, x, z = 0, turn = 0] of list) {
    const y = at[level] + 0.002, g = f.at(x, y, z, turn); if (what === 'flanges') for (let i = 0; i < 4; i++) g.lathe(i % 2 ? 'swSteel' : 'galvanisedOld', b.random(-0.006, 0.006), i * 0.021, b.random(-0.006, 0.006), [[0.058, 0], [0.108, 0], [0.108, 0.019], [0.058, 0.019], [0.058, 0]], { seg: 28, shadow: true });
    else if (what === 'valve') valve(axes(g, [0, 0.115, 0], [1, 0, 0], [0, 0.35, 0.937]), 0.045, { mat: 'swTeal' }); else if (what === 'coil') for (let i = 0; i < 3; i++) g.lathe('swRubber', 0, 0.02 + i * 0.036, 0, Array.from({ length: 8 }, (_, k) => [0.13 + Math.cos((k / 7) * 6.2832) * 0.018 + i * 0.006, Math.sin((k / 7) * 6.2832) * 0.018]), { seg: 26, shadow: true });
    else if (what === 'elbow') { g.pipe('galvanised', [[-0.1, 0.06, 0], [0.06, 0.06, 0], [0.06, 0.06, 0.16]], 0.052, { bend: 0.08, seg: 18, shadow: true }); } else if (what === 'box') { g.box('swCarton', 0, 0, 0, 0.3, 0.2, 0.26, { shadow: true }); g.box('swLabel', 0.02, 0.07, 0.1306, 0.1, 0.06, 0.0008, { shadow: false }); }
    else m.put(what, m.at(x, y, z, turn), { parent: f.matrix });
  }
}

/** On the catwalk: hand wheel stands over the valves below, a gauge board, things left behind. The way along the rail stays free. */
export function above(b, m, L, text) {
  if (b.plain) return; const h = L.buildings.siedehalle, c = h.catwalks[0], Y = c.y, z = h.footprint[2] + 0.2; for (const [x, t] of [[-34.6, 'SOLE 1'], [-22.6, 'SOLE 2']]) {
    const f = b.at(x, Y, z + 0.36); f.lathe('swGreen', 0, 0.002, 0, [[0.13, 0], [0.13, 0.016], [0.075, 0.05], [0.058, 0.12], [0.05, 0.66], [0.07, 0.7], [0.07, 0.76], [0.03, 0.78], [0.03, 0.8]], { seg: 26, shadow: true }); for (let i = 0; i < 4; i++) f.bolt('swSteel', [Math.cos(i * 1.571 + 0.78) * 0.105, 0.018, Math.sin(i * 1.571 + 0.78) * 0.105], [0, 1, 0], { r: 0.009 }); f.cyl('swSteel', [0, 0.7, 0], [0, 1.0, 0], 0.016, { seg: 10 }); wheel(f.at(0, 0.86, 0), 0.2); f.box('swWhite', 0, 0.42, 0.058, 0.13, 0.06, 0.004); text.put(t, x, Y + 0.45, z + 0.4205, 'south', { height: 0.024, color: 0x1a1a18, style: 'paint' }); }
  // board with the levels of both pans
  const g = b.at(-30.1, Y + 1.18, z + 0.014); g.box('swGrey', 0, 0, 0.012, 1.1, 0.62, 0.022, { bevel: 0.004, shadow: true }); for (const [x, at] of [[-0.36, 0.3], [0, 0.02], [0.36, 0.55]]) { gauge(g.at(x, 0.4, 0.023), 0.095, { at, stem: 0 }); g.box('swLabel', x, 0.2, 0.0235, 0.18, 0.04, 0.001, { shadow: false }); g.pipe('swBrass', [[x, 0.29, 0.03], [x, 0.1, 0.03], [x * 0.2, 0.05, 0.03], [x * 0.2, -1.15, 0.03]], 0.0055, { bend: 0.02 }); } for (const s of [-1, 1]) for (const y of [0.05, 0.57]) g.bolt('swSteel', [s * 0.51, y, 0.023], [0, 0, 1], { r: 0.009 });
  m.put('bucket', m.at(-29.0, Y, z + 0.3, 0.6)).put('broom', m.at(-24.6, Y, z + 0.38, 2.1)).put('crate_plastic', m.at(-37.9, Y, z + 0.35, 0.1)).put('oil_tin', m.at(-28.55, Y, z + 0.24, 0.9)); for (const x of [-32.5, -21.35]) m.put('lamp_wall', m.at(x + 0.2, Y + 2.35, z + 0.014, 0));
}
