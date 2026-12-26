// What cover is made of besides steel boxes: road barriers, sand bags, bricks on pallets, sacks, crates, pallets, gas bottles, cable drums. Every function builds one piece around the origin of the bench b.
import * as THREE from 'three';
import * as T from '../../salzwerk/things.js';
const TAU = Math.PI * 2, M = (x, y, z, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')).setPosition(x, y, z);
const geometry = (pos) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g; };
/** Surface from rows of points, soft normals inside a row group; hard = a new edge at these columns */
function skin(rows, { closed = false, hard = [] } = {}) {
  const n = rows.length, k = rows[0].length, cols = closed ? k : k - 1, acc = rows.map((r) => r.map(() => [new THREE.Vector3(), new THREE.Vector3()])), split = new Set(hard), A = new THREE.Vector3(), B = new THREE.Vector3(), pos = [], nor = [], faces = [];
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < cols; j++) { const j2 = (j + 1) % k, a = rows[i][j], b = rows[i + 1][j], c = rows[i + 1][j2], d = rows[i][j2]; for (const [t, w] of [[[a, d, c], [[i, j, 1], [i, j2, 0], [i + 1, j2, 0]]], [[a, c, b], [[i, j, 1], [i + 1, j2, 0], [i + 1, j, 1]]]]) { A.set(t[1][0] - t[0][0], t[1][1] - t[0][1], t[1][2] - t[0][2]); B.set(t[2][0] - t[0][0], t[2][1] - t[0][1], t[2][2] - t[0][2]); A.cross(B); if (A.lengthSq() < 1e-16) continue; for (const [r, q, s] of w) { acc[r][q][s].add(A); if (!split.has(q)) acc[r][q][1 - s].add(A); } faces.push([t, w]); } }
  for (const [t, w] of faces) t.forEach((p, i) => { const [r, q, s] = w[i], v = acc[r][q][s], l = v.length() || 1; pos.push(...p); nor.push(v.x / l, v.y / l, v.z / l); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); return g;
}

