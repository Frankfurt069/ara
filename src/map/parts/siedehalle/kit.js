// Shapes both halls of the Salzwerk need: rolled steel between two points, rows of rivets, salt that ran and dried, wall skins, windows, gate leaves. Works with a bench b of ../../salzwerk/shapes.js.
import * as THREE from 'three';
import { cut, pane } from '../../salzwerk/shapes.js';
const fract = (v) => v - Math.floor(v), hash = (x, y = 0) => fract(Math.sin(x * 127.1 + y * 311.7) * 43758.5453);
/** smooth noise 0..1 */
export const noise = (x, y = 0) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; };
export const rough = (x, y = 0) => noise(x, y) * 0.55 + noise(x * 2.7 + 9, y * 2.7) * 0.3 + noise(x * 7.1, y * 7.1 + 5) * 0.15;
export const mesh = (pos) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g; };
/** Surface over a grid of points P(i, j) with i 0..n, j 0..m; smooth. Its front is where i x j points to. */
export function sheetOf(n, m, P) { const pos = [], index = []; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) pos.push(...P(i, j)); for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, c = a + n + 1; index.push(a, a + 1, c + 1, a, c + 1, c); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(index); g.computeVertexNormals(); return g; }

/** A frame whose x axis runs from p to q, origin half way; y looks up as far as possible. f.long = length */
export function between(b, p, q, up = [0, 1, 0]) {
  const A = new THREE.Vector3(...p), B = new THREE.Vector3(...q), x = B.clone().sub(A), l = x.length(); x.divideScalar(l); const y = new THREE.Vector3(...up); if (Math.abs(y.dot(x)) > 0.99) y.set(0, 0, 1); const z = new THREE.Vector3().crossVectors(x, y).normalize(); y.crossVectors(z, x);
  const f = b.frame(new THREE.Matrix4().makeBasis(x, y, z).setPosition(A.add(B).multiplyScalar(0.5))); f.long = l; return f;
}
/** Rolled steel from p to q. kind I: h high, w wide; U: the web stands at z 0 and opens to +z (side 1) or -z; L: angle; T; flat. The line p-q is the middle of the height. */
export function steel(b, m, kind, p, q, h, w, { t = 0.008, up, side = 1, matrix, bevel = 0, ...o } = {}) {
  const f = between(b, p, q, up), l = f.long, q0 = { bevel, ...o };
  if (kind === 'I') { f.box(m, 0, -h / 2 + t * 1.2, 0, l, h - t * 2.4, t, q0); for (const s of [0, 1]) f.box(m, 0, s ? h / 2 - t * 1.2 : -h / 2, 0, l, t * 1.2, w, q0); }
  else if (kind === 'U') { f.box(m, 0, -h / 2, side * t / 2, l, h, t, q0); for (const s of [0, 1]) f.box(m, 0, s ? h / 2 - t : -h / 2, side * (t + (w - t) / 2), l, t, w - t, q0); }
  else if (kind === 'L') { f.box(m, 0, -h / 2, side * t / 2, l, h, t, q0); f.box(m, 0, o.flip ? h / 2 - t : -h / 2, side * (t + (w - t) / 2), l, t, w - t, q0); }
  else if (kind === 'T') { f.box(m, 0, -h / 2 + t, 0, l, h - t, t, q0); f.box(m, 0, -h / 2, 0, l, t, w, q0); }
  else f.box(m, 0, -h / 2, 0, l, h, w, q0);
  return f;
}
/** Round rivet heads at many places, all looking along dir; one geometry */
export function rivets(b, m, places, dir, r = 0.011, n = 6) {
  if (b.plain || !places.length) return; const D = new THREE.Vector3(...dir).normalize(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), D), rings = [[1, 0], [0.72, 0.5], [0, 0.72]], P = rings.map(([a, h]) => Array.from({ length: n }, (_, i) => new THREE.Vector3(Math.cos(i / n * 6.2832) * r * a, h * r, Math.sin(i / n * 6.2832) * r * a).applyQuaternion(q)));
  const N = rings.map(([a, h], k) => Array.from({ length: n }, (_, i) => new THREE.Vector3(Math.cos(i / n * 6.2832) * [0.85, 0.5, 0][k], [0.5, 0.85, 1][k], Math.sin(i / n * 6.2832) * [0.85, 0.5, 0][k]).normalize().applyQuaternion(q))), pos = [], nor = [], put = (c, k, i) => { const v = P[k][i % n], w = N[k][i % n]; pos.push(c[0] + v.x, c[1] + v.y, c[2] + v.z); nor.push(w.x, w.y, w.z); };
  for (const c of places) for (let i = 0; i < n; i++) { put(c, 0, i); put(c, 1, i); put(c, 0, i + 1); put(c, 0, i + 1); put(c, 1, i); put(c, 1, i + 1); put(c, 1, i); put(c, 2, i); put(c, 1, i + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); b.add(m, g, { shadow: false });
}
/** n points from p to q, both ends included */
export const row = (p, q, step) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]), n = Math.max(1, Math.round(l / step)); return Array.from({ length: n + 1 }, (_, i) => p.map((v, k) => v + ((q[k] - v) * i) / n)); };

