// Forms of the closed houses and of everything that hangs on a front: roofs, windows with shutters, doors, timber framing, gates.
// Picture only: collision comes from the plain boxes. All sizes come from the layout.
import * as THREE from 'three';
import { pose } from '../../../builder.js';
const mid = (a, b) => (a + b) / 2, OUT = 5; // houses at the edge of the map reach 5 m further out, so that their roofs look right from above

/** The visible body of a closed house: as in the layout, but deeper behind the front when it stands at the edge of the map. */
export function bodyOf(k, B) {
  const r = { ...k }; if (k.z0 <= B.z0 && k.z1 < 0) r.z0 -= OUT; if (k.z1 >= B.z1 && k.z0 > 0) r.z1 += OUT;
  if (k.x1 - k.x0 < 3) { if (k.x0 <= B.x0) r.x0 -= OUT; if (k.x1 >= B.x1) r.x1 += OUT; }
  r.ridge ??= k.front.includes('n') && k.z0 > 17 || k.front === 's' ? 'x' : /[ew]/.test(k.front) ? 'z' : 'x'; return r;
}

/** Pitched roof with tiles, eaves and closed gables. ridge: the axis it runs along. */
export function gable(b, { x0, x1, z0, z1, y, rise }, ridge, wallMat, { collide = false, over = 0.4 } = {}) {
  const along = ridge === 'x' ? x1 - x0 : z1 - z0, half = (ridge === 'x' ? z1 - z0 : x1 - x0) / 2, slope = Math.hypot(half, rise), a = Math.atan2(rise, half), base = pose(mid(x0, x1), y, mid(z0, z1), 0, ridge === 'x' ? 0 : Math.PI / 2), L = slope + over;
  const shape = new THREE.Shape([[-half, 0], [half, 0], [0, rise]].map(([u, v]) => new THREE.Vector2(u, v))), inner = along - 0.7;
  const prism = new THREE.ExtrudeGeometry(shape, { depth: 0.12, bevelEnabled: false }).rotateY(Math.PI / 2);
  for (const s of [-1, 1]) b.add(wallMat, prism, { matrix: base.clone().multiply(pose(s * inner / 2 - 0.06, 0, 0)), collide });
  for (const s of [-1, 1]) {
    const tiles = new THREE.BoxGeometry(along + 0.3, 0.14, L), uv = tiles.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * along / 3.5, uv.getY(i) * L / 3.5);
    const m = base.clone().multiply(pose(0, rise / 2 - Math.sin(a) * over / 2 + 0.06, s * (half + Math.cos(a) * over) / 2, s * a, 0, 0)); b.add('rooftile', tiles, { matrix: m, uv: false, collide });
    b.box('timber', 0, -Math.sin(a) * over - 0.06, s * (half + Math.cos(a) * over - 0.04), along + 0.3, 0.14, 0.08, { matrix: base, bevel: 0, collide: false }); // eaves board
  }
  b.box('rooftile', 0, rise + 0.02, 0, along + 0.34, 0.14, 0.26, { matrix: base, bevel: 0.05, collide: false });
}

// A front as a small coordinate system: u along the wall, v up, w out of the wall.
const TURN = { s: 0, e: Math.PI / 2, n: Math.PI, w: -Math.PI / 2 };
export function front(k, side) { const ew = side === 'e' || side === 'w', at = { n: k.z0, s: k.z1, e: k.x1, w: k.x0 }[side], c = ew ? mid(k.z0, k.z1) : mid(k.x0, k.x1); return { side, width: ew ? k.z1 - k.z0 : k.x1 - k.x0, m: pose(ew ? at : c, 0, ew ? c : at, 0, TURN[side]) }; }
const piece = (b, m, mat, u, v, w, du, dv, dw, more = {}) => b.box(mat, u, v, w + dw / 2, du, dv, dw, { matrix: m, bevel: 0, collide: false, ...more });

