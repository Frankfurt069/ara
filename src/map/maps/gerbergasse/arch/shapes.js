// The pieces that all old houses are made of: beams and stones with chamfered edges, mouldings, wall skins with openings. Everything is placed in the frame of a front:
// u along the wall to the right, v up, w out of the wall. Wood grain runs along the longest side of a piece, every piece cuts the picture at another place.
import * as THREE from 'three';
import { pose } from '../../../builder.js';
export const mid = (a, b) => (a + b) / 2, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const TILE = 3.5; // the builder's metre for own materials
let seed = 1; export const reseed = (n) => { seed = (n * 7919 + 13) >>> 0; }; export const rnd = (a = 0, b = 1) => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return a + (seed / 4294967296) * (b - a); };
/** A little lighter or darker, so that no two pieces are the same. */
export const vary = (t = [1, 1, 1], k = 0.16) => { const f = 1 + rnd(-k, k), h = rnd(-0.03, 0.03); return [t[0] * f * (1 + h), t[1] * f, t[2] * f * (1 - h), t[3] ?? 0]; };

const geometry = (pos, nor, uv) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); return g; };
export class Mesher { // triangles with their own normals and picture coordinates (metres)
  pos = []; nor = []; uv = [];
  tri(a, b, c, na, nb, nc, ua, ub, uc) { this.pos.push(...a, ...b, ...c); this.nor.push(...na, ...nb, ...nc); this.uv.push(ua[0] / TILE, ua[1] / TILE, ub[0] / TILE, ub[1] / TILE, uc[0] / TILE, uc[1] / TILE); }
  /** Corners against the clock, seen from outside. */
  quad(a, b, c, d, n, uvs) { const N = Array.isArray(n[0]) ? n : [n, n, n, n]; this.tri(a, b, c, N[0], N[1], N[2], uvs[0], uvs[1], uvs[2]); this.tri(a, c, d, N[0], N[2], N[3], uvs[0], uvs[2], uvs[3]); }
  build() { return geometry(this.pos, this.nor, this.uv); }
}

/** A block w x h x d around its centre with chamfered edges and soft normals: 44 triangles, 12 without a chamfer. open: leaves out the side against the wall (-z). */
export function block(w, h, d, c = 0.012, open = false, thin = 0) { // thin: phone, edges narrower than this are left out
  const ou = rnd(0, 9), ov = rnd(0, 9), g = chamfered(w, h, d, Math.min(c, w / 3, h / 3, d / 3), open, ou, ov, thin); if (c > 0.0015 || Math.min(w, h, d) < THIN) g.userData.lo = () => chamfered(w, h, d, 0, open, ou, ov, THIN); return g; // lo: the same block for the far view (blockout/materials.js), without its thin edges
}
const THIN = 0.027;
function chamfered(w, h, d, c, open, ou, ov, lite = 0) {
  const H = [w / 2, h / 2, d / 2], pos = [], nor = [], uv = [], long = w >= h && w >= d ? 0 : h >= d ? 1 : 2;
  const corner = (s, axis) => [0, 1, 2].map((k) => s[k] * (H[k] - (k === axis ? 0 : c))), unit = (s, axis) => [0, 1, 2].map((k) => (k === axis ? s[k] : 0));
  const map = (p, axis) => { const o = [0, 1, 2].filter((k) => k !== axis), v = o.includes(long) ? long : o[1], u = o.find((k) => k !== v); return [(p[u] + ou + axis * 0.37) / TILE, (p[v] + ov) / TILE]; };
  const face = (list, axisUv) => { // list of [sign, axis]; the winding is chosen so that the face looks outwards
    const P = list.map(([s, a]) => corner(s, a)), N = list.map(([s, a]) => unit(s, a)); if (open && list.every(([s, a]) => a === 2 && s[2] < 0)) return;
    const e = [0, 1, 2].map((k) => P[1][k] - P[0][k]), f = [0, 1, 2].map((k) => P[2][k] - P[0][k]), x = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], out = x[0] * (N[0][0] + N[1][0] + N[2][0]) + x[1] * (N[0][1] + N[1][1] + N[2][1]) + x[2] * (N[0][2] + N[1][2] + N[2][2]);
    const order = P.length === 3 ? (out > 0 ? [0, 1, 2] : [0, 2, 1]) : out > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]; for (const i of order) { pos.push(...P[i]); nor.push(...N[i]); uv.push(...map(P[i], axisUv)); }
  };
  for (let a = 0; a < 3; a++) for (const s of [-1, 1]) { const [p, q] = [0, 1, 2].filter((k) => k !== a); if (2 * Math.min(H[p], H[q]) < lite) continue; const S = (x, y) => { const r = [0, 0, 0]; r[a] = s; r[p] = x; r[q] = y; return r; }; face([[S(-1, -1), a], [S(1, -1), a], [S(1, 1), a], [S(-1, 1), a]], a); }
  if (c > 0.0015) {
    for (let e = 0; e < 3; e++) { const [p, q] = [0, 1, 2].filter((k) => k !== e); for (const x of [-1, 1]) for (const y of [-1, 1]) { const S = (z) => { const r = [0, 0, 0]; r[e] = z; r[p] = x; r[q] = y; return r; }; if (open && ((p === 2 && x < 0) || (q === 2 && y < 0))) continue; face([[S(-1), p], [S(1), p], [S(1), q], [S(-1), q]], p); } }
    for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of open ? [1] : [-1, 1]) face([[[x, y, z], 0], [[x, y, z], 1], [[x, y, z], 2]], 0);
  }
  return geometry(pos, nor, uv);
}

