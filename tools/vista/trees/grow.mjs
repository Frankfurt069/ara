// Grows the trees and shrubs out of leaf cards: node grow.mjs <workdir> -> public/vista/trees/trees.bin
// File: u32 length of the JSON head, JSON head, then per mesh the vertex and index data. 24 bytes per vertex:
//   position int16 x3 (scaled by head.size) + int16 unused | normal int8 x3 + int8 unused | uv uint16 x2
//   sky int8 x4 (share of the sky and sun reaching the vertex as a linear function of the direction: x, y, z, constant) | sway uint8 x4 (branch weight, phase, flutter, 1 = bark)
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const work = process.argv[2], cards = JSON.parse(fs.readFileSync(work + '/cards.json')), target = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../../public/vista/trees/trees.bin');
let seed = 1; const rnd = () => ((seed = (seed * 48271) % 2147483647) / 2147483647), R = (a, b) => a + (b - a) * rnd();
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => add(a, b, -1), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = (a) => Math.hypot(...a), mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k], norm = (a) => mul(a, 1 / (len(a) || 1)), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

class Plant {
  constructor(s) { seed = s; this.v = []; this.i = []; this.blobs = []; this.hub = [0, 0, 0]; this.flat = 1; }
  vert(p, n, uv, bark, sway, phase, flutter) { this.v.push({ p, n, uv, bark, sway, phase, flutter }); return this.v.length - 1; }
  // Round wood along a path of points with radii. u repeats 1 or 2 times round, v runs in metres.
  wood(points, radii, sides, { sway = [0, 0], phase = 0, flare = 0 } = {}) {
    let run = 0, ref = [0.9, 0.1, 0.4]; const rows = [];
    points.forEach((p, k) => { const t = norm(sub(points[Math.min(points.length - 1, k + 1)], points[Math.max(0, k - 1)])), x = norm(cross(ref, t)), y = cross(t, x), row = []; if (k) run += len(sub(p, points[k - 1]));
      for (let s = 0; s <= sides; s++) { const a = (s / sides) * Math.PI * 2, q = add(mul(x, Math.cos(a)), y, Math.sin(a)), r = radii[k] * (1 + (flare && k === 0 ? flare * (0.6 + 0.4 * Math.sin(a * 4 + 1)) : 0)); row.push(this.vert(add(p, q, r), q, [(s / sides) * (radii[0] > 0.12 ? 2 : 1), run / 1.3], 1, sway[0] + ((sway[1] - sway[0]) * k) / (points.length - 1), phase, 0)); } rows.push(row); });
    for (let k = 1; k < rows.length; k++) for (let s = 0; s < sides; s++) { const a = rows[k - 1][s], b = rows[k - 1][s + 1], c = rows[k][s], d = rows[k][s + 1]; this.i.push(a, b, c, b, d, c); }
  }
  // Leaf card. at = where the root of the picture goes, right/up = axes, scale, nx x ny quads, bend = droop of the edges in metres, dome = how much normals point away from the hub.
  card(name, at, right, up, scale, { nx = 1, ny = 1, bend = 0, dome = 0.7, sway = 0.5, phase = 0, crop = [0, 0, 1, 1], center = false, flutter = 1 } = {}) {
    const c = cards[name], w = c.w * scale, h = c.h * scale, [u0, v0, u1, v1] = c.uv, face = norm(cross(right, up)), ids = [], root = center ? [0.5, 0.5] : c.root; const flip = rnd() < 0.5;
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const a = crop[0] + ((crop[2] - crop[0]) * i) / nx, b = crop[1] + ((crop[3] - crop[1]) * j) / ny, x = (a - root[0]) * w * (flip ? -1 : 1), y = (root[1] - b) * h, r2 = (((i / nx) * 2 - 1) ** 2 + ((j / ny) * 2 - 1) ** 2) / 2, p = add(add(add(at, right, x), up, y), face, -bend * r2), away = norm([(p[0] - this.hub[0]) * this.flat, p[1] - this.hub[1], (p[2] - this.hub[2]) * this.flat]);
      ids.push(this.vert(p, norm(mix(dot(face, away) < 0 ? mul(face, -1) : face, away, dome)), [u0 + (u1 - u0) * a, v0 + (v1 - v0) * b], 0, sway, phase, flutter)); }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = ids[j * (nx + 1) + i], b = ids[j * (nx + 1) + i + 1], q = ids[(j + 1) * (nx + 1) + i], d = ids[(j + 1) * (nx + 1) + i + 1]; this.i.push(a, q, b, b, q, d); }
    const area = w * h * (crop[2] - crop[0]) * (crop[3] - crop[1]) * c.cover, mid = add(add(at, right, ((crop[0] + crop[2]) / 2 - root[0]) * w), up, (root[1] - (crop[1] + crop[3]) / 2) * h); this.blobs.push([mid, area, right, up, w * 0.42, h * 0.42]);
  }
  // Light: how much of each direction is open, from the leaf area in a grid of cells, fitted with a linear function.
  light(cell, thick) {
    const grid = new Map(), key = (x, y, z) => (Math.floor(x / cell) + 200) + (Math.floor(y / cell) + 200) * 1000 + (Math.floor(z / cell) + 200) * 1000000;
    for (const [m, area, r, u, w, h] of this.blobs) for (let a = 0; a < 25; a++) { const p = add(add(m, r, ((a % 5) / 2 - 1) * w), u, (Math.floor(a / 5) / 2 - 1) * h), k = key(...p); grid.set(k, (grid.get(k) ?? 0) + area / 25); }
    const dirs = []; for (let i = 0; i < 48; i++) { const y = 1 - (2 * (i + 0.5)) / 48, a = i * 2.39996, q = Math.sqrt(1 - y * y); dirs.push([Math.cos(a) * q, y, Math.sin(a) * q]); }
    for (const v of this.v) { let c0 = 0; const c = [0, 0, 0]; for (const d of dirs) { let depth = 0; for (let s = cell * 0.9; s < 9; s += cell) { const p = add(add([v.p[0], Math.max(v.p[1], 0.5), v.p[2]], v.n, cell * 0.35), d, s); if (p[1] < -0.2) { depth += 1.1 / thick; break; } depth += (grid.get(key(...p)) ?? 0) / (cell * cell); } const t = Math.exp(-depth * thick); c0 += t; for (let k = 0; k < 3; k++) c[k] += t * d[k]; } v.sky = [...c.map((x) => (3 * x) / dirs.length), c0 / dirs.length]; }
  }
}
// Smooth path through a few points.
const curve = (pts, n) => { const out = []; for (let i = 0; i <= n; i++) { const t = (i / n) * (pts.length - 1), k = Math.min(pts.length - 2, Math.floor(t)), f = t - k, p = [pts[Math.max(0, k - 1)], pts[k], pts[k + 1], pts[Math.min(pts.length - 1, k + 2)]]; out.push([0, 1, 2].map((q) => 0.5 * (2 * p[1][q] + (p[2][q] - p[0][q]) * f + (2 * p[0][q] - 5 * p[1][q] + 4 * p[2][q] - p[3][q]) * f * f + (3 * p[1][q] - p[0][q] - 3 * p[2][q] + p[3][q]) * f * f * f))); } return out; };
const taper = (n, a, b, pow = 1) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * (i / n) ** pow);
// A tuft of pine shoots at the end of a limb: a lying picture on top, standing fans below it.
function pineTuft(P, p, out, s, near, phase, sway) {
  const a = R(0, 6.28), up = norm([out[0] * 0.55, 1, out[2] * 0.55]), r = norm(cross(up, [Math.cos(a), 0, Math.sin(a)])), f = cross(r, up);
  P.card('pineTop', add(p, up, 0.18 * s), r, f, 0.6 * s, { nx: near ? 2 : 1, ny: near ? 2 : 1, bend: near ? 0.42 * s : 0, center: true, sway, phase, crop: near ? [0, 0, 1, 1] : [0.03, 0.03, 0.97, 0.97] });
  for (let k = 0, n = near ? 3 : 1; k < n; k++) { const b = a + (k * Math.PI) / n + R(-0.3, 0.3); P.card('pineSide', add(p, up, -0.42 * s), norm(add([Math.cos(b), 0, Math.sin(b)], up, -dot([Math.cos(b), 0, Math.sin(b)], up))), up, R(0.47, 0.57) * s, { nx: near ? 2 : 1, bend: near ? R(-0.2, 0.3) * s : 0, sway, phase }); }
  const side = Math.hypot(out[0], out[2]); if (near && side > 0.55) { const d = norm([out[0], 0.12, out[2]]), x = norm(cross([0, 1, 0], d)); P.card('pineSpray', add(p, d, -0.35 * s), d, norm(add(cross(d, x), x, R(-0.7, 0.7))), 0.5 * s, { sway, phase, dome: 0.55 }); }
}
function pine(s, near, o) {
  const P = new Plant(s), H = o.height, lean = o.lean, fork = H * o.fork, trunkEnd = [lean[0], fork, lean[1]], n = near ? 9 : 3; P.flat = o.flat; P.hub = [lean[0] * 1.2, H - o.thick * 1.25, lean[1] * 1.2];
  const trunk = curve([[0, -0.6, 0], [lean[0] * 0.18 + R(-0.15, 0.15), fork * 0.34, lean[1] * 0.18 + R(-0.15, 0.15)], [lean[0] * 0.55 + R(-0.2, 0.2), fork * 0.7, lean[1] * 0.55 + R(-0.2, 0.2)], trunkEnd], n); P.wood(trunk, taper(n, o.girth, o.girth * 0.66, 0.8), near ? 10 : 5, { sway: [0, 0.15], flare: 0.35 });
  const limbs = [], L = o.limbs; for (let i = 0; i < L; i++) { const a = (i / L) * 6.283 + R(-0.35, 0.35), reach = o.radius * R(0.42, 0.6), top = [trunkEnd[0] * 1.15 + Math.cos(a) * reach, H - o.thick * R(0.55, 0.95), trunkEnd[2] * 1.15 + Math.sin(a) * reach], base = trunk[Math.max(1, n - (i % (near ? 3 : 2)))], mid = add(mix(base, top, 0.5), [Math.cos(a) * reach * 0.12, -0.35, Math.sin(a) * reach * 0.12]), m = near ? 6 : 2, path = curve([base, mid, top], m); limbs.push(path); P.wood(path, taper(m, o.girth * 0.5, o.girth * 0.24), near ? 7 : 3, { sway: [0.15, 0.4], phase: i / L }); }
  // Tufts over a flat dome, a second storey inside; every tuft hangs on a twig from the next limb.
  const tufts = []; for (let i = 0; i < o.tufts; i++) { const q = Math.sqrt((i + 0.5) / o.tufts), a = i * 2.39996 + s, x = Math.cos(a) * q * o.radius * R(0.88, 1.08), z = Math.sin(a) * q * o.radius * R(0.88, 1.08) * o.oval, lump = o.lumps * Math.sin(x * 1.1 + s) * Math.cos(z * 1.3 + s * 2), y = H - 0.55 - o.thick * 0.62 * q ** 2.6 + lump + R(-0.2, 0.2); tufts.push([[lean[0] * 1.2 + x, y, lean[1] * 1.2 + z], [x / o.radius, 1, z / o.radius], R(0.85, 1.12)]); if (q > 0.35 && i % (o.fill ?? 3) === 0) tufts.push([[lean[0] * 1.2 + x * 0.78, y - o.thick * R(0.32, 0.5), lean[1] * 1.2 + z * 0.78], [x / o.radius * 1.3, 0.8, z / o.radius * 1.3], R(0.7, 0.95)]); }
  for (const p of o.extra ?? []) tufts.push(p);
  tufts.forEach(([p, out, size], i) => { const ph = rnd(), use = near || i % 2 === 0; if (use) pineTuft(P, p, out, size * o.tuft * (near ? 1 : 1.32), near, ph, 0.75); if (!near) return;
    let best = null, d = 1e9; for (const l of limbs) for (let k = 2; k < l.length; k++) { const e = len(sub(l[k], p)) + Math.max(0, l[k][1] - p[1] + 0.3) * 2; if (e < d) { d = e; best = l[k]; } } P.wood(curve([best, add(mix(best, p, 0.55), [0, -0.12 * d, 0]), add(p, [0, -0.1, 0])], 3), taper(3, 0.055, 0.02), 4, { sway: [0.35, 0.7], phase: ph }); });
  // Dead stubs below the crown.
  if (near) for (let i = 0; i < o.stubs; i++) { const k = 4 + (i % 4), a = R(0, 6.28), d = norm([Math.cos(a), R(-0.1, 0.35), Math.sin(a)]); P.card('deadSide', trunk[k], d, norm(cross(cross(d, [0, 1, 0]), d)), R(0.45, 0.8), { sway: 0.3, dome: 0.1, flutter: 0.2 }); }
  P.light(0.5, 0.75); return P;
}
function cypress(s, near, o) {
  const P = new Plant(s), H = o.height, prof = (t) => o.radius * Math.min(1, 0.42 + t * 3.2) * Math.min(1, (1.04 - t) * 2.3) ** 0.75, n = near ? 9 : 5; P.flat = 1.6;
  P.wood([[0, -0.5, 0], [0, 0.4, 0], [0.02, 1.4, 0]], [0.2, 0.15, 0.12], near ? 8 : 4, { flare: 0.5 });
  const core = [], rad = []; for (let k = 0; k <= n; k++) { const t = 0.05 + 0.86 * (k / n); core.push([Math.sin(t * 5) * 0.05, t * H, Math.cos(t * 4) * 0.05]); rad.push(prof(t) * 0.42); } P.wood(core, rad, near ? 8 : 5, { sway: [0, 0.8] });
  const size = near ? 1 : 1.5, step = near ? 0.5 : 1; for (let y = 0.15, k = 0; y < H - 0.9 * size; y += step * (1 - 0.25 * (y / H)), k++) { const t = y / H, r = prof(t), m = Math.max(3, Math.round((r * 6.283) / ((near ? 0.45 : 0.6) * size))); for (let i = 0; i < m; i++) { const a = ((i + (k % 2) * 0.5) / m) * 6.283 + R(-0.2, 0.2), o2 = [Math.cos(a), 0, Math.sin(a)], bump = 1 + 0.16 * Math.sin(a * 3 + y * 1.7 + s) , p = [o2[0] * r * 0.62 * bump, y + R(-0.25, 0.25), o2[2] * r * 0.62 * bump], up = norm([o2[0] * (0.13 - 0.16 * t) + R(-0.04, 0.04), 1, o2[2] * (0.13 - 0.16 * t) + R(-0.04, 0.04)]), side = norm(cross(up, o2)), w = R(0.78, 1) * size * (1 - 0.35 * t), tw = norm(add(side, o2, R(-0.45, 0.45))); P.hub = [0, p[1] + 0.4, 0]; P.card(rnd() < 0.62 ? 'cypressA' : 'cypressB', p, tw, up, w * 1.02, { ny: near ? 2 : 1, bend: near ? -0.05 : 0, dome: 0.75, sway: 0.25 + 0.7 * t, phase: rnd() }); } }
  P.hub = [0, H - 1.4, 0]; for (let i = 0; i < 3; i++) { const a = i * 1.05; P.card('cypressA', [0, H - 1.95, 0], [Math.cos(a), 0, Math.sin(a)], [0.02, 1, 0.01], 1, { sway: 0.95, dome: 0.6, phase: 0.3 }); }
  P.light(0.3, 1.1); return P;
}
// Round evergreen trees and shrubs: whole-plant pictures through the middle, smaller ones all over the shell.
function dome(s, near, o) {
  const P = new Plant(s), { height: H, radius: r } = o; P.hub = [0, H * 0.3, 0];
  if (o.trunk) { const m = near ? 5 : 2; for (let i = 0; i < o.trunk; i++) { const a = (i / o.trunk) * 6.283 + R(-0.4, 0.4), e = [Math.cos(a) * r * 0.55, H * R(0.55, 0.72), Math.sin(a) * r * 0.55]; P.wood(curve([[Math.cos(a) * 0.1, -0.4, Math.sin(a) * 0.1], [Math.cos(a) * r * R(0.1, 0.3), H * 0.27, Math.sin(a) * r * R(0.1, 0.3)], e], m), taper(m, o.girth * R(0.8, 1.1), o.girth * 0.3), near ? 7 : 4, { sway: [0, 0.4], phase: i / 5 }); } }
  for (let i = 0; i < o.cross; i++) { const a = (i / o.cross) * Math.PI + R(-0.2, 0.2), c = Math.cos(a), d = Math.sin(a), q = R(-0.18, 0.18) * r; P.card(o.side, [-d * q, -0.05, c * q], [c, 0, d], norm([R(-0.08, 0.08), 1, R(-0.08, 0.08)]), o.crossScale * R(0.92, 1.06), { nx: near ? 2 : 1, bend: near ? 0.15 * r : 0, sway: 0.4, dome: 0.75, phase: rnd() }); }
  const n = near ? o.shell : Math.ceil(o.shell * 0.4), k = near ? 1 : 1.45; for (let i = 0; i < n; i++) { const y = 0.1 + 0.88 * ((i + 0.5) / n), a = i * 2.39996 + s, q = Math.sqrt(Math.max(0, 1 - y * y)), out = norm([Math.cos(a) * q, y * 0.9 + 0.12, Math.sin(a) * q]), l = 1 + o.lumps * Math.sin(a * 3 + y * 5 + s), w = y < 0.35 ? 0.56 : 0.72, p = [Math.cos(a) * q * r * w * l, H * (0.16 + 0.62 * y * l), Math.sin(a) * q * r * w * l], az = R(0, 6.28); let x = norm(cross(out, [Math.cos(az), 0.3, Math.sin(az)])), top = y > 0.45 || rnd() < 0.35;
    if (top) { const lean = norm(add(out, [R(-1, 1), R(-0.2, 0.5), R(-1, 1)], 0.55)); x = norm(cross(lean, [Math.cos(az), 0.3, Math.sin(az)])); P.card(o.top, p, x, cross(lean, x), o.shellScale * R(0.8, 1.1) * k, { nx: near && o.trunk ? 2 : 1, ny: near && o.trunk ? 2 : 1, bend: near && o.trunk ? 0.18 : 0, center: true, dome: 0.85, sway: 0.6, phase: rnd() }); if (near && y > 0.4) { const b = az + 1.5, r2 = [Math.cos(b), 0, Math.sin(b)]; P.card(o.small ?? o.side, add(p, [0, -0.3 * (o.smallScale ?? o.shellScale) * cards[o.small ?? o.side].h, 0]), r2, norm(add([0, 1, 0], out, 0.35)), (o.smallScale ?? o.shellScale) * R(0.7, 1), { dome: 0.85, sway: 0.65, phase: rnd() }); } } else { x = norm(cross([0, 1, 0], out)); const up = norm([out[0] * 0.6, 1, out[2] * 0.6]); P.card(o.small ?? o.side, add(p, up, -0.35 * r * 0.5), x, up, (o.smallScale ?? o.shellScale) * R(0.8, 1.1) * k, { dome: 0.85, sway: 0.6, phase: rnd() }); } }
  P.light(o.cell, o.density); return P;
}
const stoneA = { height: 11.5, lean: [0.5, -0.3], fork: 0.6, thick: 3, radius: 5.4, oval: 0.94, girth: 0.34, limbs: 7, tufts: 46, tuft: 1.12, lumps: 0.28, flat: 0.55, stubs: 3 };
const stoneB = { height: 10.6, lean: [-0.8, 0.5], fork: 0.46, thick: 5, radius: 3.6, oval: 1.06, girth: 0.27, limbs: 7, tufts: 40, fill: 2, tuft: 1.02, lumps: 0.6, flat: 0.85, stubs: 3 }; // Aleppo pine: tall, loose, irregular crown
const coast = { height: 9.8, lean: [2.3, 0.4], fork: 0.62, thick: 3.6, radius: 3.5, oval: 0.72, girth: 0.25, limbs: 6, tufts: 24, tuft: 0.98, lumps: 0.65, flat: 0.8, stubs: 5, extra: [[[-0.6, 5.6, 1.3], [-0.7, 1, 0.6], 0.8], [[3.9, 5.3, -1.1], [0.9, 1, -0.5], 0.9], [[0.4, 6.6, -1.7], [-0.2, 1, -0.9], 0.75], [[4.6, 6.4, 0.9], [1, 1, 0.3], 0.95]] };
const PLANTS = {
  stoneA: [(n) => pine(11, n, stoneA), true], stoneB: [(n) => pine(23, n, stoneB), true], coast: [(n) => pine(35, n, coast), true],
  cypressA: [(n) => cypress(41, n, { height: 11, radius: 1 }), true], cypressB: [(n) => cypress(57, n, { height: 7.6, radius: 0.82 }), false],
  olive: [(n) => dome(61, n, { height: 5.2, radius: 3.4, trunk: 4, girth: 0.2, cross: 2, crossScale: 1.15, side: 'oliveSide', top: 'oliveTop', shell: 40, shellScale: 0.44, smallScale: 0.46, lumps: 0.24, cell: 0.4, density: 0.8 }), true],
  masticA: [(n) => dome(71, n, { height: 2.2, radius: 1.5, cross: 4, crossScale: 0.92, side: 'masticSide', top: 'masticTop', small: 'masticSmall', shell: 18, shellScale: 0.62, smallScale: 0.85, lumps: 0.16, cell: 0.22, density: 0.9 }), false],
  masticB: [(n) => dome(83, n, { height: 1.35, radius: 1.25, cross: 3, crossScale: 0.95, side: 'masticSmall', top: 'masticTop', small: 'masticSmall', shell: 12, shellScale: 0.55, smallScale: 0.7, lumps: 0.2, cell: 0.22, density: 0.9 }), false],
  heath: [(n) => dome(97, n, { height: 0.75, radius: 0.75, cross: 3, crossScale: 1.05, side: 'heathSide', top: 'heathTop', shell: 5, shellScale: 0.75, smallScale: 0.7, lumps: 0.15, cell: 0.15, density: 0.8 }), false],
};
const head = { meshes: {} }, parts = []; let offset = 0; const clamp = (v, a, b) => Math.max(a, Math.min(b, Math.round(v)));
for (const [name, [make, mid]] of Object.entries(PLANTS)) for (const lod of mid ? ['near', 'mid'] : ['near']) {
  const P = make(lod === 'near'), size = Math.max(...P.v.map((v) => Math.max(...v.p.map(Math.abs)))) * 1.001, vb = Buffer.alloc(P.v.length * 24), ib = Buffer.alloc(P.i.length * 2 + (P.i.length % 2) * 2); if (P.v.length > 65535) throw new Error(name + ' has too many vertices');
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  P.v.forEach((v, k) => { const o = k * 24; v.p.forEach((x, q) => { vb.writeInt16LE(clamp((x / size) * 32767, -32767, 32767), o + q * 2); lo[q] = Math.min(lo[q], x); hi[q] = Math.max(hi[q], x); }); v.n.forEach((x, q) => vb.writeInt8(clamp(x * 127, -127, 127), o + 8 + q));
    if (v.bark) { vb.writeUInt16LE(clamp((v.uv[0] / 16) * 65535, 0, 65535), o + 12); vb.writeUInt16LE(clamp((v.uv[1] / 16) * 65535, 0, 65535), o + 14); } else { vb.writeUInt16LE(clamp(v.uv[0] * 65535, 0, 65535), o + 12); vb.writeUInt16LE(clamp(v.uv[1] * 65535, 0, 65535), o + 14); }
    v.sky.forEach((x, q) => vb.writeInt8(clamp(x * 80, -127, 127), o + 16 + q)); [v.sway, v.phase, v.flutter, v.bark ? 1 : 0].forEach((x, q) => vb.writeUInt8(clamp(x * 255, 0, 255), o + 20 + q)); });
  P.i.forEach((x, k) => ib.writeUInt16LE(x, k * 2));
  head.meshes[`${name}.${lod}`] = { size, vertices: P.v.length, indices: P.i.length, vertexAt: offset, indexAt: offset + vb.length, min: lo.map((x) => +x.toFixed(2)), max: hi.map((x) => +x.toFixed(2)) }; offset += vb.length + ib.length; parts.push(vb, ib); console.log(name, lod, P.v.length, 'vertices', P.i.length / 3, 'triangles', hi.map((x, q) => (x - lo[q]).toFixed(1)).join(' x '));
}
let json = Buffer.from(JSON.stringify(head)); json = Buffer.concat([json, Buffer.alloc((4 - (json.length % 4)) % 4, 32)]); const n = Buffer.alloc(4); n.writeUInt32LE(json.length); fs.mkdirSync(path.dirname(target), { recursive: true }); fs.writeFileSync(target, Buffer.concat([n, json, ...parts])); console.log('trees.bin', fs.statSync(target).size);