// ---- road barrier, 2.4 x 0.95 x 0.6
export const FACE = { y0: 0.4, y1: 0.93, z0: 0.158, z1: 0.105 }; // the steep upper face, for the stripes
const PROFILE = [[0.285, 0], [0.3, 0.015], [0.3, 0.115], [0.292, 0.13], [0.166, 0.375], [0.158, 0.4], [0.105, 0.925], [0.08, 0.95]];
export function barrier(b, seed = 0) {
  const { plain } = b, L = 1.2, ring = [...PROFILE.map(([z, y]) => [y, z]), ...PROFILE.map(([z, y]) => [y, -z]).reverse()], xs = [-L, -L + 0.015]; const n = plain ? 2 : 34; for (let i = 1; i < n; i++) xs.push(-L + 0.015 + ((2 * L - 0.03) * i) / n); xs.push(L - 0.015, L);
  // pieces broken off along the top and the foot
  const bites = plain ? [] : Array.from({ length: 7 }, (_, i) => ({ x: b.random(-1.15, 1.15), top: i % 2, s: b.random() < 0.5 ? -1 : 1, r: b.random(0.03, 0.1), d: b.random(0.012, 0.032) })); if (!plain) for (const e of [-1, 1]) for (const top of [0, 1]) bites.push({ x: e * L, top, s: b.random() < 0.5 ? -1 : 1, r: b.random(0.05, 0.13), d: b.random(0.02, 0.05) });
  const pocket = (x) => Math.abs(Math.abs(x) - 0.55) < 0.14;
  const rows = xs.map((x, i) => { const end = i === 0 || i === xs.length - 1 ? 0.012 : 0; return ring.map(([y, z], j) => { const s = Math.sign(z), a = Math.abs(z); let yy = y, zz = z - s * end * 1; if (y > 0.9) yy -= end; for (const q of bites) { if (q.s !== s && q.top) continue; const e = q.top ? y - 0.95 : y - 0.06, near = q.top ? y > 0.9 : y < 0.14 && a > 0.28, d = Math.abs(x - q.x) / q.r; if (near && d < 1 && Math.abs(e) < 0.1 && (q.s === s || q.top)) { const k = q.d * (1 - d * d) * (0.7 + 0.3 * Math.sin(x * 90 + j * 3)); zz -= s * k; if (q.top) yy -= k * 0.9; } } if (!plain && pocket(x) && y < 0.02) yy = 0.075; return [x, yy, zz]; }); });
  b.add('sConcrete', skin(rows.map((r) => [...r].reverse()), { closed: true, hard: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13].filter((j) => j !== 7 && j !== 8) }));
  for (const e of [0, rows.length - 1]) { const r = rows[e], s = e ? 1 : -1, pos = [], c = [s * L, 0.45, 0]; for (let j = 0; j < r.length; j++) { const p = r[j], q = r[(j + 1) % r.length]; pos.push(...c, ...(s > 0 ? q : p), ...(s > 0 ? p : q)); } b.add('sConcrete', geometry(pos)); }
  if (plain) return; for (const x of [-0.55, 0.55]) { b.span('pDark', x - 0.115, x + 0.115, 0.004, 0.07, -0.27, 0.27, { bevel: 0 }); b.lathe('pDark', x, 0.9495, 0, [[0.022, 0], [0, 0.0006]], { seg: 14 }); b.pipe('pIron', [[x - 0.045, 0.93, 0], [x - 0.045, 0.985, 0], [x + 0.045, 0.985, 0], [x + 0.045, 0.93, 0]], 0.007, { bend: 0.03, seg: 7 }); }
  // coupling: hook on one end, loop on the other
  b.box('pIron', L + 0.001, 0.5, 0, 0.008, 0.16, 0.09, { bevel: 0.002 }); b.pipe('pIron', [[L, 0.62, -0.024], [L + 0.05, 0.62, -0.024], [L + 0.05, 0.62, 0.024], [L, 0.62, 0.024]], 0.008, { bend: 0.02, seg: 7 }); b.box('pIron', -L - 0.001, 0.5, 0, 0.008, 0.16, 0.09, { bevel: 0.002 }); b.pipe('pIron', [[-L, 0.6, 0], [-L - 0.05, 0.6, 0], [-L - 0.05, 0.55, 0]], 0.01, { bend: 0.02, seg: 7 });
  for (const s of [-1, 1]) for (const x of [-1.02, 0, 1.02]) { b.box('pBlack', x, 0.262, s * 0.236, 0.1, 0.055, 0.012, { bevel: 0.003, rotX: -s * 0.475 }); b.box(x ? 'pLampClear' : 'pLampRed', x, 0.268, s * 0.24, 0.086, 0.042, 0.013, { bevel: 0.003, rotX: -s * 0.475 }); }
}
/** Worn stripes on the upper face, both sides */
export function stripes(t, at, color, other) {
  const lean = Math.atan2(FACE.z0 - FACE.z1, FACE.y1 - FACE.y0), h = Math.hypot(FACE.z0 - FACE.z1, FACE.y1 - FACE.y0) - 0.03; for (const s of [-1, 1]) { const m = at.clone().multiply(M(0, FACE.y0 + 0.012, s * (FACE.z0 - 0.0012), 0, s > 0 ? 0 : Math.PI, 0)).multiply(M(0, 0, 0, -lean, 0, 0)), w = 0.26, sl = 0.3; for (let i = -5; i < 5; i++) { const x0 = i * w - sl / 2, clip = (x) => Math.max(-1.17, Math.min(1.17, x)), c = i & 1 ? color : other; if (c === undefined) continue; const p = [[x0, 0], [x0 + w, 0], [x0 + w + sl, h], [x0 + sl, h]].map(([x, y]) => [clip(x), y]); if (p[1][0] - p[0][0] > 0.01 || p[2][0] - p[3][0] > 0.01) t.fill(p, m, c); } }
}