/** open: how far the shutters stand open, 1 = flat against the wall, 0 = shut. */
export function windowAt(b, m, u, v, w = 1, h = 1.35, { shutters = 'shutter', pane = 'pane', open = 1, sill = true } = {}) {
  const f = 0.09; if (pane) piece(b, m, pane, u, v, 0.005, w, h, 0.015, { shadow: false });
  for (const s of [-1, 1]) piece(b, m, 'limeWhite', u + s * (w / 2 + f / 2), v, 0, f, h, 0.07); piece(b, m, 'limeWhite', u, v + h, 0, w + 2 * f, f, 0.08); if (sill) piece(b, m, 'fieldstone', u, v - 0.09, 0, w + 0.34, 0.09, 0.16);
  if (pane) { piece(b, m, 'limeWhite', u, v, 0.02, 0.055, h, 0.03, { shadow: false }); piece(b, m, 'limeWhite', u, v + h * 0.64, 0.02, w, 0.05, 0.03, { shadow: false }); }
  if (shutters) for (const s of [-1, 1]) { const sw = w / 2, off = open ? s * (w / 2 + f + sw / 2) : s * sw / 2; piece(b, m, shutters, u + off, v - 0.02, open ? 0.02 : 0.07, sw - 0.02, h + 0.04, 0.045); piece(b, m, 'timber', u + off, v + h * 0.2, open ? 0.065 : 0.115, sw - 0.08, 0.07, 0.015, { shadow: false }); piece(b, m, 'timber', u + off, v + h * 0.75, open ? 0.065 : 0.115, sw - 0.08, 0.07, 0.015, { shadow: false }); }
}
export function doorAt(b, m, u, v, w = 1.05, h = 2.15) {
  piece(b, m, 'planks', u, v, 0, w, h, 0.05); for (const s of [-1, 1]) piece(b, m, 'fieldstone', u + s * (w / 2 + 0.1), v, 0, 0.2, h, 0.12); piece(b, m, 'fieldstone', u, v + h, 0, w + 0.4, 0.22, 0.14); piece(b, m, 'fieldstone', u, v - 0.02, 0, w + 0.5, 0.12, 0.34);
  for (const dv of [0.2, 0.95, 1.6]) piece(b, m, 'timber', u, v + dv, 0.05, w - 0.16, 0.1, 0.03);
}
function gateAt(b, m, u, v) {
  const w = 3.4, h = 3.5; piece(b, m, 'planks', u, v, 0, w, h, 0.1); for (let i = 0; i < 9; i++) piece(b, m, 'timber', u - w / 2 + (i + 0.5) * w / 9, v, 0.1, w / 9 - 0.03, h - 0.1, 0.03); for (const dv of [0.5, 1.7, 2.9]) piece(b, m, 'rust', u, v + dv, 0.13, w, 0.12, 0.02); piece(b, m, 'rust', u, v + 1.25, 0.15, 1.6, 0.16, 0.08);
  for (const s of [-1, 1]) piece(b, m, 'fieldstone', u + s * (w / 2 + 0.25), v, 0, 0.5, h, 0.3, { bevel: 0.04 }); piece(b, m, 'fieldstone', u, v + h, 0, w + 1.2, 0.5, 0.36, { bevel: 0.04 });
}