/** Low heap or spill on a floor at height y: half axes a (x) and c (z), height h; ragged edge */
export function mound(b, m, x, y, z, a, c, h, { seg = 40, rings = 7, seed = x * 3 + z, power = 1.6, rag = 0.35, turn = 0, rub = 0.25, crumbs = Math.min(70, Math.round((a + c) * 26)), shadow = h > 0.08 } = {}) {
  if (b.plain) { seg = 14; rings = 3; } const g = sheetOf(seg, rings, (i, j) => {
    const u = (i % seg) / seg * Math.PI * 2 + turn, f = 1 - j / rings, cu = Math.cos(u), su = Math.sin(u), edge = 1 - rag + rag * (1.5 * noise(cu * 1.5 + seed, su * 1.5 + 4) + 0.42 * noise(cu * 4 + seed, su * 4) + 0.06 * noise(cu * 9, su * 9 + seed)), px = cu * a * f * edge, pz = su * c * f * edge, bump = 1 - rub + 2 * rub * rough(px * 5 + seed, pz * 5 + 3);
    return [x + px, y + (f > 0.999 ? -0.003 : h * (1 - f ** power) ** 1.5 * bump + 0.002), z + pz]; }); b.add(m, flipFaces(g), { shadow }); if (!b.plain && crumbs) lumps(b, m, x, y, z, a, c, crumbs);
}
const flipFaces = (g) => { const i = g.index.array; for (let k = 0; k < i.length; k += 3) [i[k + 1], i[k + 2]] = [i[k + 2], i[k + 1]]; g.computeVertexNormals(); return g; };
/** Salt that ran down a face and dried. at(s, h, out) gives the place; runs from s0 to s1, starts at height top and hangs down between lo and hi metres, thick at most */
export function runs(b, m, at, s0, s1, top, { lo = 0.02, hi = 0.35, thick = 0.014, seed = 1, step = 0.032, from = 0.45, flip = false } = {}) {
  if (b.plain) step *= 4; const n = Math.max(6, Math.round((s1 - s0) / step)), T = [0.004, 0.8, 0.7, -0.4], H = [0, 0.07, 0.72, 1], g = sheetOf(n, 3, (i, j) => {
    const s = s0 + ((s1 - s0) * i) / n, v = Math.max(0, (noise(s * 1.3 + seed, 2) * 0.7 + noise(s * 5 + seed, 9) * 0.3 - from) / (1 - from)), finger = noise(s * 15 + seed * 7, 3) * 0.55 + noise(s * 41 + seed, 6) * 0.45, ends = Math.min(1, i / 4, (n - i) / 4), l = (lo + (hi - lo) * 0.42 * Math.min(1, v * (0.25 + 1.1 * finger))) * (0.12 + 0.88 * ends), k = Math.min(1, l / 0.06); return at(s + (noise(s * 13, j) - 0.5) * step * 0.6, top - l * H[j], T[j] * thick * k * (0.35 + 1.1 * noise(s * 17 + seed * 7, 3)) - 0.0015); });
  b.add(m, flip ? g : flipFaces(g), { shadow: false });
  // single tracks that ran further down, thin and tapering
  if (b.plain || flip || hi < 0.15) return; for (let s = s0 + 0.04; s < s1 - 0.05; s += b.random(0.03, 0.24)) { const l = lo + (hi - lo) * (0.3 + 0.9 * b.random() ** 2), w = b.random(0.004, 0.013), t = thick * b.random(0.22, 0.45), bow = b.random(-0.006, 0.006); b.add(m, flipFaces(sheetOf(2, 5, (i, j) => { const f = j / 5, k = w * (1 - f * 0.55) * (0.7 + 0.6 * noise(s * 31, j * 1.3)) * (j === 5 ? 0.35 : 1); return at(s + (i - 1) * k + bow * Math.sin(f * 7), top - 0.004 - l * f, i === 1 ? t * (0.7 + 0.6 * noise(s * 19, j + 5)) : -0.001); })), { shadow: false }); }
}
const CRUMB = [0, 1].map((k) => { const g = new THREE.IcosahedronGeometry(1, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const f = 0.75 + 0.5 * hash(Math.round(p.getX(i) * 50) + k, Math.round(p.getZ(i) * 50 + p.getY(i) * 7)); p.setXYZ(i, p.getX(i) * f, p.getY(i) * f * 0.7, p.getZ(i) * f); } g.computeVertexNormals(); return g; });
/** Crumbs around a spill */
export function lumps(b, m, x, y, z, a, c, n) { const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(); for (let i = 0; i < n; i++) { const u = b.random(0, 6.28), d = 0.72 + b.random(0, 1) ** 2 * 0.62, r = b.random(0.003, 0.013); M.compose(new THREE.Vector3(x + Math.cos(u) * a * d, y + r * 0.35, z + Math.sin(u) * c * d), q.setFromEuler(e.set(0, b.random(0, 6), 0)), new THREE.Vector3(r, r, r)); b.add(m, CRUMB[i % 2], { matrix: M, shadow: false }); } }
/** Skirting of concrete at the foot of a wall */
export function foot(b, w, side, s0, s1, y0, top = 0.452) { skin(b, 'concrete', w, side, s0, s1, y0, top, 0.056, { bevel: 0.008, pad: 0.12 }); }
/** Icicles of salt under an edge */
export function drips(b, m, places, { min = 0.03, max = 0.16, r = 0.011 } = {}) { if (b.plain) return; for (const [x, y, z] of places) { const l = b.random(min, max), k = r * b.random(0.6, 1.2); b.add(m, new THREE.ConeGeometry(k, l, 5, 1, true).rotateX(Math.PI).translate(x, y - l / 2, z), { shadow: false }); } }

