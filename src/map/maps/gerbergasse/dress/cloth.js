// Cloth of the quarter: laundry bags, striped mattresses, washing on the line, curtains. The picture (tools/maps/gerbergasse/cloth.py) brings weave and folds in true size, the shapes the large ones.
import * as THREE from 'three';
import { sheet, soften } from './recipes.js';
import { rnd, vary } from '../arch/shapes.js';
const T = Math.PI * 2, { sin, cos, min, max, abs, sign, hypot } = Math, soft = (a, b, x) => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** A laundry bag with a gathered neck and a cord, lying on its side along x. Neck towards +x. */
export function bag(K, x, y, z, ry, s = 1, { tint = [0.92, 0.88, 0.78], mat = 'cloth', cord = 'clothBlue', slump = 0 } = {}) {
  const q = K.sub(x, y, z, ry, 0, slump), k = rnd(0, 9), L = 0.92 * s, R = 0.27 * s, neck = 0.84, nu = K.plain ? 9 : 22, nv = K.plain ? 9 : 26;
  sheet(q, mat, nu, nv, (u, v) => {
    const a = v * T, foot = Math.sqrt(max(0, 1 - ((max(0, 0.2 - u)) / 0.2) ** 2)), body = 1 - 0.8 * soft(0.52, neck, u), tail = u > neck ? 0.2 + 0.36 * soft(neck, 1, u) : 1, near = soft(0.46, neck, u), pleat = K.plain ? 1 : 1 + near * 0.16 * sin(a * 11 + k + 2 * sin(a * 2 + k)) + 0.05 * sin(a * 3 + u * 6 + k) + 0.035 * sin(a * 5 - u * 13 + k * 2) * (1 - near);
    const r = R * max(0.02, foot * (u > neck ? tail : body)) * pleat, c = cos(a), si = sin(a), low = u > 0.55 ? 0.72 + 0.28 * (1 - soft(0.55, 1, u)) : 1, cy = R * 0.8 * low;
    return [(u - 0.5) * L + (u > neck ? 0.012 * sin(a * 7 + k) : 0), max(0.006 + 0.004 * sin(a * 3 + u * 9), cy + si * r * (si < 0 ? 0.8 : 0.92 + 0.07 * sin(u * 8 + k))), c * r * (1.13 - 0.12 * si) + 0.02 * sin(u * 5 + k)]; }, { tint: vary(tint, 0.1), turn: mat === 'ticking' });
  const xn = (neck - 0.5) * L, rn = R * 0.23, cy = R * 0.8 * 0.8; for (const d of K.plain ? [] : [0, 0.013]) q.lathe(cord, [[rn, -0.007], [rn + 0.012, 0], [rn, 0.007]], xn + d, cy, 0.0, { rz: Math.PI / 2, seg: 14, shadow: false }); if (!K.plain) q.cyl(cord, [xn, cy + rn * 0.6, rn * 0.8], [xn + 0.05 * s, 0.02, rn + 0.1 * s], 0.004, { seg: 5, shadow: false });
}

/** A mattress in ticking: rounded, buttoned down in rows, piping along both edges, w x h x d from the lower edge at y. */
export function mattress(K, x, y, z, w, h, d, { ry = 0, tint, droop = 0.012 } = {}) {
  const q = K.sub(x, y, z, ry), r = min(0.06, h * 0.36), nx = K.plain ? 5 : 18, nz = K.plain ? 5 : 16, ny = K.plain ? 1 : 4, g0 = new THREE.BoxGeometry(w, h, d, nx, ny, nz), g = g0.toNonIndexed(), p = g.attributes.position, uv = g.attributes.uv, nor = g.attributes.normal, bx = 4, bz = 3, off = rnd(0, 3);
  const buttons = []; for (let i = 0; i < bx; i++) for (let j = 0; j < bz; j++) buttons.push([(i + 0.5) / bx * w - w / 2, (j + 0.5) / bz * d - d / 2]);
  for (let i = 0; i < p.count; i++) {
    let X = p.getX(i), Y = p.getY(i), Z = p.getZ(i); const top = abs(nor.getY(i)) > 0.5, side = abs(nor.getX(i)) > 0.5; uv.setXY(i, (top || !side ? X : Z + 0.4) / 3.5 + off, (top ? Z : (side ? Y : Y)) / 3.5 + off);
    const cx = max(-w / 2 + r, min(w / 2 - r, X)), cy = max(-h / 2 + r, min(h / 2 - r, Y)), cz = max(-d / 2 + r, min(d / 2 - r, Z)), l = hypot(X - cx, Y - cy, Z - cz); if (l > 1e-6) { X = cx + (X - cx) / l * r; Y = cy + (Y - cy) / l * r; Z = cz + (Z - cz) / l * r; }
    if (!K.plain) { const s = sign(Y); let pit = 0; for (const [a, c] of buttons) { const e = hypot(X - a, Z - c); pit += 0.026 * Math.exp(-(e * e) / 0.004) + 0.010 * Math.exp(-(e * e) / 0.02); } if (abs(Y) > h / 2 - r) Y -= s * pit; const belly = 0.014 * cos(Y / h * Math.PI); X += sign(X) * belly * soft(0.35, 0.5, abs(X) / w) * (1 + 0.5 * sin(Z * 21)); Z += sign(Z) * belly * soft(0.35, 0.5, abs(Z) / d) * (1 + 0.5 * sin(X * 21)); }
    Y -= droop * ((2 * X / w) ** 2); p.setXYZ(i, X, Y + h / 2, Z);
  }
  soften(g); K.add('ticking', g, { uv: false, at: q.m.clone().premultiply(K.m.clone().invert()), tint: vary(tint ?? [1, 1, 1], 0.08) }); if (K.plain) return;
  for (const [a, c] of buttons) q.lathe('clothBlue', [[0, 0.008], [0.009, 0.006], [0.012, 0]], a, h - 0.037 - droop * ((2 * a / w) ** 2), c, { seg: 8, shadow: false });
  const pts = [], R = 0.055; for (const [sx, sz, a0] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) for (let i = 0; i <= 4; i++) { const a = (a0 + i / 4) * Math.PI / 2, X = sx * (w / 2 - R) + cos(a) * (R - 0.006), Z = sz * (d / 2 - R) + sin(a) * (R - 0.006); pts.push([X, Z]); }
  for (const Y of [h - r * 0.42, r * 0.42]) pts.forEach(([a, c], i) => { const [e, f] = pts[(i + 1) % pts.length], D = (v) => droop * ((2 * v / w) ** 2); if (hypot(a - e, c - f) > 0.3) { const n = 5; for (let k = 0; k < n; k++) { const X0 = a + (e - a) * k / n, X1 = a + (e - a) * (k + 1) / n, Z0 = c + (f - c) * k / n, Z1 = c + (f - c) * (k + 1) / n; q.cyl('clothBlue', [X0, Y - D(X0), Z0], [X1, Y - D(X1), Z1], 0.0075, { seg: 5, shadow: false }); } } else q.cyl('clothBlue', [a, Y - D(a), c], [e, Y - D(e), f], 0.0075, { seg: 5, shadow: false }); });
}