/**
 * The tool of one front. m: the matrix of its frame. plain: phone, square edges and fewer pieces.
 * square(): the same frame without chamfers, for small parts that nobody comes close to.
 * put(material, u, v, w, du, dv, dw, { c chamfer, tint, k variation, rz, ry, rx turn around the own centre })   (u, v, w) = middle, lower edge, back
 */
export function frame(b, m, plain = false, square = false) {
  const add = (mat, g, o = {}) => b.add(mat, g, { collide: false, uv: false, ...o, matrix: o.at ? m.clone().multiply(o.at) : m });
  // Nobody comes close to what lies above 3.9 m: no chamfers there.
  const put = (mat, u, v, w, du, dv, dw, { c = 0.012, tint, k = 0.14, rx = 0, ry = 0, rz = 0, open = true, shadow = true } = {}) => add(mat, block(du, dv, dw, plain || square || m.elements[13] + v > 3.9 ? 0 : c, open && !rx && !ry, plain ? 0.05 : 0), { at: pose(u, v + dv / 2, w + dw / 2, rx, ry, rz), tint: vary(tint, k), shadow });
  /** A beam between two points of the front, lying on it. */
  const beam = (mat, [u0, v0], [u1, v1], w, wide, dw, o = {}) => { const L = Math.hypot(u1 - u0, v1 - v0); return put(mat, mid(u0, u1), mid(v0, v1) - L / 2, w, wide, L, dw, { ...o, rz: Math.atan2(-(u1 - u0), v1 - v0) }); };
  /** A profile [[w, v], ...] from the lower edge outwards and up, pulled along u. mitre: how far each end grows with w, 1 where the moulding turns around a corner of the house. */
  const moulding = (mat, u0, u1, v, profile, { tint, mitre = [0, 0], shadow = true, paint } = {}) => {
    const q = new Mesher(), wood = /timber|paint|planks/.test(mat); let run = rnd(0, 5); const off = rnd(0, 5);
    const nn = profile.slice(1).map(([w, y], i) => { const [w0, y0] = profile[i], L = Math.hypot(w - w0, y - y0) || 1; return [0, -(w - w0) / L, (y - y0) / L]; }), blend = (i, j) => { const a = nn[i], c = nn[j]; if (!c || a[1] * c[1] + a[2] * c[2] < 0.7) return a; const s = [0, a[1] + c[1], a[2] + c[2]], L = Math.hypot(s[1], s[2]) || 1; return [0, s[1] / L, s[2] / L]; };
    for (let i = 0; i < profile.length - 1; i++) { const [w0, y0] = profile[i], [w1, y1] = profile[i + 1], a = u0 - mitre[0] * w0, e = u1 + mitre[1] * w0, a1 = u0 - mitre[0] * w1, e1 = u1 + mitre[1] * w1, L = Math.hypot(w1 - w0, y1 - y0), nA = blend(i, i - 1), nB = blend(i, i + 1); q.quad([a, v + y0, w0], [e, v + y0, w0], [e1, v + y1, w1], [a1, v + y1, w1], [nA, nA, nB, nB], wood ? [[run, a + off], [run, e + off], [run + L, e1 + off], [run + L, a1 + off]] : [[a + off, run], [e + off, run], [e1 + off, run + L], [a1 + off, run + L]]); run += L; }
    if (!plain) for (const [k, u, s] of [[0, u0, -1], [1, u1, 1]]) if (!mitre[k]) { const shape = THREE.ShapeUtils.triangulateShape(profile.map(([w, y]) => new THREE.Vector2(w, y)), []); for (const t of shape) { const T = t.map((i) => profile[i]), area = (T[1][0] - T[0][0]) * (T[2][1] - T[0][1]) - (T[2][0] - T[0][0]) * (T[1][1] - T[0][1]), L = area * s < 0 ? T : [T[0], T[2], T[1]], n = [s, 0, 0]; q.tri(...L.map(([w, y]) => [u, v + y, w]), n, n, n, ...L); } }
    return add(mat, q.build(), { tint, shadow, paint });
  };
  /** The plastered or brick face of a wall with holes [{ a, c, lo, hi, deep, foot }]. foot: a door on the ground, no reveal below. Holes get reveals. dirt(u, v) -> 0..1, shade(u, v) -> 0..1, world-true picture. */
  const skin = (mat, { u0, u1, v0, v1, w = 0, holes = [], tint = [1, 1, 1], dirt = () => 0, shade = () => 1, cutsV = [], cutsU = [], flip = false, back = null, uv = true }) => {
    const list = holes.filter((h) => h.c > u0 && h.a < u1), cut = (lo, hi, more) => [...new Set([lo, hi, ...more.filter((x) => x > lo + 0.01 && x < hi - 0.01)].map((x) => +x.toFixed(4)))].sort((x, y) => x - y);
    const U = cut(u0, u1, [...list.flatMap((h) => [h.a, h.c]), ...cutsU]), V = cut(v0, v1, [...list.flatMap((h) => [h.lo, h.hi]), ...cutsV]), q = new Mesher(), n = [0, 0, flip ? -1 : 1], zero = [[0, 0], [0, 0], [0, 0], [0, 0]], face = (a, c, d, e, N) => (flip ? q.quad(e, d, c, a, N, zero) : q.quad(a, c, d, e, N, zero));
    for (let i = 0; i < U.length - 1; i++) for (let j = 0; j < V.length - 1; j++) { const x = mid(U[i], U[i + 1]), y = mid(V[j], V[j + 1]); if (list.some((h) => x > h.a && x < h.c && y > h.lo && y < h.hi)) continue; face([U[i], V[j], w], [U[i + 1], V[j], w], [U[i + 1], V[j + 1], w], [U[i], V[j + 1], w], n); }
    const inv = m.clone().invert(), p = new THREE.Vector3(), paint = (x, y, z) => { p.set(x, y, z).applyMatrix4(inv); const s = shade(p.x, p.y); return [tint[0] * s, tint[1] * s, tint[2] * s, dirt(p.x, p.y)]; };
    if (q.pos.length) add(mat, q.build(), { uv, paint });
    const r = new Mesher(), D = flip ? 1 : -1; for (const h of list) { if (!h.deep) continue; const z = w + D * h.deep, lo = Math.max(h.lo, v0), hi = Math.min(h.hi, v1), inn = (a, c, d, e, N) => (flip ? r.quad(a, c, d, e, N, zero) : r.quad(e, d, c, a, N, zero));
      inn([h.a, lo, w], [h.a, hi, w], [h.a, hi, z], [h.a, lo, z], [1, 0, 0]); inn([h.c, lo, z], [h.c, hi, z], [h.c, hi, w], [h.c, lo, w], [-1, 0, 0]); inn([h.a, hi, z], [h.a, hi, w], [h.c, hi, w], [h.c, hi, z], [0, -1, 0]); if (h.lo > v0 + 0.02 && !h.foot) inn([h.a, lo, w], [h.a, lo, z], [h.c, lo, z], [h.c, lo, w], [0, 1, 0]); }
    if (r.pos.length) add(back ?? mat, r.build(), { uv, paint: (x, y, z) => { p.set(x, y, z).applyMatrix4(inv); const s = 1 - 0.35 * clamp(Math.abs(p.z - w) / 0.4); return [tint[0] * s, tint[1] * s, tint[2] * s, 0.12]; } });
  };
  return { b, m, plain, add, put, beam, moulding, skin, sub: (at) => frame(b, m.clone().multiply(at), plain, square), square: () => frame(b, m, plain, true) };
}

