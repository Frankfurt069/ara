// Small modelling kit for the far industry. Two kinds of geometry:
//   solid  triangles with uv in metres, tint, and (roughness, rust, kind, metalness)
//   strut  thin round members and cables: two triangles each, turned to the camera and widened to a pixel in the vertex shader
import * as THREE from 'three';
export const KIND = { plain: 0, ribs: 1, concrete: 2, glass: 3, plates: 4, hull: 5, lamp: 6, mark: 7 };
// Strokes in a unit square, only the letters that are used.
const FONT = { A: [[[0, 0], [0, 0.7], [0.3, 1], [0.7, 1], [1, 0.7], [1, 0]], [[0, 0.42], [1, 0.42]]], B: [[[0, 0], [0, 1], [0.8, 1], [1, 0.8], [0.8, 0.52], [0, 0.52]], [[0.8, 0.52], [1, 0.3], [0.8, 0], [0, 0]]], E: [[[1, 1], [0, 1], [0, 0], [1, 0]], [[0, 0.5], [0.8, 0.5]]], I: [[[0.5, 0], [0.5, 1]]], K: [[[0, 0], [0, 1]], [[1, 1], [0.05, 0.45]], [[0.3, 0.6], [1, 0]]], L: [[[0, 1], [0, 0], [1, 0]]], M: [[[0, 0], [0, 1], [0.5, 0.45], [1, 1], [1, 0]]], N: [[[0, 0], [0, 1], [1, 0], [1, 1]]], O: [[[0, 0.2], [0, 0.8], [0.25, 1], [0.75, 1], [1, 0.8], [1, 0.2], [0.75, 0], [0.25, 0], [0, 0.2]]], R: [[[0, 0], [0, 1], [0.8, 1], [1, 0.78], [0.8, 0.48], [0, 0.48]], [[0.5, 0.48], [1, 0]]], S: [[[1, 0.82], [0.78, 1], [0.2, 1], [0, 0.8], [0.2, 0.52], [0.8, 0.48], [1, 0.2], [0.8, 0], [0.2, 0], [0, 0.18]]], T: [[[0.5, 0], [0.5, 1]], [[0, 1], [1, 1]]], W: [[[0, 1], [0.22, 0], [0.5, 0.6], [0.78, 0], [1, 1]]], Z: [[[0, 1], [1, 1], [0, 0], [1, 0]]], 1: [[[0.2, 0.8], [0.5, 1], [0.5, 0]]], 2: [[[0, 0.8], [0.25, 1], [0.8, 1], [1, 0.75], [0, 0], [1, 0]]], 3: [[[0, 1], [1, 1], [0.45, 0.58], [1, 0.3], [0.75, 0], [0, 0.05]]], 4: [[[0.75, 0], [0.75, 1], [0, 0.3], [1, 0.3]]], 5: [[[1, 1], [0, 1], [0, 0.55], [0.75, 0.55], [1, 0.3], [0.75, 0], [0, 0]]] };
const V = (a) => (a.isVector3 ? a.clone() : new THREE.Vector3(...a)), UP = new THREE.Vector3(0, 1, 0);
const tint = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
export const M = {
  paint: (c, rust = 0.25, rough = 0.5) => ({ c, rough, rust, kind: KIND.plain, metal: 0 }), ribs: (c, rust = 0.25) => ({ c, rough: 0.55, rust, kind: KIND.ribs, metal: 0 }),
  concrete: (c = 0x9b968c, rust = 0.12) => ({ c, rough: 0.88, rust, kind: KIND.concrete, metal: 0 }), plates: (c, rust = 0.25) => ({ c, rough: 0.48, rust, kind: KIND.plates, metal: 0 }),
  hull: (c, rust = 0.3) => ({ c, rough: 0.42, rust, kind: KIND.hull, metal: 0 }), /** burning lamp; blink 0 = steady, else the phase of a slow flash */ lamp: (c = 0xffe2b0, blink = 0) => ({ c, rough: 0.4, rust: blink, kind: KIND.lamp, metal: 0 }), /** lettering and signs painted on another surface */ mark: (c = 0xe9e6dc) => ({ c, rough: 0.5, rust: 0.12, kind: KIND.mark, metal: 0 }),
  /** glow 0..1: light behind the pane */ glass: (c = 0x16242b, glow = 0) => ({ c, rough: 0.12, rust: glow, kind: KIND.glass, metal: 0 }),
  steel: (c = 0x8d9293, rust = 0.3) => ({ c, rough: 0.42, rust, kind: KIND.plain, metal: 0.8 }),
};
export class Mesher {
  constructor(name) { this.name = name; this.p = []; this.n = []; this.u = []; this.c = []; this.m = []; this.i = []; this.s = { p: [], a: [], e: [], c: [], i: [] }; this.lamps = []; this.water = []; this.t = new THREE.Matrix4(); this.stack = []; this.nm = new THREE.Matrix3(); }
  /** Runs fn in a moved and turned frame. */
  at(x, y, z, rotY, fn, rotX = 0, rotZ = 0, scale = 1) { const old = this.t; this.t = old.clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rotX, rotY, rotZ, 'YXZ')), new THREE.Vector3().setScalar(scale))); this.nm.setFromMatrix4(this.t); fn(); this.t = old; this.nm.setFromMatrix4(old); return this; }
  vert(p, n, u, v, mat) { const q = V(p).applyMatrix4(this.t), m = V(n).applyMatrix3(this.nm).normalize(), c = tint(mat.c); this.p.push(q.x, q.y, q.z); this.n.push(m.x, m.y, m.z); this.u.push(u, v); this.c.push(...c); this.m.push(mat.rough, mat.rust, mat.kind / 8, mat.metal); return this.p.length / 3 - 1; }
  /** Glow seen from afar: colour, size in metres, blink phase (0 = steady). */
  glow(x, y, z, color = 0xffdca6, size = 1.6, blink = 0) { const q = new THREE.Vector3(x, y, z).applyMatrix4(this.t), c = tint(color); this.lamps.push([q.x, q.y, q.z, size, ...c, blink].map((v) => Math.round(v * 1000) / 1000)); return this; }
  /** Block letters on a wall. o = lower left corner, r = unit vector to the right, n = towards the viewer. */
  text(str, o, r, h, mat, { w = h * 0.62, gap = h * 0.26, t = h * 0.17 } = {}) {
    const O = V(o), R = V(r); let x = 0; for (const ch of str) { for (const line of FONT[ch] ?? []) for (let i = 0; i < line.length - 1; i++) { const [a, b] = [line[i], line[i + 1]].map(([u, v]) => [u * (w - t) + t / 2, v * (h - t) + t / 2]), l = Math.hypot(b[0] - a[0], b[1] - a[1]), d = [(b[0] - a[0]) / l * t / 2, (b[1] - a[1]) / l * t / 2], pt = (u, v) => O.clone().addScaledVector(R, x + u).setY(O.y + v); this.quad(pt(a[0] - d[0] + d[1], a[1] - d[1] - d[0]), pt(b[0] + d[0] + d[1], b[1] + d[1] - d[0]), pt(b[0] + d[0] - d[1], b[1] + d[1] + d[0]), pt(a[0] - d[0] - d[1], a[1] - d[1] + d[0]), mat); } x += w + gap; } return x - gap;
  }
  /** Flat patch a-b-c-d (counter-clockwise from outside), divided so baked occlusion has vertices to live on. */
  quad(a, b, c, d, mat, su = 1, sv = 1, uv0 = [0, 0]) {
    [a, b, c, d] = [a, b, c, d].map(V); const n = b.clone().sub(a).cross(d.clone().sub(a)); if (n.lengthSq() < 1e-9) n.copy(c).sub(a).cross(d.clone().sub(b)); n.normalize(); const L = Math.max(b.distanceTo(a), c.distanceTo(d)), H = Math.max(d.distanceTo(a), c.distanceTo(b)), id = [];
    for (let j = 0; j <= sv; j++) for (let i = 0; i <= su; i++) { const s = i / su, t = j / sv; id.push(this.vert(a.clone().lerp(b, s).lerp(d.clone().lerp(c, s), t), n, uv0[0] + s * L, uv0[1] + t * H, mat)); }
    for (let j = 0; j < sv; j++) for (let i = 0; i < su; i++) { const k = j * (su + 1) + i; this.i.push(id[k], id[k + 1], id[k + su + 2], id[k], id[k + su + 2], id[k + su + 1]); } return this;
  }
  /** Box standing on y. skip: string of faces to leave out from "xXyYzZ" (capital = positive side). div: edge length of the subdivision. */
  box(x, y, z, w, h, d, mat, { skip = 'y', div = 1e9, top } = {}) {
    const a = x - w / 2, b = x + w / 2, e = y + h, f = z - d / 2, g = z + d / 2, n = (l) => Math.max(1, Math.min(24, Math.round(l / div))), W = n(w), H = n(h), D = n(d);
    if (!skip.includes('Z')) this.quad([a, y, g], [b, y, g], [b, e, g], [a, e, g], mat, W, H, [a, y]); if (!skip.includes('z')) this.quad([b, y, f], [a, y, f], [a, e, f], [b, e, f], mat, W, H, [a, y]);
    if (!skip.includes('X')) this.quad([b, y, g], [b, y, f], [b, e, f], [b, e, g], mat, D, H, [f, y]); if (!skip.includes('x')) this.quad([a, y, f], [a, y, g], [a, e, g], [a, e, f], mat, D, H, [f, y]);
    if (!skip.includes('Y')) this.quad([a, e, g], [b, e, g], [b, e, f], [a, e, f], top ?? mat, W, D); if (!skip.includes('y')) this.quad([a, y, f], [b, y, f], [b, y, g], [a, y, g], mat, W, D); return this;
  }
  /** Square beam between two points. */
  beam(a, b, w, h, mat, div = 1e9) {
    a = V(a); b = V(b); const z = b.clone().sub(a), L = z.length(); z.normalize(); const x = Math.abs(z.y) > 0.98 ? new THREE.Vector3(1, 0, 0) : UP.clone().cross(z).normalize(), y = z.clone().cross(x), m = new THREE.Matrix4().makeBasis(x, y, z).setPosition(a), old = this.t;
    this.t = old.clone().multiply(m); this.nm.setFromMatrix4(this.t); this.box(0, -h / 2, L / 2, w, h, L, mat, { skip: '', div }); this.t = old; this.nm.setFromMatrix4(old); return this;
  }
  /** Turned body from [radius, height] points; smooth unless the profile repeats a point. */
  lathe(x, y, z, profile, seg, mat, { from = 0, to = Math.PI * 2, mats } = {}) {
    let run = 0; for (let k = 0; k < profile.length - 1; k++) {
      const [r0, y0] = profile[k], [r1, y1] = profile[k + 1], len = Math.hypot(r1 - r0, y1 - y0); if (len < 1e-6) continue; const mt = mats?.[k] ?? mat;
      const slope = (i) => { const q = profile[i], w = profile[i + 1]; if (!q || !w) return null; const l = Math.hypot(w[0] - q[0], w[1] - q[1]); return l < 1e-6 ? null : [(w[1] - q[1]) / l, -(w[0] - q[0]) / l]; }, s = slope(k), mixN = (o) => { if (!o || o[0] * s[0] + o[1] * s[1] < 0.75) return s; const l = Math.hypot(s[0] + o[0], s[1] + o[1]); return [(s[0] + o[0]) / l, (s[1] + o[1]) / l]; }, n0 = mixN(slope(k - 1)), n1 = mixN(slope(k + 1)), id = [], R = Math.max(r0, r1);
      for (let i = 0; i <= seg; i++) { const a = from + (to - from) * i / seg, c = Math.cos(a), q = Math.sin(a); id.push([this.vert([x + c * r0, y + y0, z + q * r0], [c * n0[0], n0[1], q * n0[0]], (i / seg) * (to - from) * R, run, mt), this.vert([x + c * r1, y + y1, z + q * r1], [c * n1[0], n1[1], q * n1[0]], (i / seg) * (to - from) * R, run + len, mt)]); }
      for (let i = 0; i < seg; i++) { const [a0, a1] = id[i], [b0, b1] = id[i + 1]; if (r0 > 1e-4) this.i.push(a0, b1, b0); if (r1 > 1e-4) this.i.push(a0, a1, b1); } run += len;
    } return this;
  }
  cyl(x, y, z, r, h, mat, { r1 = r, seg = 16, cap = true, capMat, div = 1 } = {}) { const pr = []; for (let i = 0; i <= div; i++) pr.push([r + (r1 - r) * i / div, h * i / div]); this.lathe(x, y, z, pr, seg, mat); if (cap) this.lathe(x, y, z, [[r1, h], [0, h]], seg, capMat ?? mat); return this; }
  /** Round pipe along points with real corners. */
  pipe(points, r, mat, seg = 7) {
    const P = points.map(V), T = P.map((p, i) => (P[i + 1] ?? p).clone().sub(P[i - 1] ?? p).normalize()); let side = Math.abs(T[0].y) > 0.9 ? new THREE.Vector3(1, 0, 0) : UP.clone().cross(T[0]).normalize(), run = 0; const rings = [];
    P.forEach((p, i) => { side.addScaledVector(T[i], -side.dot(T[i])).normalize(); const o = T[i].clone().cross(side), d = i ? p.clone().sub(P[i - 1]).normalize() : T[i], k = 1 / Math.max(0.5, Math.abs(d.dot(T[i]))); if (i) run += p.distanceTo(P[i - 1]); const ring = []; for (let j = 0; j <= seg; j++) { const a = (j / seg) * Math.PI * 2, n = side.clone().multiplyScalar(Math.cos(a)).addScaledVector(o, Math.sin(a)); ring.push(this.vert(p.clone().addScaledVector(n, r * k), n, a * r, run, mat)); } rings.push(ring); });
    for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < seg; j++) this.i.push(rings[i][j], rings[i][j + 1], rings[i + 1][j + 1], rings[i][j], rings[i + 1][j + 1], rings[i + 1][j]); return this;
  }
  /** Skin over cross sections (equal point counts). Normals are smoothed along both directions. mat may depend on the row. */
  loft(sections, mat, { closed = false, rowMat, flip = false } = {}) {
    const S = sections.map((s) => s.map(V)), R = S.length, C = S[0].length, N = S.map((s) => s.map(() => new THREE.Vector3())), f = flip ? -1 : 1;
    for (let i = 0; i < R - 1; i++) for (let j = 0; j < C - (closed ? 0 : 1); j++) { const k = (j + 1) % C, a = S[i][j], b = S[i + 1][j], c = S[i + 1][k], d = S[i][k], n = c.clone().sub(a).cross(d.clone().sub(b)).multiplyScalar(f); for (const [q, w] of [[i, j], [i + 1, j], [i + 1, k], [i, k]]) N[q][w].add(n); }
    // Rows get their own vertices when the material changes there, so paint lines stay sharp.
    for (let j = 0; j < C - (closed ? 0 : 1); j++) { const k = (j + 1) % C, mt = rowMat?.(j) ?? mat, id = []; let run = 0; for (let i = 0; i < R; i++) { if (i) run += S[i][j].distanceTo(S[i - 1][j]); id.push([this.vert(S[i][j], N[i][j], run, S[i][j].y, mt), this.vert(S[i][k], N[i][k], run, S[i][k].y, mt)]); } for (let i = 0; i < R - 1; i++) { const [a, d] = id[i], [b, c] = id[i + 1]; flip ? this.i.push(a, c, b, a, d, c) : this.i.push(a, b, c, a, c, d); } } return this;
  }
  /** Thin round member. */
  strut(a, b, r = 0.12, color = 0x8a8f90, rough = 0.6) {
    const P = V(a).applyMatrix4(this.t), Q = V(b).applyMatrix4(this.t), d = Q.clone().sub(P).normalize(), c = tint(color), s = this.s, k = s.p.length / 3; if (!(P.distanceTo(Q) > 1e-3)) return this;
    for (const [e, side] of [[P, -1], [P, 1], [Q, 1], [Q, -1]]) { s.p.push(e.x, e.y, e.z); s.a.push(d.x, d.y, d.z); s.e.push(side, r, rough); s.c.push(...c); } s.i.push(k, k + 1, k + 2, k, k + 2, k + 3); return this;
  }
  line(points, r, color, rough) { for (let i = 0; i < points.length - 1; i++) this.strut(points[i], points[i + 1], r, color, rough); return this; }
  /** Handrail with posts and a middle rail. */
  rail(points, color = 0xb9b7ac, h = 1.1, step = 2.5) { for (let i = 0; i < points.length - 1; i++) { const a = V(points[i]), b = V(points[i + 1]), n = Math.max(1, Math.round(a.distanceTo(b) / step)); for (const y of [h, h / 2]) this.strut(a.clone().setY(a.y + y), b.clone().setY(b.y + y), 0.03, color); for (let k = 0; k <= n; k++) { const p = a.clone().lerp(b, k / n); this.strut(p, p.clone().setY(p.y + h), 0.035, color); } } return this; }
  ladder(x, y0, y1, z, ox, oz, color = 0xb9b7ac) { const l = Math.hypot(ox, oz), tx = -oz / l * 0.3, tz = ox / l * 0.3; for (const s of [-1, 1]) this.strut([x + tx * s, y0, z + tz * s], [x + tx * s, y1, z + tz * s], 0.035, color); for (let y = y0 + 3; y < y1; y += 1.4) { for (const s of [-1, 1]) this.strut([x + tx * s * 1.3, y, z + tz * s * 1.3], [x + ox / l * 0.7, y, z + oz / l * 0.7], 0.025, color); } return this; }
  /** Four-legged lattice between two square or rectangular sections. s0, s1 = half sizes [x, z]. */
  lattice(y0, y1, s0, s1, panels, leg, brace, color, { x0 = 0, z0 = 0, x1 = 0, z1 = 0, rings = true, cross = true } = {}) {
    const C = [[-1, -1], [1, -1], [1, 1], [-1, 1]], at = (t, [cx, cz]) => [x0 + (x1 - x0) * t + cx * (s0[0] + (s1[0] - s0[0]) * t), y0 + (y1 - y0) * t, z0 + (z1 - z0) * t + cz * (s0[1] + (s1[1] - s0[1]) * t)];
    for (const c of C) this.strut(at(0, c), at(1, c), leg, color); const w = (t) => s0[0] + (s1[0] - s0[0]) * t; let t = 0; const step = []; for (let i = 0; i < panels; i++) step.push(Math.max(0.25, w((i + 0.5) / panels) / Math.max(s0[0], s1[0]))); const sum = step.reduce((a, b) => a + b, 0);
    for (let i = 0; i < panels; i++) { const u = i === panels - 1 ? 1 : t + step[i] / sum; for (let k = 0; k < 4; k++) { const a = C[k], b = C[(k + 1) % 4]; if (cross) { this.strut(at(t, a), at(u, b), brace, color); this.strut(at(t, b), at(u, a), brace, color); } else (i + k) % 2 ? this.strut(at(t, a), at(u, b), brace, color) : this.strut(at(t, b), at(u, a), brace, color); if (rings) this.strut(at(u, a), at(u, b), brace, color); } t = u; } return this;
  }
  /** Horizontal box truss from a to b, w wide and h high (a and b on the bottom centre line). */
  truss(a, b, w, h, panels, chord, brace, color) {
    a = V(a); b = V(b); const d = b.clone().sub(a).normalize(), x = UP.clone().cross(d).normalize().multiplyScalar(w / 2), y = new THREE.Vector3(0, h, 0), at = (t, s, u) => a.clone().lerp(b, t).addScaledVector(x, s).addScaledVector(y, u);
    for (const s of [-1, 1]) for (const u of [0, 1]) this.strut(at(0, s, u), at(1, s, u), chord, color);
    for (let i = 0; i <= panels; i++) { const t = i / panels, v = (i + 1) / panels; for (const s of [-1, 1]) { this.strut(at(t, s, 0), at(t, s, 1), brace, color); if (i < panels) i % 2 ? this.strut(at(t, s, 0), at(v, s, 1), brace, color) : this.strut(at(t, s, 1), at(v, s, 0), brace, color); } for (const u of [0, 1]) { this.strut(at(t, -1, u), at(t, 1, u), brace, color); if (i < panels) this.strut(at(t, i % 2 ? -1 : 1, u), at(v, i % 2 ? 1 : -1, u), brace, color); } } return this;
  }
  get tris() { return this.i.length / 3; } get struts() { return this.s.i.length / 6; }
}
export const rng = (seed) => { let s = seed | 0; return (a = 0, b = 1) => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return a + ((t ^ (t >>> 14)) >>> 0) / 4294967296 * (b - a); }; };
