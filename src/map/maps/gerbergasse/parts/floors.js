// Ceilings with beams, upper floors, stairs with stringers and turned rails, posts with braces. What is solid comes from base/floors.js.
import { Vector3 } from 'three';
import { pose } from '../../../builder.js';
import { materials } from '../blockout/materials.js';
import { build as base } from '../base/floors.js';
import { bones } from '../arch/skeleton.js';
import { frame, Mesher, mid, rnd, reseed, smooth, clamp } from '../arch/shapes.js';
const Z4 = [[0, 0], [0, 0], [0, 0], [0, 0]], DARK = [0.85, 0.8, 0.76];

export async function build(ctx, L) {
  materials(ctx); const colliders = await bones(ctx, L, base), b = ctx.map.builder(), plain = !!ctx.mobile; let i = 0;
  for (const [name, h] of Object.entries(L.buildings)) {
    reseed(1200 + i++); const F = frame(b, pose(0, 0, 0), plain); if (name === 'bogenhaus' || name === 'trockendach') { posts(F, h, L, plain); continue; }
    for (const s of h.slabs ?? []) slab(F, s, s.y ?? h.upperY, s.t ?? 0.3, name === 'gerberei', plain, h);
    for (const s of h.stairs ?? []) stairs(b, s, plain, name === 'gerberei' && s.y > 0); for (const [axis, at, from, to, y] of h.rails ?? []) rail(b, axis, at, from, to, y, plain); posts(F, h, L, plain);
  }
  return b.result({ colliders });
}

function slab(F, { x0, x1, z0, z1, mat }, y, t, open, plain, h) {
  const q = new Mesher(), u = new Mesher(), w = x1 - x0, d = z1 - z0, edge = (x, z) => { const [a, c, e, f] = h.footprint; return 0.8 + 0.2 * smooth(0, 0.7, Math.min(x - a, c - x, z - e, f - z)); }, grid = (m, yy, up) => { const f0 = up && !plain ? 0.7 : 1.2, nx = Math.max(1, Math.round(w / f0)), nz = Math.max(1, Math.round(d / f0)); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const a = x0 + w * i / nx, c = x0 + w * (i + 1) / nx, e = z0 + d * j / nz, f = z0 + d * (j + 1) / nz; if (up) m.quad([a, yy, f], [c, yy, f], [c, yy, e], [a, yy, e], [0, 1, 0], Z4); else m.quad([a, yy, e], [c, yy, e], [c, yy, f], [a, yy, f], [0, -1, 0], Z4); } };
  if (open) { grid(q, y, true); F.add(mat, q.build(), { uv: true, paint: (x, yy, z) => { const k = edge(x, z) * (0.9 + 0.1 * Math.sin(x * 1.9 + Math.sin(z * 1.4) * 1.5)), far = Math.min(1, Math.abs(z - 2.7) / 5); return [k * 0.84, k * 0.78, k * 0.62, 0.3 + 0.35 * far * (0.5 + 0.5 * Math.sin(x * 1.3 + z * 2.2))]; } }); for (const [a, c, e, f] of [[x0, x1, z0, z0 + 0.05], [x0, x1, z1 - 0.05, z1], [x0, x0 + 0.05, z0 + 0.05, z1 - 0.05], [x1 - 0.05, x1, z0 + 0.05, z1 - 0.05]]) F.put('timber', mid(a, c), y - t - 0.01, e + 0.004, c - a - 0.008, t + 0.002, f - e - 0.008, { c: 0.006, open: false, tint: DARK }); }
  if (t < 0.2) { grid(u, y - t, false); F.add('planks', u.build(), { uv: true }); return; }
  grid(u, y - t, false); F.add('planks', u.build(), { uv: true, tint: [0.92, 0.86, 0.8] }); if (w < 3 && d < 3) return; // boards between the beams
  const n = Math.max(1, Math.round(w / 1.15)); for (let i = 0; i < n; i++) F.put('timber', x0 + (i + 0.5) * w / n, y - t - 0.19, z0 + 0.01, 0.16, 0.2, d - 0.02, { c: 0.02, open: false, tint: DARK, k: 0.18 }); if (d > 5.5 && w > 4) { const z = mid(z0, z1); F.put('timber', mid(x0, x1), y - t - 0.42, z - 0.12, w, 0.25, 0.24, { c: 0.028, open: false, tint: DARK }); for (const s of [0, 1]) F.put('sandstone', s ? x1 - 0.12 : x0 + 0.12, y - t - 0.6, z - 0.17, 0.28, 0.19, 0.34, { c: 0.05, open: false }); }
}