// Profiles, from the lower edge outwards and up: [out of the wall, height]
export const PROFILE = {
  sill: [[0, 0], [0.1, 0.01], [0.1, 0.03], [0.13, 0.035], [0.14, 0.05], [0.14, 0.085], [0.125, 0.1], [0, 0.125]],
  band: [[0, 0], [0.03, 0.01], [0.05, 0.05], [0.05, 0.11], [0.07, 0.125], [0.07, 0.165], [0, 0.19]],
  cornice: [[0, 0], [0.04, 0.0], [0.04, 0.07], [0.07, 0.09], [0.11, 0.16], [0.17, 0.2], [0.19, 0.22], [0.19, 0.28], [0.23, 0.3], [0.23, 0.36], [0, 0.38]],
  hood: [[0, 0], [0.05, 0.0], [0.05, 0.05], [0.1, 0.08], [0.16, 0.1], [0.19, 0.12], [0.19, 0.17], [0, 0.23]],
  plinth: [[0.07, 0], [0.085, 0.01], [0.085, 0.05], [0.07, 0.075], [0, 0.11]],
};
/** Orientation check for tests: the share of triangles whose normal agrees with their winding. */
export function winding(g) { const p = g.attributes.position, n = g.attributes.normal, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), q = new THREE.Vector3(); let ok = 0, all = 0; for (let i = 0; i < p.count; i += 3) { a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1).sub(a); c.fromBufferAttribute(p, i + 2).sub(a); b.cross(c); if (b.lengthSq() < 1e-14) continue; q.fromBufferAttribute(n, i); all++; if (b.dot(q) > 0) ok++; } return ok / Math.max(1, all); }