// ---- a filled bag lying on its flat side; w x h x d are its outer sizes
export function bag(b, mat, w, h, d, { nu = 16, nv = 10, seam = 0.03, soft = 0.55, sag = 0, matrix, lumps = 0.012 } = {}) {
  if (b.plain) { nu = b.phone ? 4 : 5; nv = b.phone ? 5 : 6; } const f = [b.random(0, 9), b.random(0, 9), b.random(0, 9)], rows = [], sp = (v, p) => Math.sign(v) * Math.abs(v) ** p;
  for (let i = 0; i <= nu; i++) { const u = -1 + (2 * i) / nu, x = u * (w / 2 - seam), e = Math.max(0.05, (1 - Math.abs(u) ** 3.2) ** 0.52), wide = Math.max(0.62, (1 - Math.abs(u) ** 6) ** 0.5 * 0.2 + 0.8), row = []; for (let j = 0; j < nv; j++) { const a = (j / nv) * TAU, c = Math.cos(a), s = Math.sin(a), z = sp(c, soft) * (d / 2) * wide * (0.93 + 0.07 * e), y = sp(s, soft + 0.15) * (h / 2) * e, l = Math.sin(x * 19 + f[0] + c * 2) * Math.sin(z * 23 + f[1]) * lumps * e; row.push([x, h / 2 + y + (s > 0 ? l : l * 0.2) - sag * (x * x), z + Math.sin(x * 26 + f[2]) * lumps * 0.5 * Math.abs(c)]); } rows.push(row); }
  const bands = b.stripe && !b.plain ? [[0, nu * 0.25, mat], [nu * 0.25, nu * 0.375, b.stripe], [nu * 0.375, nu, mat]] : [[0, nu, mat]]; for (const [i0, i1, m] of bands) b.add(m, skin(rows.slice(i0, i1 + 1).map((r) => [...r].reverse()), { closed: true }), { matrix });
  for (const s of [-1, 1]) { const r = rows[s > 0 ? nu : 0], x = r[0][0], y = h / 2 - sag * x * x, flat = d * 0.39, n = b.plain ? 1 : 5, P = b.plain ? [[x - s * 0.012, 0.012], [x + s * seam, 0.003]] : [[x - s * 0.012, 0.012], [x + s * seam * 0.7, 0.005], [x + s * seam, 0.003]], up = P.map(([px, t], k) => Array.from({ length: n + 1 }, (_, q) => { const z = -flat + (2 * flat * q) / n; return [px, y + t + (k ? Math.sin(z * 41 + f[0]) * 0.007 * k : 0), z * (1 + 0.03 * k)]; })), lo = up.map((l, k) => l.map(([a, c, z]) => [a, c - 2 * P[k][1], z])); b.add(mat, skin(s < 0 ? up.map((l) => [...l].reverse()) : up), { matrix }); b.add(mat, skin(s < 0 ? lo : lo.map((l) => [...l].reverse())), { matrix }); if (!b.plain) b.cyl('pPaper', [x + s * seam * 0.45, y + 0.0065, -flat * 0.96], [x + s * seam * 0.45, y + 0.0065, flat * 0.96], 0.0018, { seg: 5, matrix }); }
  // where the skin of the bag lies, for lettering: top(x, z) above the ground, side(x, y) in front of the middle
  const at = (x) => { const u = Math.min(1, Math.abs(x) / (w / 2 - seam)), e = Math.max(0.05, (1 - u ** 3.2) ** 0.52); return [e, (d / 2) * Math.max(0.62, (1 - u ** 6) ** 0.5 * 0.2 + 0.8) * (0.93 + 0.07 * e)]; }, other = (v) => Math.sqrt(Math.max(0, 1 - v * v)), part = (v, p) => Math.sign(v) * Math.min(1, Math.abs(v)) ** (1 / p);
  return { top(x, z) { const [e, q] = at(x), c = part(z / q, soft), s = other(c); return h / 2 + sp(s, soft + 0.15) * (h / 2) * e + Math.sin(x * 19 + f[0] + c * 2) * Math.sin(z * 23 + f[1]) * lumps * e - sag * x * x; }, side(x, y) { const [e, q] = at(x), c = other(part((y - h / 2) / ((h / 2) * e), soft + 0.15)); return sp(c, soft) * q + Math.sin(x * 26 + f[2]) * lumps * 0.5 * c; } };
}
/** Places of the bags in a wall 2.6 long, 1.02 high, 0.66 deep: [x, y, z, turn, tilt x, tilt z, kind 0..2] */
export function bagWall(rnd) {
  const out = []; for (let r = 0; r < 7; r++) { const y = r * 0.143, back = r * 0.006; if (r % 3 === 2) { for (let i = 0; i < 8 - (r > 3 ? 1 : 0); i++) out.push([(i - (r > 3 ? 3 : 3.5)) * 0.318 + rnd(-0.01, 0.01), y, rnd(-0.015, 0.015), Math.PI / 2 + rnd(-0.07, 0.07), 0, rnd(-0.03, 0.03), Math.floor(rnd(0, 2.99))]); continue; }
    const n = 5 - (r % 2 || r > 4 ? 1 : 0); for (const s of [-1, 1]) for (let i = 0; i < n; i++) out.push([(i - (n - 1) / 2) * 0.515 + rnd(-0.02, 0.02), y + rnd(-0.004, 0.004), s * (0.166 - back) + rnd(-0.012, 0.012), rnd(-0.08, 0.08) + (rnd() < 0.5 ? Math.PI : 0), s * 0.03, rnd(-0.03, 0.03), Math.floor(rnd(0, 2.99))]); } return out;
}