/** Windows, doors and framing of one front. free(x, z) tells whether a place in front of the wall is open. */
export function dressFront(b, k, side, free, ground, { from = 0, seed = 0 } = {}) {
  const f = front(k, side), at = (u, w = 0.5) => new THREE.Vector3(u, 0, w).applyMatrix4(f.m), W = f.width, n = Math.max(1, Math.floor((W - 0.6) / 2.55)), step = W / n, floors = [];
  if (k.gate) { const p = at(0); gateAt(b, f.m, 0, ground(p.x, p.z)); return; }
  const door = !from && W > 3.4 ? Math.floor(n / 2) : -1; for (let i = from; i < (k.floors ?? 1); i++) floors.push(i);
  for (const i of floors) { const v = (k.level ?? 0) + (i ? 0.95 + i * 2.95 : 1.05); for (let j = 0; j < n; j++) {
    const u = (j + 0.5) * step - W / 2, a = at(u - 0.7), c = at(u + 0.7), q = at(u); if (i === 0 && (!free(a.x, a.z) || !free(c.x, c.z) || (j !== door && ground(q.x, q.z) < -1)) || v + 1.4 > k.h) continue;
    if (i === 0 && j === door) doorAt(b, f.m, u, ground(q.x, q.z)); else windowAt(b, f.m, u, i ? v : v + Math.min(0, ground(q.x, q.z)), 1, 1.3, { open: (j * 7 + i * 3 + seed) % 5 ? 1 : 0, shutters: k.shutters ?? 'shutter' });
  } }
  if (k.fach) frame(b, f, k, n, step); if (!from) piece(b, f.m, 'fieldstone', 0, -0.7, 0, W + 0.02, 1.25, 0.07); // foot of the wall
}
function frame(b, f, k, n, step) {
  const W = f.width, floors = k.floors ?? 1, beam = (u, v, du, dv) => piece(b, f.m, 'timber', u, v, 0, du, dv, 0.055, { shadow: false });
  for (let i = 1; i < floors; i++) { const v0 = 0.25 + i * 2.95, h = Math.min(2.95, k.h - v0); if (h < 1.6) continue; beam(0, v0, W, 0.2); if (i === floors - 1) beam(0, v0 + h - 0.2, W, 0.18);
    for (let j = 0; j <= n; j++) beam(Math.min(W / 2 - 0.09, Math.max(-W / 2 + 0.09, j * step - W / 2)), v0, 0.18, h);
    for (const s of [-1, 1]) { const L = Math.hypot(0.62, h - 0.4), m = f.m.clone().multiply(pose(s * (W / 2 - 0.44), v0 + h / 2, 0.027, 0, 0, s * Math.atan2(0.62, h - 0.4))); if (step > 2.3) b.add('timber', new THREE.BoxGeometry(0.14, L, 0.05), { matrix: m, collide: false, shadow: false }); } }
}

/**
 * A wall of the layout with openings. The jambs stand 1.5 cm into the opening, so no two faces lie in one plane. inside: +1 or -1 is the side of the room
 * along the axis across the wall; it gets a lining of its own colour, the outside a foot of stone.
 */
export function buildWall(b, w, { trim = 'sandstone', inside = 0, lining = null, foot = null } = {}) {
  const X = w.axis === 'x', { from, to, t, h, y } = w, e = 0.13, j = 0.015, put = (mat, a, c, lo, hi, th, off = 0, o = {}) => { if (c - a > 0.015 && hi - lo > 0.015) b.box(mat, X ? mid(a, c) : w.at + off, y + lo, X ? w.at + off : mid(a, c), X ? c - a : th, hi - lo, X ? th : c - a, { bevel: 0, ...o }); };
  const seg = (a, c, lo, hi) => { put(w.mat, a, c, lo, hi, t); if (lining && inside) put(lining, a, c, lo, hi, 0.03, inside * (t / 2 + 0.01), { collide: false, shadow: false }); if (foot && lo < 0.01) put(foot, a, c, 0, Math.min(0.5, hi), 0.06, -inside * (t / 2 + 0.02), { collide: false }); };
  let cur = from; for (const [a, c, lo, hi, kind] of w.openings) {
    seg(cur, a, 0, h); cur = c; if (kind === 'gap') continue; seg(a, c, 0, lo); seg(a, c, hi, h); const o = { bevel: 0.02 };
    for (const [p, q] of [[a - e, a + j], [c - j, c + e]]) put(trim, p, q, lo, hi, t + 0.1, 0, o); put(trim, a - e, c + e, hi - j, hi + 0.17, t + 0.14, 0, o); if (lo > 0.1) put(trim, a - e, c + e, lo - 0.1, lo + j, t + 0.2, 0, o);
  }
  seg(cur, to, 0, h);
}