/** Washing on a rope that sags: sheets, shirts without a body, towels, with pegs. from, to in the world. */
export function washing(W, { from, to }) {
  const A = new THREE.Vector3(...from), B = new THREE.Vector3(...to), len = A.distanceTo(B), sag = len * 0.03, n = Math.ceil(len), at = (t) => A.clone().lerp(B, t).setY(A.y + (B.y - A.y) * t - sag * 4 * t * (1 - t)), yaw = Math.atan2(-(B.z - A.z), B.x - A.x);
  for (let i = 0; i < n; i++) W.cyl('timber', at(i / n).toArray(), at((i + 1) / n).toArray(), 0.006, { seg: 5, shadow: false, tint: [1.4, 1.3, 1.1] });
  const sizes = [[0.98, 1.15, 'cloth', [0.95, 0.92, 0.84]], [0.5, 0.62, 'cloth', [0.36, 0.44, 0.6]], [0.95, 0.9, 'cloth', [0.86, 0.8, 0.68]], [0.44, 0.7, 'clothRed', [0.8, 1, 1]], [0.62, 0.75, 'ticking', [0.95, 0.95, 0.95]]], high = min(A.y, B.y) - 2.1; let s = 0.35;
  for (let i = 0; s < len - 0.8; i++) {
    const [w, h, mat, tint] = sizes[(i + Math.round(len)) % 5], tall = min(h, max(0.35, high)), t0 = s / len, k = rnd(0, 9), blow = rnd(0.02, 0.07) * (i % 2 ? 1 : -1), N = [sin(yaw), cos(yaw)]; s += w + rnd(0.1, 0.3);
    sheet(W, mat, W.plain ? 4 : max(8, Math.round(w * 22)), W.plain ? 2 : max(6, Math.round(tall * 11)), (u, v) => { const o = at(t0 + u * w / len), pin = abs(sin(u * Math.PI * (w > 0.8 ? 2 : 1))), z = v * (0.028 * sin(u * w * 26 + k + v * 1.3) + 0.014 * sin(u * w * 57 + k * 2 - v * 2)) + blow * v * v + 0.006 * sin(u * 40 + k) * (1 - v); return [o.x + N[0] * z, o.y - 0.014 * pin * (1 - v) - v * tall * (1 - 0.02 * sin(u * w * 26 + k)), o.z + N[1] * z]; }, { tint: vary(tint, 0.08) });
    if (!W.plain) for (const u of w > 0.8 ? [0.02, 0.5, 0.98] : [0.04, 0.96]) { const o = at(t0 + u * w / len); W.wood(o.x, o.y - 0.045, o.z, 0.013, 0.07, 0.02, { ry: yaw, c: 0, tint: [1.2, 1.05, 0.8], shadow: false }); }
  }
}

/** A curtain that is pushed to one side: hangs from y1 to y0 at the plane z, pleats across x0..x1. */
export function curtain(K, x0, x1, y0, y1, z, { tint = [0.62, 0.2, 0.16], mat = 'cloth', tied = 0 } = {}) {
  const k = rnd(0, 9), w = x1 - x0, side = tied; sheet(K, mat, K.plain ? 6 : 24, K.plain ? 3 : 6, (u, v) => { const a = u * T * 5 + k, g = side ? 1 - 0.55 * Math.exp(-(((v - 0.6) / 0.22) ** 2)) : 1, x = side > 0 ? x0 + u * w * g : side < 0 ? x1 - (1 - u) * w * g : x0 + u * w; return [x, y1 + (y0 - y1) * v, z + (0.018 + 0.012 * v) * sin(a + 0.6 * sin(v * 3)) + 0.03]; }, { tint: vary(tint, 0.06), shadow: true });
}
