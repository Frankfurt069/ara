// Street, square, yards and the dry ditch at final quality: dirt and moss gather where walls stand, a channel of long stones drains the street, dressed stones edge every step.
// What is solid comes from base/ground.js.
import * as THREE from 'three';
import { pose } from '../../../builder.js';
import { materials } from '../blockout/materials.js';
import { build as base } from '../base/ground.js';
import { heightOf } from '../../shared/data.js';
import { bones } from '../arch/skeleton.js';
import { frame, Mesher, mid, rnd, reseed, smooth, clamp } from '../arch/shapes.js';

/** Distance of a place to the nearest wall or heavy object, for contact shade and dirt. */
function contact(L, plain) {
  const boxes = [...L.blocks.map((k) => [k.x0, k.x1, k.z0, k.z1]), ...Object.values(L.buildings).filter((h) => h.walls).map((h) => [h.footprint[0] - 0.2, h.footprint[1] + 0.2, h.footprint[2] - 0.2, h.footprint[3] + 0.2])];
  for (const w of L.perimeter) { let cur = w.from; for (const [a, c] of [...w.openings, [w.to, w.to]]) { if (a - cur > 0.05) boxes.push(w.axis === 'x' ? [cur, a, w.at - w.t / 2, w.at + w.t / 2] : [w.at - w.t / 2, w.at + w.t / 2, cur, a]); cur = c; } }
  const things = plain ? [] : L.props.filter((p) => !p.y && L.kinds[p.kind]).map((p) => { const [w, , d] = L.kinds[p.kind], s = p.size ?? 1; return [p.x, p.z, w * s / 2, d * s / 2, Math.cos(p.rot), Math.sin(p.rot), Math.hypot(w, d) * s / 2 + 1]; });
  const out = (dx, dz) => (dx <= 0 && dz <= 0 ? Math.max(dx, dz) : Math.hypot(Math.max(dx, 0), Math.max(dz, 0)));
  return (x, z) => { let wall = 9, thing = 9; for (const [a, c, e, f] of boxes) { const d = out(Math.max(a - x, x - c), Math.max(e - z, z - f)); if (d < wall) wall = d; } for (const [px, pz, w, d, co, si, r] of things) { const dx = x - px, dz = z - pz; if (dx * dx + dz * dz > r * r) continue; const u = dx * co - dz * si, v = dx * si + dz * co, k = out(Math.abs(u) - w, Math.abs(v) - d); if (k < thing) thing = k; } return [wall, thing]; };
}

