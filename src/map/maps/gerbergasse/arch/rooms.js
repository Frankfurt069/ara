// Houses with rooms: both faces of every wall, reveals as deep as the wall is thick, windows and doors that stand open, panelling, skirting, the arch over the lane.
import * as THREE from 'three';
import { pose } from '../../../builder.js';
import { frame, Mesher, mid, rnd, reseed, smooth, clamp, vary, PROFILE } from './shapes.js';
import { closedWindow, surround, shutters, casement, PAINT } from './openings.js';
import { sideFrame, corner } from './house.js';
import { ROOMS } from './styles.js';
const sideOf = (w, [x0, x1, z0, z1]) => (w.axis === 'x' ? (w.at < mid(z0, z1) ? 'n' : 's') : w.at < mid(x0, x1) ? 'w' : 'e');

/** Openings of a wall along u of a frame: dir +1 when u runs like the axis, -1 against it. */
const turned = (w, c, dir) => w.openings.map(([a, e, lo, hi, kind]) => ({ a: dir > 0 ? a - c : c - e, c: dir > 0 ? e - c : c - a, lo: w.y + lo, hi: w.y + hi, kind })).sort((p, q) => p.a - q.a);

/** A leaf of a door or a barn: boards with ledges, seen from both sides. Hinge at u = 0, it reaches to side * du and lies in w = 0 .. 0.06. */
function leaf(F, du, dv, side, color, { boards = true } = {}) {
  const o = { tint: PAINT[color], c: 0.007, open: false }, n = F.plain ? 1 : Math.max(3, Math.round(du / 0.16)); for (let i = 0; i < n; i++) F.put('paint', side * (i + 0.5) * du / n, 0.02, 0.018, du / n - 0.005, dv - 0.03, 0.032, { ...o, k: 0.16 });
  if (F.plain) return; const L = Math.hypot(du - 0.16, dv * 0.6); for (const w of boards ? [0.05, -0.004] : [0.05]) { for (const v of [0.14, 0.78]) F.put('paint', side * du / 2, dv * v, w, du - 0.06, 0.13, 0.022, o); F.put('paint', side * du / 2, dv * 0.525 - L / 2, w < 0 ? 0.004 : w, 0.11, L, 0.015, { ...o, rz: side * -Math.atan2(du - 0.16, dv * 0.6) }); }
  for (const v of [0.17, 0.81]) F.put('iron', side * du * 0.34, dv * v, 0.072, du * 0.64, 0.045, 0.007, { c: 0.002 }); F.put('iron', side * (du - 0.09), dv * 0.45, 0.05, 0.05, 0.18, 0.012, { c: 0.003 }); F.put('iron', side * (du - 0.14), dv * 0.5, 0.075, 0.13, 0.02, 0.018, { c: 0.005 });
}