// ---- pallets
/** Pallet w x 0.14 x d with bevelled boards and nails */
export function pallet(b, { w = 1.2, d = 1.0, mat = 'swCrateOld', y = 0, missing = -1 } = {}) {
  const zs = [-d / 2 + 0.05, 0, d / 2 - 0.05], xs = [-w / 2 + 0.0725, 0, w / 2 - 0.0725]; if (b.plain) { b.board(mat, 0, y + 0.118, 0, w, 0.022, d); for (const x of xs) b.board(mat, x, y, 0, 0.1, 0.118, d); return; }
  for (const z of zs) { b.board(mat, 0, y, z, w, 0.02, 0.1); for (const x of xs) b.board('swTimber', x, y + 0.02, z, 0.145, 0.078, 0.1, { bevel: 0.004 }); } for (const x of xs) b.board(mat, x, y + 0.098, 0, 0.145, 0.02, d); const n = Math.round(d / 0.155); for (let i = 0; i < n; i++) { if (i === missing) continue; const z = -d / 2 + 0.055 + (i * (d - 0.11)) / (n - 1), t = b.random(-0.012, 0.012); b.board(mat, b.random(-0.006, 0.006), y + 0.118, z, w - b.random(0, 0.01), 0.021, 0.11, { rotY: t * 0.4 }); for (const x of xs) for (const q of [-1, 1]) b.bolt('pIron', [x + q * 0.035, y + 0.139, z + q * 0.018], [0, 1, 0], { r: 0.0038, washer: false }); }
}