/** Inner skin of a wall between two heights (absolute), `out` from the wall's middle line on the side `side`, thick metres deep, around the openings */
export function skin(b, m, w, side, s0, s1, y0, y1, thick, { from = w.t / 2, pad = 0.12, ...o } = {}) { cut(w, s0, s1, y0, y1, (a, c, lo, hi) => b.along(w.axis, m, a, c, lo, hi, w.at + side * from, w.at + side * (from + thick), { shadow: false, ...o }), pad); }

/** Steel window: frame, bars in the same grid as the facade, putty, glass in all states. list collects triangles for glazing(). */
export function windowOf(b, w, [a, c, lo, hi], list, { mat = 'swGreen', gone = 0.1, shards = 0.14, broken = 0.12, putty = true } = {}) {
  const { axis, at, y } = w, wide = c - a, tall = hi - lo, cols = Math.max(3, Math.round(wide / 0.62)), rows = Math.max(2, Math.round(tall / 0.75)), Y = y + lo, F = 0.05, along = (s0, s1, y0, y1, d0, d1, m = mat, o) => b.along(axis, m, s0, s1, y0, y1, at + d0, at + d1, o), rnd = b.random;
  along(a + 0.001, c - 0.001, Y, Y + F, -0.04, 0.04); along(a + 0.001, c - 0.001, y + hi - F, y + hi, -0.04, 0.04); for (const s of [a, c - F]) along(s, s + F, Y + F, y + hi - F, -0.0385, 0.0385);
  const S = (i) => (i === 0 ? a + F : i === cols ? c - F : a + (wide * i) / cols), H = (j) => (j === 0 ? Y + F : j === rows ? y + hi - F : Y + (tall * j) / rows), t = 0.023;
  for (let i = 1; i < cols; i++) along(S(i) - t, S(i) + t, Y + F, y + hi - F, -0.031, 0.031); for (let j = 1; j < rows; j++) along(a + F, c - F, H(j) - 0.033, H(j) + 0.033, -0.0285, 0.0285);
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    const s0 = S(i) + (i ? t : 0), s1 = S(i + 1) - (i + 1 < cols ? t : 0), y0 = H(j) + (j ? 0.033 : 0), y1 = H(j + 1) - (j + 1 < rows ? 0.033 : 0), r = rnd(), state = r < gone ? 'gone' : r < gone + shards ? 'shards' : r < gone + shards + broken ? 'broken' : 'whole';
    if (!b.plain && putty) for (const [p, q, u, v] of [[s0, s1, y0, y0 + 0.012], [s0, s1, y1 - 0.012, y1], [s0, s0 + 0.012, y0 + 0.012, y1 - 0.012], [s1 - 0.012, s1, y0 + 0.012, y1 - 0.012]]) along(p, q, u, v, 0.006, 0.018, 'swPlastic', { shadow: false });
    if (state !== 'gone') pane(list, (s, h) => (axis === 'x' ? [s, h, at] : [at, h, s]), s0, s1, y0, y1, state, rnd);
  }
}
/** One mesh out of the triangles that windowOf and pane collected; no shadow, so that the sun comes in */
export function glazing(ctx, list, name, material = 'swGlass') { if (!list.length) return null; const m = new THREE.Mesh(mesh(list.flat(2)), ctx.map.material(material)); m.name = name; m.renderOrder = 2; m.matrixAutoUpdate = false; return m; }