/** Skirting or panelling along the foot of an inner face, between the doors. */
function foot(I, u0, u1, v, holes, { panel = 0, color = 'brown', tiled = null }) {
  const P = PAINT[color], runs = []; let cur = u0; for (const h of [...holes.filter((x) => x.lo < v + 0.1), { a: u1, c: u1 }]) { runs.push([cur, Math.min(u1, h.a - (h.a < u1 ? 0.14 : 0))]); cur = h.c + 0.14; }
  const p = new THREE.Vector3(), wet = (u) => { p.set(u, 0, 0.3).applyMatrix4(I.m); return p.x > tiled[0] && p.x < tiled[1] && p.z > tiled[2] && p.z < tiled[3]; }; // the kitchen has glazed tiles instead of panelling
  if (tiled) for (const [a, c] of [...runs]) for (let u = a, from = a; u < c; u += 0.02) if (wet(u) !== wet(Math.min(c, u + 0.02)) || u + 0.02 >= c) { const e = Math.min(c, u + 0.02); runs.push([from, e, wet(u - 0.01)]); from = e; }
  for (const [a, c, tiles] of tiled ? runs.filter((r) => r.length > 2) : runs) {
    if (c - a < 0.12) continue; if (tiles) { I.add('walltile', new THREE.BoxGeometry(c - a, 1.02 - v, 0.014).translate(mid(a, c), v + (1.02 - v) / 2, 0.005), { uv: true }); I.moulding('walltile', a, c, 1.0, [[0, 0], [0.018, 0], [0.024, 0.012], [0.024, 0.03], [0.014, 0.042], [0, 0.045]], { tint: [0.13, 0.3, 0.2] }); I.put('walltile', mid(a, c), 0.9, 0, c - a, 0.03, 0.018, { c: 0, tint: [0.14, 0.32, 0.22], k: 0.02 }); continue; } I.put('paint', mid(a, c), v, 0, c - a, 0.13, 0.022, { tint: P, c: 0.007 }); if (!panel) continue;
    const n = I.plain ? 1 : Math.max(1, Math.round((c - a) / 0.62)), w = (c - a) / n; I.put('paint', mid(a, c), v + 0.12, 0, c - a, panel - 0.16, 0.012, { tint: P, c: 0 }); I.moulding('paint', a, c, v + panel - 0.06, [[0, 0], [0.028, 0.004], [0.032, 0.03], [0.045, 0.036], [0.045, 0.058], [0, 0.064]], { tint: P });
    if (!I.plain) for (let i = 0; i <= n; i++) I.put('paint', clamp(a + i * w, a + 0.045, c - 0.045), v + 0.12, 0.01, 0.09, panel - 0.17, 0.016, { tint: P, c: 0.006 }); if (!I.plain) I.put('paint', mid(a, c), v + panel - 0.15, 0.01, c - a, 0.09, 0.01, { tint: P, c: 0.004 });
  }
}