// ---- bricks: 240 x 71 x 115, piled crosswise with a dark core, two steel bands
export function bricks(b, { broken = false } = {}) {
  pallet(b, { w: 1.2, d: 1.0 }); const [l, h, w] = [0.24, 0.071, 0.115], y0 = 0.14, layers = 12, X = 1.12, Z = 0.95; if (b.phone) { for (let k = 0; k < (broken ? 9 : layers); k++) b.box(k % 2 ? 'sBrick' : 'sBrickDark', 0, y0 + k * 0.0765, 0, X - (k % 2) * 0.012, 0.0765, Z - (k % 2) * 0.012); return; }
  const tone = () => { const r = b.random(); return r < 0.5 ? 'sBrick' : r < 0.72 ? 'sBrickPale' : r < 0.9 ? 'sBrickDark' : 'sBrickBurnt'; }, brick = (x, y, z, turn) => b.box(tone(), x + b.random(-0.004, 0.004), y, z + b.random(-0.004, 0.004), l - 0.004, h, w - 0.003, { bevel: 0.0045, rotY: turn + b.random(-0.012, 0.012) });
  for (let k = 0; k < layers; k++) { const y = y0 + k * 0.0765 + (k ? 0.001 * b.random() : 0), top = k === layers - 1, gone = broken && k > layers - 5; 
    const [nx, nz, a, c, turn] = k % 2 ? [4, 8, 0.279, 0.1185, 0] : [9, 4, 0.1225, 0.2375, Math.PI / 2]; for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const x = (i - (nx - 1) / 2) * a, z = (j - (nz - 1) / 2) * c, edge = i === 0 || j === 0 || i === nx - 1 || j === nz - 1; if (gone && x + z * 0.35 > 0.32 - (k - layers + 5) * 0.21) continue; if (edge || top || broken && k > layers - 6) brick(x, y, z, turn); } }
  b.span('pDark', -0.4, 0.4, y0 + 0.01, y0 + (broken ? 6.6 : 10.8) * 0.0765, -0.31, 0.31, { bevel: 0 });
  const top = y0 + layers * 0.0765 + 0.0005, zz = Z / 2 + 0.0085; if (!broken) for (const x of [-0.3, 0.31]) { if (b.plain) { b.box('pBand', x, 0.125, 0, 0.019, top - 0.124, 2 * zz, { bevel: 0 }); continue; } b.box('pBand', x, top, 0, 0.019, 0.0012, 2 * zz, { bevel: 0 }); for (const s of [-1, 1]) { b.box('pBand', x, 0.125, s * (zz + 0.0005), 0.019, top - 0.124, 0.0012, { bevel: 0 }); b.box('pIron', x, top - 0.004, s * (zz - 0.02), 0.034, 0.006, 0.045, { bevel: 0.001 }); } b.box('pBand', x, 0.62, zz + 0.0014, 0.024, 0.036, 0.0022, { bevel: 0 }); }
  if (broken) for (const [x, z, t] of [[0.42, 0.2, 0.4], [0.3, -0.26, 1.1]]) b.box(tone(), x, y0 + 8 * 0.0765, z, l, h, w, { bevel: 0.0045, rotY: t });
}

// ---- crates: the boards of things.crate with irons, rope handles, straw
export function crate(b, s, { mat = 'swCrate', open = 0, irons = true } = {}) {
  T.crate(b, s, s, s, { mat, open }); if (b.plain) return; const h = s / 2;
  if (irons) for (const x of [-1, 1]) for (const z of [-1, 1]) for (const y of [0.0605, s - 0.036 - 0.0885]) { b.box('pIron', x * (h + 0.0026), y, z * (h - 0.036), 0.0052, 0.086, 0.07, { bevel: 0 }); b.box('pIron', x * (h - 0.036), y, z * (h + 0.0026), 0.07, 0.086, 0.0052, { bevel: 0 }); for (const q of [0.022, 0.064]) { b.bolt('pIron', [x * (h + 0.0052), y + q, z * (h - 0.05)], [x, 0, 0], { r: 0.0045, washer: false }); b.bolt('pIron', [x * (h - 0.05), y + q, z * (h + 0.0052)], [0, 0, z], { r: 0.0045, washer: false }); } }
  for (const x of [-1, 1]) { const y = s * 0.7; b.pipe('cRope', [[x * (h - 0.02), y, -0.08], [x * (h + 0.012), y, -0.08], [x * (h + 0.02), y - 0.085, 0], [x * (h + 0.012), y, 0.08], [x * (h - 0.02), y, 0.08]], 0.009, { bend: 0.03, seg: 8 }); for (const z of [-0.08, 0.08]) b.lathe('pDark', x * (h - 0.0215), y, z, [[0.013, 0], [0, 0.0006]], { rotZ: -x * Math.PI / 2, seg: 10 }); }
  if (open) { const y = s - 0.036 - 0.012, r = h - 0.045; // straw: a rough bed and loose stalks over the edge
    b.add('cStraw', (() => { const g = new THREE.PlaneGeometry(2 * r, 2 * r, 12, 12).rotateX(-Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, b.random(-0.035, 0.012)); g.computeVertexNormals(); return g; })(), { matrix: M(0, y - 0.03, 0) });
    for (let i = 0; i < 170; i++) { const x = b.random(-r, r), z = b.random(-r, r), a = b.random(0, TAU), l = b.random(0.07, 0.2), over = Math.abs(x) > r - 0.09 || Math.abs(z) > r - 0.09; b.box('cStraw', x, y - 0.03 + b.random(0, 0.022), z, l, 0.0028, 0.0045, { bevel: 0, rotY: a, rotZ: b.random(-0.35, 0.35) * (over ? 0.6 : 1) }); }
    for (let i = 0; i < 3; i++) b.lathe('pGreen', -0.12 + i * 0.12, y - 0.015, -0.1 + (i % 2) * 0.1, [[0, 0], [0.036, 0.004], [0.038, 0.02], [0.038, 0.16], [0.014, 0.21], [0.0135, 0.27], [0, 0.272]], { rotX: Math.PI / 2 - 0.12, rotY: 0.3 * i, seg: 18 }); }
}

