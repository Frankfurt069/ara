// Geometry helpers for tools/vista/rooftops/build.mjs: one vertex format for everything, so all roofs share one material.
import * as THREE from 'three';
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const M = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), Array.isArray(s) ? V(...s) : V(s, s, s));
export const rng = (seed) => { let s = [...String(seed)].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261); const f = (a = 0, b = 1) => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return a + (((t ^ (t >>> 14)) >>> 0) / 4294967296) * (b - a); }; f.pick = (l) => l[Math.floor(f() * l.length)]; f.chance = (p) => f() < p; return f; };
const lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
/** Material: layer of the texture arrays, metres per tile, tint as display colour, metalness, roughness factor, cell of a 2x2 layer. */
export const mat = (layer, tile, hex = 0xffffff, { metal = 0, rough = 1, cell = -1, gain = 1 } = {}) => ({ layer, tile, metal, rough, cell, c: [16, 8, 0].map((b) => Math.min(1, lin(((hex >> b) & 255) / 255) * gain)) });
export const tint = (m, k) => ({ ...m, c: m.c.map((v) => Math.min(1, v * k)) });

export class Sink {
  constructor(name) { this.name = name; this.v = []; this.i = []; this.map = new Map(); this.m = new THREE.Matrix4(); this.stack = []; this.n = new THREE.Matrix3(); this.flip = false; }
  push(m) { this.stack.push(this.m.clone()); this.m.multiply(m); return this.#set(); }
  pop() { this.m = this.stack.pop(); return this.#set(); }
  at(m, f) { this.push(m); f(); this.pop(); }
  #set() { this.n.getNormalMatrix(this.m); this.flip = this.m.determinant() < 0; return this; }
  get tris() { return this.i.length / 3; }
  vert(p, n, u, v, t, sway = 0) {
    const a = p.clone().applyMatrix4(this.m), b = n.clone().applyMatrix3(this.n).normalize(); if (t.cell >= 0) { u = ((t.cell % 2) + Math.min(0.996, Math.max(0.004, u))) / 2; v = ((t.cell >> 1) + Math.min(0.996, Math.max(0.004, v))) / 2; }
    const r = [a.x, a.y, a.z, b.x, b.y, b.z, u, v, ...t.c, t.layer, t.metal, t.rough, sway], k = r.map((x, i) => Math.round(x * (i < 3 ? 2000 : i < 6 ? 100 : 1000))).join(); let id = this.map.get(k);
    if (id === undefined) { id = this.v.length; this.v.push(r); this.map.set(k, id); } return id;
  }
  tri(a, b, c) { if (a === b || b === c || a === c) return; this.flip ? this.i.push(a, c, b) : this.i.push(a, b, c); }
  /** Quad a b c d, counter-clockwise from the front. Texture runs a->b and d->a in metres; grid splits it for baked occlusion. */
  quad(a, b, c, d, t, { grid = 0, uv, both = false, sway, off = [0, 0] } = {}) {
    const n = b.clone().sub(a).cross(d.clone().sub(a)); if (n.lengthSq() < 1e-12) n.copy(c).sub(a).cross(d.clone().sub(a)); n.normalize(); const W = a.distanceTo(b), H = a.distanceTo(d), nx = grid ? Math.max(1, Math.min(40, Math.round(W / grid))) : 1, ny = grid ? Math.max(1, Math.min(24, Math.round(H / grid))) : 1, T = t.tile || 1;
    const [u0, v0, u1, v1] = uv ?? (t.cell >= 0 ? [0, 1, 1, 0] : [off[0], off[1] + H / T, off[0] + W / T, off[1]]), id = [];
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const x = i / nx, y = j / ny, p = a.clone().lerp(b, x).lerp(d.clone().lerp(c, x), y); id.push([p, u0 + (u1 - u0) * x, v0 + (v1 - v0) * y, sway ? sway(x, y) : 0]); }
    for (const s of both ? [1, -1] : [1]) { const N = n.clone().multiplyScalar(s), k = id.map(([p, u, v, w]) => this.vert(p, N, u, v, t, w)); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const o = j * (nx + 1) + i, q = [k[o], k[o + 1], k[o + nx + 2], k[o + nx + 1]]; if (s < 0) q.reverse(); this.tri(q[0], q[1], q[2]); this.tri(q[0], q[2], q[3]); } }
  }
  /** Box standing on the origin of the current matrix. faces: which sides to draw; c: chamfer that catches light. */
  box(w, h, d, t, { faces = 'xXYzZ', c = 0, grid = 0, x = 0, y = 0, z = 0, topMat } = {}) {
    const a = x - w / 2, b = x + w / 2, e = y, f = y + h, g = z - d / 2, k = z + d / 2, o = { grid, off: [((x * 7.3 + z * 3.1) % 1 + 1) % 1, ((y * 1.7 + x) % 1 + 1) % 1] }, tm = topMat ?? t;
    if (c <= 0) { if (faces.includes('Z')) this.quad(V(a, e, k), V(b, e, k), V(b, f, k), V(a, f, k), t, o); if (faces.includes('z')) this.quad(V(b, e, g), V(a, e, g), V(a, f, g), V(b, f, g), t, o); if (faces.includes('X')) this.quad(V(b, e, k), V(b, e, g), V(b, f, g), V(b, f, k), t, o); if (faces.includes('x')) this.quad(V(a, e, g), V(a, e, k), V(a, f, k), V(a, f, g), t, o); if (faces.includes('Y')) this.quad(V(a, f, k), V(b, f, k), V(b, f, g), V(a, f, g), tm, o); if (faces.includes('y')) this.quad(V(a, e, g), V(b, e, g), V(b, e, k), V(a, e, k), t, o); return; }
    const A = a + c, B = b - c, F = f - c, G = g + c, K = k - c; this.quad(V(A, e, k), V(B, e, k), V(B, F, k), V(A, F, k), t, o); if (faces.includes('z')) this.quad(V(B, e, g), V(A, e, g), V(A, F, g), V(B, F, g), t, o); if (faces.includes('X')) this.quad(V(b, e, K), V(b, e, G), V(b, F, G), V(b, F, K), t, o); if (faces.includes('x')) this.quad(V(a, e, G), V(a, e, K), V(a, F, K), V(a, F, G), t, o); this.quad(V(A, f, K), V(B, f, K), V(B, f, G), V(A, f, G), tm, o); if (faces.includes('y')) this.quad(V(a, e, g), V(b, e, g), V(b, e, k), V(a, e, k), t, o);
    this.quad(V(A, F, k), V(B, F, k), V(B, f, K), V(A, f, K), t); this.quad(V(B, F, g), V(A, F, g), V(A, f, G), V(B, f, G), t); this.quad(V(b, F, K), V(b, F, G), V(B, f, G), V(B, f, K), t); this.quad(V(a, F, G), V(a, F, K), V(A, f, K), V(A, f, G), t);
    this.quad(V(B, e, k), V(b, e, K), V(b, F, K), V(B, F, k), t); this.quad(V(a, e, K), V(A, e, k), V(A, F, k), V(a, F, K), t); this.quad(V(b, e, G), V(B, e, g), V(B, F, g), V(b, F, G), t); this.quad(V(A, e, g), V(a, e, G), V(a, F, G), V(A, F, g), t);
    for (const [p, q, r] of [[V(B, F, k), V(b, F, K), V(B, f, K)], [V(a, F, K), V(A, F, k), V(A, f, K)], [V(b, F, G), V(B, F, g), V(B, f, G)], [V(A, F, g), V(a, F, G), V(A, f, G)]]) { const n = q.clone().sub(p).cross(r.clone().sub(p)).normalize(), i = [p, q, r].map((s) => this.vert(s, n, 0, 0, t)); this.tri(...i); }
  }
  /** Tube from a to b. */
  cyl(a, b, r, t, { seg = 8, r1 = r, caps = false, sway, thin = false } = {}) {
    a = Array.isArray(a) ? V(...a) : a; b = Array.isArray(b) ? V(...b) : b; const d = b.clone().sub(a), L = d.length(); if (L < 1e-5) return; if (r <= 0.028 && r1 === r && (L > 0.7 || thin)) t = { ...t, layer: t.layer + 32 * Math.min(7, Math.max(1, Math.round(r / 0.004))) }; // long thin rods carry their radius, see VERTEX_BODY in rooftops.js
    const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()), T = t.tile || 1, k = [], nr = Math.max(1, Math.round((Math.PI * 2 * r) / T)), sl = (r - r1) / L;
    for (let i = 0; i <= seg; i++) { const w = (i / seg) * Math.PI * 2, c = Math.cos(w), s = Math.sin(w), n = V(c, sl, s).normalize().applyQuaternion(q); k.push([this.vert(V(c * r, 0, s * r).applyQuaternion(q).add(a), n, (i / seg) * nr, L / T, t, sway?.[0]), this.vert(V(c * r1, 0, s * r1).applyQuaternion(q).add(b), n, (i / seg) * nr, 0, t, sway?.[1])]); }
    for (let i = 0; i < seg; i++) { this.tri(k[i][0], k[i][1], k[i + 1][1]); this.tri(k[i][0], k[i + 1][1], k[i + 1][0]); }
    if (caps) for (const [o, R, up] of [[b, r1, 1]]) { const n = d.clone().multiplyScalar(up), c = this.vert(o, n, 0.5, 0.5, t), e = []; for (let i = 0; i <= seg; i++) { const w = (i / seg) * Math.PI * 2; e.push(this.vert(V(Math.cos(w) * R, 0, Math.sin(w) * R).applyQuaternion(q).add(o), n, 0.5 + Math.cos(w) * R / T, 0.5 + Math.sin(w) * R / T, t)); } for (let i = 0; i < seg; i++) this.tri(c, e[i + 1], e[i]); }
  }
  pipe(points, r, t, o = {}) { for (let i = 1; i < points.length; i++) this.cyl(points[i - 1], points[i], r, t, o); }
  /** Profile [[radius, y], ...] turned around y. Sharp edges where the profile bends more than about 35 degrees. */
  lathe(p, t, { seg = 14, both = false } = {}) {
    const T = t.tile || 1; let v = 0; for (let j = 1; j < p.length; j++) { const [r0, y0] = p[j - 1], [r1, y1] = p[j], L = Math.hypot(r1 - r0, y1 - y0); if (L < 1e-6) continue;
      const nrm = (i) => { const f = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; }, own = f(p[j - 1], p[j]), o = p[i === 0 ? j - 2 : j + 1]; if (!o) return own; const q = i === 0 ? f(o, p[j - 1]) : f(p[j], o); if (q[0] * own[0] + q[1] * own[1] < 0.82) return own; const s = [q[0] + own[0], q[1] + own[1]], l = Math.hypot(...s); return [s[0] / l, s[1] / l]; }, n0 = nrm(0), n1 = nrm(1), nr = Math.max(1, Math.round((Math.PI * 2 * Math.max(r0, r1)) / T));
      for (const s of both ? [1, -1] : [1]) { const k = []; for (let i = 0; i <= seg; i++) { const w = (i / seg) * Math.PI * 2, c = Math.cos(w), z = Math.sin(w); k.push([this.vert(V(c * r0, y0, z * r0), V(c * n0[0], n0[1], z * n0[0]).multiplyScalar(s), (i / seg) * nr, -v / T, t), this.vert(V(c * r1, y1, z * r1), V(c * n1[0], n1[1], z * n1[0]).multiplyScalar(s), (i / seg) * nr, -(v + L) / T, t)]); }
        for (let i = 0; i < seg; i++) for (const q of [[k[i][0], k[i][1], k[i + 1][1]], [k[i][0], k[i + 1][1], k[i + 1][0]]]) { if (s < 0) q.reverse(); this.tri(...q); } } v += L; }
  }
  /** A simplified scan. */
  mesh(g, t) { const k = g.map(({ pos, nrm, uv, idx, cell, layer }) => { const m = { ...t, layer, cell, tile: 1 }, id = []; for (let i = 0; i < pos.length / 3; i++) id.push(this.vert(V(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]), V(nrm[i * 3], nrm[i * 3 + 1], nrm[i * 3 + 2]), uv[i * 2], uv[i * 2 + 1], m)); for (let i = 0; i < idx.length; i += 3) this.tri(id[idx[i]], id[idx[i + 1]], id[idx[i + 2]]); }); return k; }
}