export function openHouse(ctx, name, h) {
  const { b, L, free, plain } = ctx, st = ROOMS[name], [x0, x1, z0, z1] = h.footprint, t = 0.2, r = { x0: x0 - t, x1: x1 + t, z0: z0 - t, z1: z1 + t }, cx = mid(x0, x1), cz = mid(z0, z1); reseed(name.length * 31);
  const low = (F, u) => { const p = new THREE.Vector3(u, 0, 0.4).applyMatrix4(F.m); return L.groundY(p.x, p.z); };
  for (const w of h.walls) {
    const side = sideOf(w, h.footprint), F = sideFrame(b, r, side, plain), W = F.width, dir = side === 's' || side === 'w' ? 1 : -1, holes = turned(w, w.axis === 'x' ? cx : cz, dir), T = w.t, planks = w.mat === 'planks', v0 = w.y, v1 = w.y + w.h, kind = planks ? 'timber' : st.kind, g = Math.min(low(F, 0), low(F, -W / 2 + 0.3), low(F, W / 2 - 0.3));
    const show = holes.map((x) => ({ ...x, deep: w.facade ? 0.17 : T })), top = !h.walls.some((o) => o !== w && o.axis === w.axis && o.at === w.at && o.y > w.y);
    F.skin(w.mat, { u0: -W / 2, u1: W / 2, v0, v1, holes: show, cutsV: [v0 + 0.55, v0 + 1.2, v1 - 0.6, v1 - 0.2], dirt: (u, v) => clamp((1 - smooth(-0.1, 1.2, v - Math.min(g, 0))) * 0.95 + (top ? 0.3 * (1 - smooth(0, 0.6, v1 - v)) : 0)), shade: (u, v) => 1 - (top ? 0.3 * (1 - smooth(0, 0.6, v1 - v)) : 0) - 0.12 * (1 - smooth(0, 0.4, v)) });
    if (w.facade) { for (const x of holes) closedWindow(F, mid(x.a, x.c), x.lo, x.c - x.a, x.hi - x.lo, { ...st, kind, open: rnd() > 0.2 }); }
    else {
      const I = F.sub(pose(0, 0, -T, 0, Math.PI, 0)), inner = holes.map((x) => ({ ...x, a: -x.c, c: -x.a })).reverse(), iu = W / 2 - T, lining = planks ? 'planks' : h.lining ?? w.mat;
      I.skin(lining, { u0: -iu, u1: iu, v0, v1, holes: inner, cutsV: [v0 + 0.5, v1 - 0.5], tint: planks ? [0.85, 0.82, 0.78] : [0.96, 0.95, 0.93], dirt: (u, v) => 0.6 * (1 - smooth(0, 0.7, v - v0)), shade: (u, v) => 1 - 0.18 * (1 - smooth(0, 0.6, v1 - v)) - 0.1 * (1 - smooth(0, 0.3, v - v0)) });
      if (st.wainscot || st.skirting) foot(I, -iu, iu, v0 + 0.03, inner, { panel: st.wainscot ? 0.94 : 0, color: name === 'boettcherei' ? 'grey' : 'brown', tiled: h.tiled });
      if (planks && !plain) for (let u = -iu + 0.05; u <= iu; u += (2 * iu - 0.1) / Math.round((2 * iu) / 1.45)) if (!inner.some((x) => u > x.a - 0.12 && u < x.c + 0.12)) I.put('timber', u, v0, 0, 0.13, w.h, 0.09, { c: 0.012 });
      for (const x of holes) opening(F, I, x, holes, { W, T, st, kind, planks, g: low(F, mid(x.a, x.c)), iu, name });
    }
    // Trims of the front
    const ends = [1, 1]; if (planks) { F.put('timber', 0, v0 - 0.12, -0.05, W + ('ew'.includes(side) ? 0.066 : 0.08), 0.24, 0.1, { c: 0.02 }); F.put('timber', 0, v1 - 0.22, -0.05, W + 0.06, 0.22, 0.09, { c: 0.02 }); for (const s of [-1, 1]) F.put('timber', s * (W / 2 - ('ew'.includes(side) ? 0.09 : 0.08)), v0, -0.05, 0.2, w.h, 0.08, { c: 0.016 }); }
    else {
      if (!w.upper) { let cur = -W / 2; const doors = holes.filter((x) => x.lo < 0.1).map((x) => [x.a - 0.3, x.c + 0.3]); for (const [a, c] of [...doors, [W / 2, W / 2]]) { if (a - cur > 0.12) { const m = [cur <= -W / 2 + 0.01 ? 1 : 0, a >= W / 2 - 0.01 ? 1 : 0]; F.moulding('fieldstone', cur, a, -0.9, [[0.07, 0], [0.07, 1.32]], { mitre: m, paint: (x, y) => { const s = 0.72 + 0.28 * smooth(0, 0.4, y - g); return [s, s, s, 0.85 - 0.6 * smooth(0, 0.6, y - g)]; } }); F.moulding('sandstone', cur, a, 0.42, PROFILE.plinth, { mitre: m }); } cur = Math.max(cur, c); }
        for (const [a, c] of doors) F.put('fieldstone', mid(a, c), -0.9, -T, c - a, 0.915, T + 0.05, { c: 0 }); }
      if (st.band && !w.upper) F.moulding('sandstone', -W / 2, W / 2, v1 - 0.02, PROFILE.band, { mitre: ends }); if (name === 'gerberei' && !w.upper) for (let i = 0, n = plain ? 0 : Math.round(W / 0.115); i < n; i++) F.put('brick', -W / 2 + (i + 0.5) * W / n, v1 - 0.34, -0.02, W / n - 0.012, 0.13, i % 2 ? 0.075 : 0.05, { c: 0.006, k: 0.3 });
      if (top) F.moulding('sandstone', -W / 2, W / 2, v1 - 0.36, PROFILE.cornice, { mitre: ends }); if (st.quoins) for (const s of [-1, 1]) corner(F, s * W / 2, s, w.upper ? v0 + 0.02 : 0.54, top ? v1 - 0.36 : v1, true, plain);
    }
  }
  for (const w of h.partitions ?? []) for (const s of [-1, 1]) {
    const X = w.axis === 'x', c = mid(w.from, w.to), m = X ? pose(c, 0, w.at + s * w.t / 2, 0, s > 0 ? 0 : Math.PI, 0) : pose(w.at + s * w.t / 2, 0, c, 0, s > 0 ? Math.PI / 2 : -Math.PI / 2, 0), I = frame(b, m, plain), W = w.to - w.from, holes = turned(w, c, X ? s : -s), top = Math.max(w.h, 3.62);
    I.skin(w.mat, { u0: -W / 2, u1: W / 2, v0: 0, v1: top - 0.3, holes: holes.map((x) => ({ ...x, deep: s > 0 ? w.t : 0 })), cutsV: [0.5, 2.6], tint: [0.95, 0.94, 0.92], dirt: (u, v) => 0.6 * (1 - smooth(0, 0.7, v)), shade: (u, v) => 1 - 0.16 * (1 - smooth(0, 0.6, w.h - v)) });
    for (const x of holes) { const u = mid(x.a, x.c), wide = x.c - x.a, o = { c: 0.012, tint: PAINT.brown, k: 0.08 }; for (const k of [-1, 1]) I.put('paint', u + k * (wide / 2 + 0.055), 0.02, -0.02, 0.134, x.hi - 0.012, 0.055, o); I.put('paint', u, x.hi - 0.012, -0.02, wide + 0.3, 0.14, 0.062, o); if (x.kind === 'arch' && s > 0) for (const k of [-1, 1]) I.beam('timber', [u + k * wide / 2, x.hi - 0.62], [u + k * (wide / 2 - 0.62), x.hi], -w.t / 2 - 0.06, 0.13, 0.12, { open: false }); if (s > 0) I.put('sandstone', u, -0.02, -w.t - 0.01, wide, 0.062, w.t + 0.02, { c: 0.01, tint: [0.8, 0.78, 0.76] }); }
    if (st.wainscot || st.skirting) foot(I, -W / 2, W / 2, 0.03, holes, { panel: st.wainscot ? 0.94 : 0, color: name === 'boettcherei' ? 'grey' : 'brown', tiled: h.tiled });
  }
}