// Where two rails meet, one post is enough.
function rail(b, axis, at, from, to, y, plain) { const F = frame(b, axis === 'x' ? pose(mid(from, to), y, at) : pose(at, y, mid(from, to), 0, Math.PI / 2, 0), plain), W = to - from, o = { open: false, tint: DARK }, w = -0.03, n = Math.max(1, Math.round(W / 1.8)); for (let i = 0; i <= n; i++) { const u = clamp(-W / 2 + W * i / n, -W / 2 + 0.05, W / 2 - 0.05), p = new Vector3(u, 0, 0).applyMatrix4(F.m), all = (b.railPosts ??= []); if (all.some((q) => q.distanceTo(p) < 0.12)) continue; all.push(p); post(F, u, 0, 1.13); } F.put('timber', 0, 1.0, -0.045, W - 0.02, 0.055, 0.09, { ...o, c: 0.018 }); F.put('timber', 0, 0.12, w, W - 0.02, 0.07, 0.05, { ...o, c: 0.01 }); const m = plain ? 0 : Math.round(W / 0.15); for (let i = 1; i < m; i++) F.put('timber', -W / 2 + W * i / m, 0.18, -0.017, 0.034, 0.83, 0.034, { ...o, c: 0.006, shadow: i % 2 === 0 }); if (plain) F.put('timber', 0, 0.55, w, W, 0.06, 0.05, o); }
const post = (F, u, v, h, s = 0.1) => { F.put('timber', u, v, -s / 2, s, h, s, { open: false, c: 0.012, tint: DARK }); F.put('timber', u, v + h, -s * 0.68, s * 1.36, 0.045, s * 1.36, { open: false, c: 0.014, tint: DARK }); };

function stairs(b, { x, z, dir: [dx, dz], width: W, height: H, run, y = 0 }, plain, closed) {
  const F = frame(b, pose(x, y, z, 0, Math.atan2(dx, dz), 0), plain), n = Math.round(H / 0.18), r = H / n, g = run / n, a = Math.atan2(H, run), S = Math.hypot(H, run), o = { open: false, tint: [1.05, 0.98, 0.9] }; // here w runs forward, up the stairs
  for (let i = 0; i < n; i++) { const wear = rnd(-0.004, 0.002) - (i === n - 1 ? 0.01 : 0); F.put('timber', 0, (i + 1) * r - 0.045 + wear, i * g - 0.035, W - 0.06, 0.045, g + 0.055, { ...o, c: 0.012, k: 0.18, ry: rnd(-0.004, 0.004) }); if (closed) F.put('planks', 0, i * r, i * g + 0.004, W - 0.08, r - 0.04, 0.02, { open: false, c: 0, tint: [0.8, 0.76, 0.7], shadow: false }); }
  for (const s of [-1, 1]) { const u = s * (W / 2 - 0.01), along = (mat, up, wide, tall, more = {}) => F.put(mat, u, H / 2 + up - S / 2, run / 2 - tall / 2, wide, S, tall, { ...o, rx: Math.PI / 2 - a, tint: DARK, ...more }); along('timber', -0.03, 0.055, 0.3, { c: 0.012 }); along('timber', 1.0 + r / 2, 0.085, 0.06, { c: 0.018 });
    post(F, u, -0.02, 1.22, 0.11); post(F, u, H - 0.3, 1.42, 0.11); if (!plain) for (let i = 0; i < n; i++) for (const k of [0.28, 0.78]) F.put('timber', u, (i + k) * r + 0.1, (i + k) * g - 0.017, 0.032, 0.95, 0.034, { ...o, c: 0.005, tint: DARK, shadow: k < 0.5 }); }
  if (!closed) for (const f of [0.36, 0.7]) for (const s of [-1, 1]) F.put('timber', s * (W / 2 - 0.02), 0, run * f - 0.07, 0.14, H * f - 0.16, 0.14, { ...o, c: 0.014, tint: DARK });
}

function posts(F, h, L, plain) {
  for (const [x, z, y0, y1] of h.posts ?? []) { F.put('timber', x, y0 + 0.16, z - 0.09, 0.18, y1 - y0 - 0.16, 0.18, { c: 0.016, open: false, tint: DARK }); F.put('sandstone', x, y0 - 0.02, z - 0.16, 0.32, 0.2, 0.32, { c: 0.03, open: false }); if (plain) continue; const [a, c, e, f] = h.footprint, sx = x < mid(a, c) ? 1 : -1, sz = z < mid(e, f) ? 1 : -1, inside = x > a - 0.5 && x < c + 0.5; if (inside) { F.put('timber', x + sx * 0.3, y1 - 0.62, z - 0.05, 0.1, 0.86, 0.1, { rz: -sx * 0.78, c: 0.01, open: false, tint: DARK }); F.put('timber', x, y1 - 0.62, z + sz * 0.3 - 0.05, 0.1, 0.86, 0.1, { rx: sz * 0.78, c: 0.01, open: false, tint: DARK }); } }
  if (h.posts?.length === 4) { const [a, c, e, f] = h.footprint, y = h.posts[0][3] - 0.12; for (const z of [e + 0.2, f - 0.2]) F.put('timber', mid(a, c), y - 0.06, z - 0.08, c - a, 0.18, 0.16, { c: 0.016, open: false, tint: DARK }); for (const x of [a + 0.2, c - 0.2]) F.put('timber', x, y - 0.06, e, 0.14, 0.16, f - e, { c: 0.014, open: false, tint: DARK }); if (!plain) for (let x = a + 0.9; x < c; x += 0.95) F.put('timber', x, y + 0.02, e, 0.08, 0.1, f - e, { c: 0.008, open: false, tint: DARK }); }
}