/** Sliding gate leaf hanging on the wall beside its opening, in the frame f: middle below at the origin, looking to +z. Steel frame, upright boards, rollers above on a rail. */
export function slidingLeaf(f, w, h, { mat = 'swTeal', wood = 'swTimber', diag = 1 } = {}) {
  const k = 0.09, d = 0.05, n = Math.round((w - 2 * k) / 0.16), p = (w - 2 * k) / n; for (const s of [-1, 1]) f.box(mat, s * (w / 2 - k / 2), 0, d / 2, k, h, d, { bevel: 0.004 }); for (const y of [0, h * 0.47, h - k]) f.box(mat, 0, y, d / 2, w - 2 * k, y ? k : 0.14, d - 0.002, { bevel: 0.004 });
  for (let i = 0; i < n; i++) f.board(wood, -w / 2 + k + (i + 0.5) * p, 0.02, 0.0135, p - f.random(0.003, 0.007), h - 0.04, 0.022);
  for (const [y0, y1] of [[0.14, h * 0.47], [h * 0.47 + k, h - k]]) { const L = Math.hypot(w - 2 * k, y1 - y0), a = Math.atan2(y1 - y0, w - 2 * k) * diag; f.box(mat, 0, (y0 + y1) / 2 - 0.03, 0.037, L - 0.08, 0.06, 0.02, { rotZ: a }); }
  if (f.plain) return; f.box('swRubber', 0, -0.03, 0.02, w - 0.02, 0.035, 0.006); for (const s of [-1, 1]) for (const y of [0.07, h * 0.47 + k / 2, h - k / 2]) for (const e of [-1, 1]) f.bolt('swSteel', [s * (w / 2 - k / 2) + e * 0.02, y, d], [0, 0, 1], { r: 0.008 });
  for (const s of [-1, 1]) { const x = s * (w / 2 - 0.35); f.box('swBlack', x, h - 0.1, d + 0.004, 0.07, 0.3, 0.008, { bevel: 0.002 }); f.cyl('swBlack', [x, h + 0.16, 0.02], [x, h + 0.16, 0.05], 0.055, { seg: 18 }); f.bolt('swSteel', [x, h + 0.16, d + 0.012], [0, 0, 1], { r: 0.013 }); for (const y of [0.02, -0.06]) f.bolt('swSteel', [x, h + y, d + 0.012], [0, 0, 1], { r: 0.009 }); }
  const g = -diag * (w / 2 - 0.045); f.pipe('swSteel', [[g, h * 0.3, d], [g, h * 0.3, d + 0.055], [g, h * 0.3 + 0.24, d + 0.055], [g, h * 0.3 + 0.24, d]], 0.009, { bend: 0.02 });
}
/** Everything of a hall in one bound: one mesh per material instead of one per 30 m cell */
export function oneCell(b, x, z) { const all = new Map(); for (const [key, list] of b.batches) { const [m, , , c] = key.split('|'), k = `${m}|${Math.floor(x / 30)}|${Math.floor(z / 30)}|${c}`; all.set(k, [...(all.get(k) ?? []), ...list]); } b.batches = all; }
/** Plate cut to a shape: points [x, y] counter-clockwise, d thick around z 0 */
export function plate(b, m, points, d, { matrix, bevel = 0, ...o } = {}) { const g = new THREE.ExtrudeGeometry(new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y))), { depth: d - bevel * 2, bevelEnabled: bevel > 0 && !b.plain, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 1, curveSegments: 4 }).translate(0, 0, -d / 2 + bevel); b.add(m, g, { shadow: d > 0.02, ...o, matrix }); }
/** Frame at a place with its own axes: X = where local x points, Y = where local y points */
export function axes(b, at, X, Y) { const x = new THREE.Vector3(...X), y = new THREE.Vector3(...Y); return b.frame(new THREE.Matrix4().makeBasis(x, y, new THREE.Vector3().crossVectors(x, y)).setPosition(...at)); }
/** Lagged pipe: bandage painted over, tin bands, joints */
export function lagged(b, points, r, { mat = 'swCream', band = 'galvanised', step = 0.95, bend = r * 2.4 } = {}) {
  b.pipe(mat, points, r, { bend, seg: 20, shadow: true }); if (b.plain) return; for (let i = 1; i < points.length; i++) { const p = points[i - 1], q = points[i], d = q.map((v, k) => v - p[k]), l = Math.hypot(...d), u = d.map((v) => v / l), a = i > 1 ? bend : 0.05, e = i < points.length - 1 ? bend : 0.05, n = Math.max(1, Math.round((l - a - e) / step)); if (l - a - e < 0.1) continue; for (let k = 0; k <= n; k++) { const s = a + ((l - a - e) * k) / n; b.cyl(band, p.map((v, j) => v + u[j] * (s - 0.011)), p.map((v, j) => v + u[j] * (s + 0.011)), r + 0.0048, { seg: 20, shadow: false }); } }
}
/** Hanger: ring around a pipe and rod up to height y1 */
export function hanger(b, x, y, z, r, y1, axis = 'x', m = 'swSteel') { if (b.plain) return; const d = 0.017; b.cyl(m, axis === 'x' ? [x - d, y, z] : [x, y, z - d], axis === 'x' ? [x + d, y, z] : [x, y, z + d], r + 0.005, { seg: 18, shadow: false }); b.cyl(m, [x, y + r, z], [x, y1, z], 0.006, { shadow: false }); b.box(m, x, y + r + 0.002, z, 0.03, 0.05, 0.03, { shadow: false }); }
/** Cheaper hexagon bolts for halls with hundreds of them: head and washer without the faces nobody can see */
export function lightBolts(b) {
  if (b.plain) return; const made = new Map(), shape = (washer) => { if (made.has(washer)) return made.get(washer); const pos = [], C = (n, r, y, i) => [Math.cos((i / n) * 6.28319) * r, y, Math.sin((i / n) * 6.28319) * r], lid = (n, r, y) => { for (let i = 1; i < n - 1; i++) pos.push(...C(n, r, y, 0), ...C(n, r, y, i + 1), ...C(n, r, y, i)); }, wall = (n, r0, r1, y0, y1) => { for (let i = 0; i < n; i++) pos.push(...C(n, r0, y0, i), ...C(n, r1, y1, i), ...C(n, r0, y0, i + 1), ...C(n, r0, y0, i + 1), ...C(n, r1, y1, i), ...C(n, r1, y1, i + 1)); }; const y0 = washer ? 0.18 : 0; if (washer) { lid(9, 1.5, 0.18); wall(9, 1.5, 1.5, 0, 0.18); } wall(6, 1, 1, y0, y0 + 0.68); wall(6, 1, 0.8, y0 + 0.68, y0 + 0.8); lid(6, 0.8, y0 + 0.8); const g = mesh(pos); made.set(washer, g); return g; };
  const up = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), turn = new THREE.Quaternion(); b.bolt = (m, at, dir = [0, 1, 0], { r = 0.011, washer = true, matrix, ...o } = {}) => { q.setFromUnitVectors(up, new THREE.Vector3(...dir).normalize()); turn.setFromAxisAngle(up, b.random(0, 1)); const M = new THREE.Matrix4().compose(new THREE.Vector3(...at), q.clone().multiply(turn), new THREE.Vector3(r, r, r)); if (matrix) M.premultiply(matrix); b.add(m, shape(washer && r > 0.006), { shadow: false, ...o, matrix: M }); };
}