/** One opening of an outer wall that people see and walk through. */
function opening(F, I, x, holes, { W, T, st, kind, planks, g, iu, name }) {
  const u = mid(x.a, x.c), w = x.c - x.a, h = x.hi - x.lo, color = PAINT[st.frame], o = { tint: color, c: 0.008, k: 0.06, open: false }, others = holes.filter((q) => q !== x);
  if (x.kind === 'window') {
    surround(F, u, x.lo, w, h, kind); const z = -T * 0.5, f = 0.055; I.put('paint', -u, x.lo - 0.04, 0, w + 0.16, 0.045, 0.1, { ...o, tint: PAINT[planks ? 'brown' : st.frame], c: 0.012 });
    for (const s of [-1, 1]) F.put('paint', u + s * (w / 2 - f / 2), x.lo, z, f, h, 0.07, o); F.put('paint', u, x.hi - f, z, w - 2 * f, f, 0.07, o); F.put('paint', u, x.lo, z, w - 2 * f, 0.035, 0.08, o);
    // The casements stand open against the wall of the room, unless something else is there.
    if (!planks && !F.plain) for (const s of [-1, 1]) { const du = w / 2 - f, a = -u + s * (w / 2 + 0.02), far = a + s * du; if (Math.abs(far) > iu - 0.05 || others.some((q) => Math.max(a, far) > -q.c - 0.16 && Math.min(a, far) < -q.a + 0.16)) continue; casement(I.sub(pose(a, x.lo + 0.04, 0.03, 0, s > 0 ? -rnd(0.04, 0.2) : Math.PI + rnd(0.04, 0.2), 0)), du, h - f - 0.05, color, { rows: 3 }); }
    const sc = planks ? 'brown' : st.shutter; if (sc) { const room = others.every((q) => q.a > x.c + w + 0.1 || q.c < x.a - w - 0.1 || q.kind === 'window'); shutters(F, u, x.lo, w, h, PAINT[sc], !planks && st.slats, (s) => Math.PI - (room ? rnd(0.03, 0.2) : 0.04), kind); }
    return;
  }
  if (x.kind === 'hoist') { // the loading door of the drying loft, with its beam and the rope left hanging
    surround(F, u, x.lo, w, h, 'timber', { sill: false }); F.put('timber', u, x.lo - 0.1, -T, w + 0.5, 0.12, T + 0.3, { c: 0.02 }); for (const s of [-1, 1]) leaf(F.sub(pose(u + s * (w / 2 + 0.02), x.lo + 0.02, 0.05, 0, s * -0.08, 0)), w / 2, h - 0.05, s, 'brown');
    F.put('timber', u, x.hi + 0.26, -0.6, 0.2, 0.24, 1.75, { c: 0.02, open: false }); F.beam('timber', [u, x.hi + 0.1], [u, x.hi + 0.3], 0, 0.14, 0.4, { open: false }); const at = (v, z) => new THREE.Vector3(u, v, z).applyMatrix4(F.m).toArray(), q = { collide: false, seg: 10 }; F.b.cyl('iron', at(x.hi + 0.2, 0.95), at(x.hi + 0.27, 0.95), 0.02, q);
    const wheel = new THREE.TorusGeometry(0.1, 0.03, 8, 18); F.add('iron', wheel, { at: pose(u, x.hi + 0.08, 0.95, 0, Math.PI / 2, 0), uv: true }); for (const s of [-1, 1]) F.b.cyl('timber', at(x.hi + 0.08, 0.95 + s * 0.1), at(s > 0 ? 2.75 : 3.3, 0.95 + s * 0.1), 0.012, { ...q, seg: 6, tint: [2.2, 1.9, 1.5] }); F.add('iron', new THREE.TorusGeometry(0.07, 0.016, 8, 14, Math.PI * 1.5), { at: pose(u, 2.66, 1.05, 0, Math.PI / 2, 0.4), uv: true }); return;
  }
  surround(F, u, x.lo, w, h, kind, { sill: false }); const z = -T * 0.55, f = 0.06; for (const s of [-1, 1]) F.put('paint', u + s * (w / 2 - f / 2 + 0.03), x.lo, z, f, h, 0.09, { ...o, tint: PAINT[st.door ?? 'brown'] }); F.put('paint', u, x.hi - f + 0.03, z, w, f, 0.082, { ...o, tint: PAINT[st.door ?? 'brown'] });
  if (!planks) F.put('sandstone', u, 0.042 - 0.16, -T - 0.02, w + 0.02, 0.16, T + 0.12, { c: 0.016, tint: [0.84, 0.83, 0.83] }); if (g < -0.4 && !planks) F.put('sandstone', u, -0.2, 0.05, w + 0.3, 0.2, 0.12, { c: 0.02 });
  // Both leaves stand open against the wall inside.
  for (const s of [-1, 1]) { const du = w / 2 - 0.02, a = -u + s * (w / 2 + 0.03), far = a + s * du; if (Math.abs(far) > iu - 0.03 || others.some((q) => Math.max(a, far) > -q.c - 0.15 && Math.min(a, far) < -q.a + 0.15)) continue; leaf(I.sub(pose(a, x.lo + 0.04, 0.045, 0, -s * rnd(0.02, 0.07), 0)), du, h - 0.08, s, planks ? 'brown' : st.door); }
  void name;
}