export async function build(ctx, L) {
  materials(ctx); const colliders = await bones(ctx, L, base), b = ctx.map.builder(), plain = !!ctx.mobile, near = contact(L, plain), deep = L.bottom - 0.6, F = frame(b, pose(0, 0, 0), plain), Z4 = [[0, 0], [0, 0], [0, 0], [0, 0]]; reseed(2100);
  const cache = new Map(), paint = (x, y, z, nx, ny) => { if (ny < 0.5) return [0.8, 0.8, 0.8, 0.8]; const key = `${x.toFixed(2)},${z.toFixed(2)}`; let r = cache.get(key); if (!r) { const [w, t] = near(x, z), s = (0.58 + 0.42 * smooth(-0.1, 0.75, w)) * (0.66 + 0.34 * smooth(-0.15, 0.4, t)); r = [s, s, s, clamp(0.95 * (1 - smooth(0, 1.25, w)) + 0.4 * (1 - smooth(0, 0.7, t)) + 0.06)]; cache.set(key, r); } return r; };
  for (const a of L.ground.areas) {
    if (a.steps) { steps(F, a, deep, plain); continue; }
    const cell = plain ? 1.25 : 0.5, nx = Math.max(1, Math.round((a.x1 - a.x0) / cell)), nz = Math.max(1, Math.round((a.z1 - a.z0) / cell)), q = new Mesher(), X = (i) => a.x0 + (a.x1 - a.x0) * i / nx, Z = (j) => a.z0 + (a.z1 - a.z0) * j / nz, P = (i, j) => [X(i), heightOf(a, X(i), Z(j)), Z(j)], k = a.y2 == null ? 0 : (a.y2 - a.y) / (a.axis === 'x' ? a.x1 - a.x0 : a.z1 - a.z0), l = Math.hypot(k, 1), N = a.axis === 'x' ? [-k / l, 1 / l, 0] : [0, 1 / l, -k / l];
    const hidden = (x, z) => L.blocks.some((r) => x > r.x0 + 0.6 && x < r.x1 - 0.6 && z > r.z0 + 0.6 && z < r.z1 - 0.6) || Object.values(L.buildings).some((h) => h.floorY != null && x > h.footprint[0] + 0.7 && x < h.footprint[1] - 0.7 && z > h.footprint[2] + 0.7 && z < h.footprint[3] - 0.7);
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) if (!hidden(mid(X(i), X(i + 1)), mid(Z(j), Z(j + 1)))) q.quad(P(i, j + 1), P(i + 1, j + 1), P(i + 1, j), P(i, j), N, Z4);
    if (q.pos.length) F.add(a.mat, q.build(), { uv: true, paint, shadow: false });
  }
  // Sides of the ramps that lie higher than their neighbours: the barrel ramps of cooper and tannery.
  for (const a of L.ground.areas) if (a.y2 != null && a.axis === 'z' && !a.steps && a.kind === 'land' && a.x1 - a.x0 < 3 && a.z0 > 11) for (const s of [-1, 1]) { const x = s < 0 ? a.x0 : a.x1, n = plain ? 1 : 5; for (let i = 0; i < n; i++) { const z0 = a.z0 + (a.z1 - a.z0) * i / n, z1 = a.z0 + (a.z1 - a.z0) * (i + 1) / n, top = heightOf(a, x, z0) + 0.012; if (top - a.y2 < 0.05) continue; F.put('sandstone', x - s * 0.02, a.y2 - 0.1, z0 + 0.004, 0.26, top - a.y2 + 0.1, z1 - z0 - 0.008, { c: 0.02, open: false, k: 0.18, tint: [0.88, 0.86, 0.83, 0.4] }); } }
  // Floors of the rooms
  for (const h of Object.values(L.buildings)) if (h.floorY != null) {
    const [x0, x1, z0, z1] = h.footprint, W = h.tiled, y = h.floorY, step = plain ? 3 : 0.55, stone = h.floorMat === 'concreteDark', q = new Mesher(), t = new Mesher(), cut = (a, c, more) => { const at = [a, ...more.filter((v) => v > a + 0.05 && v < c - 0.05), c], out = [a]; for (let i = 1; i < at.length; i++) { const n = Math.max(1, Math.round((at[i] - at[i - 1]) / step)); for (let k = 1; k <= n; k++) out.push(at[i - 1] + (at[i] - at[i - 1]) * k / n); } return out; };
    const X = cut(x0, x1, W ? [W[0], W[1]] : []), Z = cut(z0, z1, W ? [W[2], W[3]] : []); for (let i = 0; i + 1 < X.length; i++) for (let j = 0; j + 1 < Z.length; j++) { const a = X[i], c = X[i + 1], e = Z[j], f = Z[j + 1], m = mid(a, c), n = mid(e, f); (W && m > W[0] && m < W[1] && n > W[2] && n < W[3] ? t : q).quad([a, y, f], [c, y, f], [c, y, e], [a, y, e], [0, 1, 0], Z4); }
    // Feet: from every door a worn track runs into the room; along the walls the old dark wax and the dust stay.
    const doors = [...h.walls.filter((w) => !w.upper), ...(h.partitions ?? [])].flatMap((w) => (w.openings ?? []).filter((o) => o[2] < 0.1).map(([a, c]) => (w.axis === 'x' ? [mid(a, c), w.at] : [w.at, mid(a, c)]))), inner = h.partitions ?? [], wave = (a, c) => 0.5 + 0.25 * Math.sin(a * 1.7 + Math.sin(c * 1.3) * 1.4) + 0.25 * Math.sin(c * 2.1 + Math.sin(a * 0.9) * 1.7), P = new Map();
    const paint = (x, yy, z) => { const id = `${x.toFixed(2)}|${z.toFixed(2)}`; if (P.has(id)) return P.get(id); let d = Math.min(x - x0, x1 - x, z - z0, z1 - z); for (const w of inner) { const [u, v] = w.axis === 'x' ? [x, z] : [z, x]; if (u > w.from && u < w.to) d = Math.min(d, Math.abs(v - w.at) + 0.2); } let track = 0; for (let i = 0; i < doors.length; i++) { track = Math.max(track, 1 - smooth(0.3, 2, Math.hypot(x - doors[i][0], z - doors[i][1]))); for (let j = 0; j < i; j++) { const [a, c] = doors[i], [e, f] = doors[j], L2 = Math.max(0.01, (e - a) ** 2 + (f - c) ** 2), k = clamp(((x - a) * (e - a) + (z - c) * (f - c)) / L2), r = Math.hypot(x - a - (e - a) * k, z - c - (f - c) * k); if (L2 < 90) track = Math.max(track, 0.75 * (1 - smooth(0.25, 1.1, r))); } } const n = wave(x, z), far = smooth(0.15, 0.9, d - 0.2), s = (0.62 + 0.3 * far) * (0.86 + 0.2 * n) * (1 + 0.16 * track), r = stone ? [s * 0.95, s * 0.95, s * 0.95, 0.75 * (1 - far) + 0.3 * n] : [s * 0.86, s * 0.8 * (1 + 0.03 * track), s * 0.62 * (1 + 0.08 * track), clamp(0.7 * (1 - far) + 0.45 * n - 0.4 * track)]; P.set(id, r); return r; };
    F.add(stone ? 'paving' : h.floorMat, q.build(), { uv: true, shadow: false, paint }); if (t.pos.length) F.add('quarry', t.build(), { uv: true, shadow: false, paint: (x, yy, z) => { const p = paint(x, yy, z), s = p[0] / 0.86; return [s, s, s, p[3]]; } });
  }
  ditch(ctx, b, F, L, deep, plain); lines(F, L, plain); return b.result({ colliders });
}