// ---- gas bottles in their rack, 1.2 x 1.65 x 0.62
const BOTTLE = [[0, 0.004], [0.092, 0], [0.108, 0.012], [0.1145, 0.035], [0.1145, 1.2], [0.108, 1.262], [0.09, 1.316], [0.06, 1.352], [0.04, 1.366], [0.036, 1.372]];
export function gasRack(b, colours) {
  const { plain } = b, z = 0.125; const angle = (p, q) => { b.span('pBlue', Math.min(p[0], q[0]) - 0.02, Math.max(p[0], q[0]) + 0.02, Math.min(p[1], q[1]) - (p[1] === q[1] ? 0.02 : 0), Math.max(p[1], q[1]) + (p[1] === q[1] ? 0.02 : 0), Math.min(p[2], q[2]) - 0.02, Math.max(p[2], q[2]) + 0.02, { bevel: 0.004 }); };
  b.span('pBlue', -0.6, 0.6, 0.045, 0.053, -0.29, 0.27, { bevel: 0 }); for (const s of [-1, 1]) { b.span('pBlue', -0.6, 0.6, 0.0, 0.045, s * 0.255 - 0.02 - 0.01, s * 0.255 + 0.02 - 0.01, { bevel: 0.005 }); angle([s * 0.578, 0.053, -0.27], [s * 0.578, 1.18, -0.27]); angle([s * 0.578, 0.053, 0.25], [s * 0.578, 1.0, 0.25]); b.span('pBlue', s * 0.578 - 0.015, s * 0.578 + 0.015, 0.97, 1.0, -0.25, 0.23, { bevel: 0.004 }); b.span('pBlue', s * 0.578 - 0.015, s * 0.578 + 0.015, 0.5, 0.53, -0.25, 0.23, { bevel: 0.004 }); }
  for (const y of [0.5, 1.13]) b.span('pBlue', -0.558, 0.558, y, y + 0.04, -0.285, -0.255, { bevel: 0.004 });
  colours.forEach((mat, i) => { if (!mat) return; const x = ((i % 4) - 1.5) * 0.272 + b.random(-0.01, 0.01), zz = i < 4 ? -z + 0.005 : z - 0.02, y = 0.053, turn = b.random(0, TAU), f = b.at(x, y, zz, turn), h = i === 5 ? 0.9 : 1; f.lathe(mat, 0, 0, 0, BOTTLE.map(([r, q]) => [r, q > 0.1 ? q * h - 0 : q]), { seg: plain ? 8 : 26 }); if (plain) { f.cyl(i % 3 ? (i % 2 ? 'pIron' : mat) : 'pBrass', [0, 1.36 * h, 0], [0, 1.54 * h, 0], i % 3 ? 0.04 : 0.016, { seg: 6 }); return; } const top = 1.372 * h;
    f.lathe('pSteel', 0, top - 0.004, 0, [[0.041, 0], [0.041, 0.03], [0.026, 0.034]], { seg: 16 }); if (i % 3) { f.lathe(i % 2 ? 'pIron' : mat, 0, top + 0.024, 0, [[0.041, 0], [0.043, 0.004], [0.043, 0.11], [0.036, 0.142], [0.014, 0.152], [0, 0.152]], { seg: 18 }); for (const s of [-1, 1]) f.box('pDark', s * 0.0405, top + 0.05, 0, 0.006, 0.045, 0.02, { bevel: 0 }); }
    else { f.lathe('pBrass', 0, top + 0.026, 0, [[0.013, 0], [0.013, 0.02], [0.017, 0.024], [0.017, 0.07], [0.009, 0.076], [0.009, 0.096]], { seg: 12 }); f.cyl('pBrass', [0, top + 0.066, 0.01], [0, top + 0.066, 0.052], 0.011, { seg: 10 }); f.cyl('pBrass', [0, top + 0.066, 0.045], [0, top + 0.066, 0.058], 0.014, { seg: 6 }); f.lathe('pBlack', 0, top + 0.12, 0, [[0.006, 0], [0.028, 0.002], [0.031, 0.009], [0.028, 0.016], [0.006, 0.018]], { seg: 9 }); }
    f.lathe('pIron', 0, 0.7 * h, 0, [[0.1147, 0], [0.1152, 0.001], [0.1152, 0.003], [0.1147, 0.004]], { seg: 26 }); });
  if (!plain) for (const y of [0.62, 1.05]) { const n = 34, p = (t) => [-0.56 + 1.12 * t, y - 0.06 * 4 * t * (1 - t) * (y > 1 ? 1 : 0.6), 0.272 - 0.016 * Math.cos(t * TAU * 4)]; for (let i = 0; i < n; i++) { const [x, yy, zz] = p((i + 0.5) / n), m = M(x, yy, zz, i % 2 ? Math.PI / 2 : 0, 0, 0); b.add('pGalv', new THREE.TorusGeometry(0.011, 0.0028, 4, 9).scale(1.75, 1, 1), { matrix: m }); } }
}
export function drum(b) { T.cableDrum(b, 0.8, 0.88, { full: 0.62 }); }