/** The house over the lane: two fronts with windows, a plastered barrel vault between its feet, dressed stones around both mouths. */
export function archHouse(ctx, h) {
  const { b, plain } = ctx, [x0, x1, z0, z1] = h.footprint, { y, rise } = h.arch, w = (x1 - x0) / 2, cx = mid(x0, x1), spring = y - rise, n = plain ? 10 : 24, curve = Array.from({ length: n + 1 }, (_, i) => { const a = Math.PI * (1 - i / n); return [Math.cos(a) * w, spring + Math.sin(a) * (rise - 0.06)]; }); reseed(77);
  for (const side of ['n', 's']) { const F = sideFrame(b, { x0, x1, z0, z1 }, side, plain), q = new Mesher(), z = [[0, 0], [0, 0], [0, 0], [0, 0]]; for (let i = 0; i < n; i++) { const [a, c] = [curve[i], curve[i + 1]]; q.quad([a[0], a[1], 0], [c[0], c[1], 0], [c[0], y + 0.5, 0], [a[0], y + 0.5, 0], [0, 0, 1], z); } F.add(h.tone, q.build(), { uv: true, tint: [0.95, 0.94, 0.92, 0.3] });
    const holes = [-0.95, 0.95].map((u) => ({ a: u - 0.49, c: u + 0.49, lo: 4.75, hi: 6.1, deep: 0.17 })); F.skin(h.tone, { u0: -w, u1: w, v0: y + 0.5, v1: h.height, holes, cutsV: [h.height - 0.6], shade: (u, v) => 1 - 0.3 * (1 - smooth(0, 0.6, h.height - v)), dirt: (u, v) => 0.35 * (1 - smooth(0, 0.7, h.height - v)) + 0.15 }); for (const x of holes) closedWindow(F, mid(x.a, x.c), x.lo, 0.98, 1.35, { kind: 'stone', shutter: 'teal', slats: true, frame: 'white', open: rnd() > 0.3 });
    const m = plain ? 9 : 17; for (let i = 0; i < m; i++) { const a = Math.PI * (1 - (i + 0.5) / m), R = rise - 0.06, px = Math.cos(a) * w, py = spring + Math.sin(a) * R, nx = Math.cos(a) / w, ny = Math.sin(a) / R, l = Math.hypot(nx, ny), turn = Math.atan2(-nx / l, ny / l), len = Math.hypot(Math.sin(a) * w, Math.cos(a) * R) * Math.PI / m, key = i === (m - 1) / 2, H = key ? 0.42 : 0.3; F.put('sandstone', px + nx / l * H / 2, py + ny / l * H / 2 - H / 2, -0.24, len - 0.004, H, 0.28 + (key ? 0.04 : 0), { rz: turn, c: 0.014, k: 0.12, open: false }); }
    for (const s of [-1, 1]) F.put('sandstone', s * (w - 0.1), spring - 0.1, -0.3, 0.26, 0.12, 0.36, { c: 0.02 }); F.moulding('sandstone', -w, w, y + 0.62, PROFILE.band); F.moulding('sandstone', -w, w, h.height - 0.36, PROFILE.cornice); }
  const q = new Mesher(), d = (z1 - z0) / 2, z = [[0, 0], [0, 0], [0, 0], [0, 0]], N = ([px, py]) => { const a = -px / (w * w), c = -(py - spring) / ((rise - 0.06) ** 2), l = Math.hypot(a, c) || 1; return [a / l, c / l, 0]; }; for (let i = 0; i < n; i++) for (const [from, to, up] of [[-d, 0.24 - d, 0.014], [0.24 - d, d - 0.24, 0], [d - 0.24, d, 0.014]]) { const [a, c] = [curve[i], curve[i + 1]], A = N(a), C = N(c), P = ([px, py], m, at) => [px - m[0] * up, py - m[1] * up, at]; q.quad(P(a, A, from), P(c, C, from), P(c, C, to), P(a, A, to), [A, C, C, A], z); } /* above the dressed stones the plaster lies a little deeper */
  b.add('limeSand', q.build(), { collide: false, matrix: pose(cx, 0, mid(z0, z1)), tint: [0.8, 0.78, 0.74, 0.3] }); const V = frame(b, pose(cx, 0, z0, 0, 0, 0), plain); if (!plain) for (const k of [0.33, 0.67]) for (let i = 0; i < 17; i++) { const a = Math.PI * (1 - (i + 0.5) / 17), R = rise - 0.06, nx = Math.cos(a) / w, ny = Math.sin(a) / R, l = Math.hypot(nx, ny); V.put('brick', Math.cos(a) * w - nx / l * 0.02, spring + Math.sin(a) * R - ny / l * 0.02 - 0.06, (z1 - z0) * k - 0.11, Math.hypot(Math.sin(a) * w, Math.cos(a) * R) * Math.PI / 17 - 0.006, 0.12, 0.22, { rz: Math.atan2(-nx / l, ny / l), c: 0.01, open: false }); }
}
export { leaf, vary };