/** Walls of the ditch wherever the bed or a ramp borders on higher ground, darker and green below the old water line. */
function ditch(ctx, b, F, L, deep, plain) {
  const low = L.ground.areas.filter((a) => a.kind === 'basin'), high = L.ground.areas.filter((a) => a.kind !== 'basin' && a.y > L.bottom), t = 0.16, wet = (u, v) => clamp(1.1 - smooth(-1.6, -0.7, v) * 0.8), shade = (u, v) => 0.62 + 0.38 * smooth(-1.9, -1.3, v);
  const wall = (m, W, top) => { const G = frame(b, m, plain); G.skin('fieldstone', { u0: -W / 2, u1: W / 2, v0: deep, v1: top, cutsV: [-1.9, -1.5, -1.1, -0.8], dirt: wet, shade }); let u = -W / 2; while (u < W / 2 - 0.05) { const l = Math.min(plain ? 3 : rnd(0.55, 0.95), W / 2 - u); G.put('sandstone', u + l / 2, top - 0.15, -0.3, l - 0.008, 0.164, 0.36, { c: 0.018, k: 0.18, tint: [0.84, 0.83, 0.8, 0.5] }); u += l; } };
  for (const a of low) for (const c of high) {
    const x0 = Math.max(a.x0, c.x0), x1 = Math.min(a.x1, c.x1), z0 = Math.max(a.z0, c.z0), z1 = Math.min(a.z1, c.z1), top = (c.y2 == null ? c.y : Math.min(c.y, c.y2)) - 0.004;
    if (x1 - x0 > 0.1 && Math.abs(z1 - z0) < 0.01) { const south = a.z0 >= c.z1 - 0.01; wall(pose(mid(x0, x1), 0, south ? z0 + t : z0 - t, 0, south ? 0 : Math.PI, 0), x1 - x0, top); }
    if (z1 - z0 > 0.1 && Math.abs(x1 - x0) < 0.01 && heightOf(a, x0 === a.x0 ? a.x0 : a.x1, z0) < top - 0.3) { const east = a.x0 >= c.x1 - 0.01; wall(pose(east ? x0 + t : x0 - t, 0, mid(z0, z1), 0, east ? Math.PI / 2 : -Math.PI / 2, 0), z1 - z0, top); }
  }
  // Culverts: an arch of dressed stones, darkness, and a grating.
  for (const m of [pose(22.82, L.bottom, 20.2, 0, -Math.PI / 2, 0), pose(-15.6, L.bottom, 21.38, 0, Math.PI, 0)]) { const G = frame(b, m, plain), R = 1.02; G.add('dark', new THREE.CircleGeometry(R, 24, 0, Math.PI), { shadow: false }); const n = plain ? 7 : 13; for (let i = 0; i < n; i++) { const a = Math.PI * (i + 0.5) / n; G.put('sandstone', -Math.cos(a) * (R + 0.14), Math.sin(a) * (R + 0.14) - 0.16, -0.06, Math.PI * (R + 0.14) / n - 0.006, 0.32, 0.16, { rz: Math.PI / 2 - a, c: 0.018, k: 0.16, tint: [0.8, 0.8, 0.76, 0.7] }); } for (let i = -4; i <= 4; i++) { const u = i * 0.21, h = Math.sqrt(Math.max(0.05, R * R - u * u)); b.cyl('rust', [u, 0, 0.05], [u, h, 0.05], 0.016, { matrix: m, collide: false, seg: 6 }); } for (const v of [0.35, 0.72]) b.cyl('rust', [-Math.sqrt(R * R - v * v), v, 0.05], [Math.sqrt(R * R - v * v), v, 0.05], 0.018, { matrix: m, collide: false, seg: 6 }); }
}