/** Salt in sacks of 25 kg on a pallet of 1.2 x 1.0: five to a layer, every second layer turned round. gives [{ m, layer, last, faces, front }]: faces = long sides (1, -1) that look outwards, front = those towards +x */
export const SACK = [0.6, 0.145, 0.4];
export function sackPile(pose, layers, rnd, y0 = 0.14) {
  const out = []; for (let k = 0; k < layers; k++) { const turn = k % 2 ? Math.PI : 0, put = (x, z, r, long) => out.push({ m: pose(0, 0, 0, 0, turn, 0).multiply(pose(x + rnd(-0.012, 0.012), y0 + k * 0.136, z + rnd(-0.012, 0.012), 0, r + rnd(-0.035, 0.035), rnd(-0.012, 0.012))), long, layer: k, last: k === layers - 1 }); for (const x of [-0.4, 0, 0.4]) put(x, -0.2, x ? Math.PI / 2 * Math.sign(x) : Math.PI / 2, x !== 0); for (const x of [-0.3, 0.3]) put(x, 0.3, 0, true); }
  for (const o of out) { const e = o.m.elements; o.faces = [1, -1].filter((s) => s * (e[8] * e[12] + e[10] * e[14]) > 0.12); o.front = o.faces.filter((s) => s * e[8] > 0.7); } return out;
}
const GRID = Array.from({ length: 17 }, (_, i) => -0.4 + i * 0.05);
/** Print of a sack: on top and along both long sides */
export function print(t, skinOf, m, { top = true, sides = [1, -1], color = 0x24506e } = {}) {
  const put = (text, q, height, depth, more = {}) => t.put(text, m.clone().multiply(q), { height, color, style: 'paint', cuts: { x: GRID, y: GRID }, depth, ...more }), R = M(0, 0, 0, -Math.PI / 2, 0, 0);
  if (top) { put('SPEISESALZ', R.clone().multiply(M(0.085, 0.045, 0)), 0.052, (x, y) => skinOf.top(x + 0.085, -(y + 0.045))); put('25 KG', R.clone().multiply(M(0.085, -0.055, 0)), 0.062, (x, y) => skinOf.top(x + 0.085, -(y - 0.055))); }
  for (const s of sides) put('SALZWERK  25 KG', M(0.05 * s, 0.0725, 0, 0, s > 0 ? 0 : Math.PI, 0), 0.034, (x, y) => skinOf.side((x + 0.05) , y + 0.0725));
}