/** Long stones that belong to a street: the channel along the middle line, the border between street and square, edges of the yards. */
function lines(F, L, plain) {
  const row = (axis, at, from, to, wide, { y = (x, z) => L.groundY(x, z), rise = 0.012, len = 0.8, tint = [0.7, 0.7, 0.7, 0.35] } = {}) => { let s = from; while (s < to - 0.1) { const l = Math.min(plain ? 2.4 : rnd(len * 0.7, len * 1.3), to - s), x = axis === 'x' ? s + l / 2 : at, z = axis === 'x' ? at : s + l / 2, a = axis === 'x' ? y(s + 0.01, z) : y(x, s + 0.01), c = axis === 'x' ? y(s + l - 0.01, z) : y(x, s + l - 0.01), tilt = Math.atan2(c - a, l); F.put('sandstone', x, mid(a, c) - 0.12 + rise + rnd(-0.002, 0.002), z - (axis === 'x' ? wide : l - 0.008) / 2, axis === 'x' ? l - 0.008 : wide, 0.12, axis === 'x' ? wide : l - 0.008, { c: 0.014, open: false, k: 0.16, tint, rx: axis === 'z' ? -tilt : 0, rz: axis === 'x' ? tilt : 0, shadow: false }); s += l; } };
  const clear = (x, z) => !L.blocks.some((k) => x > k.x0 - 0.05 && x < k.x1 + 0.05 && z > k.z0 - 0.05 && z < k.z1 + 0.05) && !Object.values(L.buildings).some((h) => h.walls && x > h.footprint[0] - 0.25 && x < h.footprint[1] + 0.25 && z > h.footprint[2] - 0.25 && z < h.footprint[3] + 0.25);
  const run = (axis, at, from, to, wide, o) => { let a = null; for (let s = from; s <= to + 0.001; s += 0.25) { const ok = s < to && (axis === 'x' ? clear(s, at) && clear(s + 0.24, at) : clear(at, s) && clear(at, s + 0.24)); if (ok) a ??= s; else if (a != null) { if (s - a > 0.4) row(axis, at, a, s, wide, o); a = null; } } };
  const drain = { rise: 0.01, len: 0.7, tint: [0.52, 0.52, 0.53, 0.7] }; for (const d of [-0.17, 0.17]) { run('x', -16.55 + d, -29, 29, 0.32, drain); run('z', -26.2 + d, -14.5, 20.5, 0.32, drain); run('z', 25.4 + d, -14.5, 20.5, 0.32, drain); }
  const edge = { rise: 0.014, len: 0.9, tint: [0.78, 0.77, 0.75, 0.35] }; run('x', -14.55, -23, 23, 0.3, edge); run('z', -22.95, -14, 6, 0.3, edge); run('z', 22.95, -14, 6, 0.3, edge); run('x', 5.95, -5.2, -1.6, 0.3, edge);
}

/** Stone steps with worn edges; the slope below them is what feet feel. */
function steps(F, a, deep, plain) {
  const x = a.axis === 'x', len = x ? a.x1 - a.x0 : a.z1 - a.z0, n = Math.round(Math.abs(a.y2 - a.y) / 0.17), run = len / n;
  for (let i = 0; i < n; i++) { const s = (i + 0.5) * run, y = Math.max(a.y + (a.y2 - a.y) * i / n, a.y + (a.y2 - a.y) * (i + 1) / n) - 0.03, cx = x ? a.x0 + s : mid(a.x0, a.x1), cz = x ? mid(a.z0, a.z1) : a.z0 + s, w = x ? a.z1 - a.z0 : a.x1 - a.x0, parts = plain ? 1 : 2 + (i % 2), dirt = clamp(0.9 - (y + 1.9) * 0.5); for (let k = 0; k < parts; k++) { const c = (k + 0.5) / parts * w - w / 2, l = w / parts - 0.006; F.put('sandstone', x ? cx : cx + c, y - 0.2 + rnd(-0.004, 0.003), (x ? cz + c : cz) - (x ? l : run + 0.03) / 2, x ? run + 0.03 : l, 0.2, x ? l : run + 0.03, { c: 0.024, open: false, k: 0.16, tint: [0.84, 0.83, 0.8, dirt] }); } }
}
