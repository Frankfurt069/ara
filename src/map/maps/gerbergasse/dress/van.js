// The delivery van of the quarter: a pressed steel body that is one curved surface, with wheel arches, glass, seams, lamps and bumpers lying on it. 5.2 x 2.2 x 2.05 m, front towards -x.
import * as THREE from 'three';
import { pose } from '../../../builder.js';
const TOP = [[-2.6, 0.9], [-2.5, 0.99], [-2.3, 1.05], [-1.8, 1.15], [-1.74, 1.19], [-1.06, 2.0], [-0.92, 2.09], [-0.6, 2.15], [0.4, 2.19], [2.3, 2.2], [2.6, 2.17]], WHEELS = [-1.62, 1.52], R = 0.345, ARCH = 0.43, LOW = 0.36;
const lerpIn = (list, x) => { let i = 0; while (i < list.length - 2 && x > list[i + 1][0]) i++; const [a, p] = list[i], [b, q] = list[i + 1]; return p + (q - p) * Math.min(1, Math.max(0, (x - a) / (b - a))); };
const top = (x) => (lerpIn(TOP, x - 0.03) + lerpIn(TOP, x) + lerpIn(TOP, x + 0.03)) / 3;
const half = (x, y) => 0.985 - 0.1 * Math.pow(Math.max(0, (y - 1.12) / 1.05), 1.4) - 0.02 * Math.pow(Math.max(0, (0.7 - y) / 0.4), 2) - (x < -2 ? 0.16 * ((-2 - x) / 0.6) ** 2 : 0) - (x > 2.3 ? 0.03 * ((x - 2.3) / 0.3) ** 2 : 0);
const under = (x) => { for (const w of WHEELS) { const d = Math.abs(x - w); if (d < ARCH) return Math.max(LOW, 0.35 + Math.sqrt(ARCH * ARCH - d * d)); } return LOW; };

function mesh(tris) { const p = [], n = [], u = []; for (const t of tris) for (const [a, b] of t) { p.push(...a); n.push(...b); u.push(a[0] / 3.5, a[1] / 3.5); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); return g; }
/** Grid of points -> triangles that look along `out(p)`, with soft normals. */
function skin(rows, out) {
  const V = (a) => new THREE.Vector3(...a), nor = rows.map((r) => r.map(() => new THREE.Vector3())), faces = [];
  for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < rows[0].length - 1; j++) for (const t of [[[i, j], [i + 1, j], [i + 1, j + 1]], [[i, j], [i + 1, j + 1], [i, j + 1]]]) { const [a, b, c] = t.map(([r, k]) => V(rows[r][k])), n = b.clone().sub(a).cross(c.clone().sub(a)); if (n.lengthSq() < 1e-14) continue; const flip = n.dot(V(out(a.clone().add(b).add(c).multiplyScalar(1 / 3).toArray()))) < 0; if (flip) n.negate(); for (const [r, k] of t) nor[r][k].add(n); faces.push(flip ? [t[0], t[2], t[1]] : t); }
  for (const r of nor) for (const n of r) { const l = n.length(); if (l > 1e-9) n.multiplyScalar(1 / l); else n.set(0, 1, 0); } return mesh(faces.map((t) => t.map(([r, k]) => [rows[r][k], nor[r][k].toArray()])));
}
const outward = ([x, y, z]) => [x < -2.3 ? -1.2 : x > 2.5 ? 1.2 : 0, y > 1.9 ? 1 : y < 0.5 ? 0 : 0.35, Math.sign(z) * 1.2];

const LOWER = ['paintTeal', 'paintWhite', 'paintOchre']; // sheet metal below the belt line, one colour per firm
export function van(K, paint, which = 0) {
  const { plain } = K, add = (mat, g, o) => K.add(mat, g, o), n = plain ? 26 : 62, X = new Set([-2.6, -2.585, -2.54, -2.46, -2.36, 2.46, 2.54, 2.585, 2.6, ...TOP.map((t) => t[0])]); for (let i = 1; i < n; i++) X.add(+(-2.6 + 5.2 * i / n).toFixed(3)); for (const w of WHEELS) for (let i = 0; i <= (plain ? 8 : 18); i++) X.add(+(w - Math.cos(i * Math.PI / (plain ? 8 : 18)) * ARCH).toFixed(3));
  const xs = [...X].sort((a, b) => a - b), arc = plain ? 3 : 6;
  const section = (x, s) => { const e = Math.min(x + 2.6, 2.6 - x), inset = e < 0.09 ? 0.09 - Math.sqrt(Math.max(0, 0.0081 - (0.09 - e) ** 2)) : 0, yt = top(x) - inset, yb = under(x) + (e < 0.09 ? inset : 0), r = 0.13, list = [];
    for (let i = 0; i < 6; i++) { const y = yb + (yt - r - yb) * i / 5; list.push([x, y, s * (half(x, y) - inset)]); } const w = half(x, yt - r) - inset; for (let i = 1; i <= arc; i++) { const a = i / arc * Math.PI / 2; list.push([x, yt - r + Math.sin(a) * r, s * (w - r + Math.cos(a) * r)]); } for (const f of [0.55, 0]) list.push([x, yt + 0.022 * (1 - f * f) * Math.min(1, e * 2), s * (w - r) * f]); return list; };
  for (const s of [-1, 1]) add(paint, skin(xs.map((x) => section(x, s)), outward));
  for (const [x, d] of [[-2.6, -1], [2.6, 1]]) { const a = section(x, -1), c = section(x, 1); add(paint, skin([a, a.map((p) => [p[0] + d * 0.004, p[1], 0]), c], () => [d, 0, 0])); }
  // Panels that follow the flank: polygon in x and y, lifted off the body
  const flank = (mat, s, x0, x1, y0, y1, { up = 0.005, tint, lean = [0, 0], nx = plain ? 2 : 6, ny = 4 } = {}) => { const rows = []; for (let i = 0; i <= nx; i++) { const row = []; for (let j = 0; j <= ny; j++) { const v = j / ny, a = x0 + lean[0] * v, c = x1 + lean[1] * v, x = a + (c - a) * i / nx, y = y0 + (y1 - y0) * v; row.push([x, y, s * (half(x, y) + up)]); } rows.push(row); } add(mat, skin(rows, () => [0, 0, s]), { shadow: false, tint }); };
  const over = (mat, x0, x1, z, up = 0.006, k = 0) => { const rows = []; for (let i = 0; i <= 6; i++) { const x = x0 + (x1 - x0) * i / 6, y = top(x), t = [x + 0.02, top(x + 0.02)], dx = t[0] - x, dy = t[1] - y, l = Math.hypot(dx, dy); rows.push([-1, -0.5, 0, 0.5, 1].map((f) => [x - dy / l * up, y + dx / l * up + 0.022 * (1 - f * f), f * (z + k * (i / 6 - 0.5))])); } add(mat, skin(rows, () => [-0.6, 1, 0]), { shadow: false }); };
  over('rubber', -1.76, -1.04, 0.84, 0.005, -0.1); over('pane', -1.7, -1.09, 0.79, 0.011, -0.1);
  for (const s of [-1, 1]) {
    flank('rubber', s, -1.5, -0.5, 1.22, 1.86, { lean: [0.46, 0], up: 0.005 }); flank('pane', s, -1.44, -0.54, 1.26, 1.82, { lean: [0.43, 0], up: 0.0105 }); flank('pane', s, -1.03, -1.0, 1.26, 1.82, { up: 0.0155, nx: 1 });
    const seam = (x0, x1, y0, y1) => flank('rubber', s, x0, x1, y0, y1, { up: 0.012, nx: x1 - x0 > 0.1 ? 8 : 1 }); const belt = (x0, x1, y0, y1, nx = 8) => flank(LOWER[which % 3], s, x0, x1, y0, y1, { up: 0.0072, nx }); belt(-2.02, 2.46, 0.8, 1.0, 18); belt(-1.17, 1.07, 0.44, 0.8); belt(1.97, 2.46, 0.44, 0.8, 3); flank('steel', s, -2.02, 2.46, 1.0, 1.022, { up: 0.015, nx: 18, ny: 1 });
    flank('steel', s, -0.42, 2.44, 1.955, 1.975, { up: 0.015, nx: 10, ny: 1 }); if (!plain) { for (const y of [0.62, 1.9]) flank('rubber', s, 2.4, 2.47, y, y + 0.1, { up: 0.016, nx: 1, ny: 1 }); for (const y of [0.72, 1.02]) flank('rubber', s, -1.2, -1.14, y, y + 0.09, { up: 0.014, nx: 1, ny: 1 }); K.lathe('steel', [[0, 0.014], [0.055, 0.012], [0.062, 0]], 1.98 - 0.2 * (s > 0), 1.2, s * (half(1.9, 1.2) + 0.002), { rx: s * Math.PI / 2, seg: 18, shadow: false }); }
    seam(-1.16, -1.15, 0.86, 1.2); seam(-0.42, -0.41, 0.42, 2.02); seam(0.72, 0.73, 0.42, 2.02); seam(-0.42, 2.45, 2.025, 2.035); seam(-1.16, 1.05, 0.415, 0.425);
    flank('rubber', s, -1.12, 1.02, 0.6, 0.68, { up: 0.022, nx: 10, ny: 2 }); flank('rubber', s, 2.02, 2.5, 0.6, 0.68, { up: 0.022, ny: 2 }); flank('steel', s, -0.62, -0.48, 1.06, 1.09, { up: 0.03, nx: 1, ny: 1 }); flank('steel', s, -0.34, -0.2, 1.06, 1.09, { up: 0.03, nx: 1, ny: 1 }); if (s > 0) flank('steel', s, 0.76, 2.4, 1.13, 1.16, { up: 0.012, ny: 1 });
    // lip of the arch, tyre, rim
    for (const w of WHEELS) { const lip = []; for (let i = 0; i <= (plain ? 8 : 20); i++) { const a = 0.06 + (Math.PI - 0.12) * i / (plain ? 8 : 20), c = Math.cos(a), y = Math.sin(a); lip.push([[w + c * (ARCH - 0.008), 0.35 + y * (ARCH - 0.008), s * 0.93], [w + c * (ARCH - 0.004), 0.35 + y * (ARCH - 0.004), s * (0.985 + 0.018)], [w + c * (ARCH + 0.04), 0.35 + y * (ARCH + 0.04), s * (0.985 + 0.016)], [w + c * (ARCH + 0.05), 0.35 + y * (ARCH + 0.05), s * 0.98]]); } add(paint, skin(lip, ([x, y]) => [(x - w) * 0.2, (y - 0.35) * 0.2, s]), { shadow: false });
      const at = pose(w, R, s * 0.86, s > 0 ? Math.PI / 2 : -Math.PI / 2, 0, 0), L = (mat, pr, seg = plain ? 14 : 34) => add(mat, new THREE.LatheGeometry(pr.map(([r, y]) => new THREE.Vector2(r, y)), seg), { at });
      L('rubber', [[0.2, -0.12], [0.31, -0.12], [R - 0.008, -0.09], [R, -0.05], [R, 0.05], [R - 0.008, 0.085], [0.315, 0.105], [0.23, 0.11], [0.212, 0.095]]); L('steel', [[0.216, 0.1], [0.205, 0.104], [0.195, 0.07], [0.165, 0.045], [0.1, 0.075], [0.075, 0.085], [0.07, 0.11], [0, 0.115]]); }
    // head lamp, indicator, tail lamp, mirror
    const lamp = (mat, x, y, z, w, h, d, o) => K.b.box(mat, x, y, z, w, h, d, { matrix: K.m, collide: false, bevel: plain ? 0 : 0.02, shadow: false, ...o }); lamp('steel', -2.585, 0.7, s * 0.63, 0.07, 0.2, 0.3); lamp('pane', -2.6, 0.72, s * 0.63, 0.06, 0.16, 0.26); lamp('lampAmber', -2.55, 0.72, s * 0.815, 0.1, 0.15, 0.07); lamp('lampRed', 2.585, 0.86, s * 0.87, 0.05, 0.34, 0.1); lamp('lampAmber', 2.585, 1.2, s * 0.87, 0.05, 0.1, 0.1);
    K.cyl('rubber', [-1.36, 1.24, s * 0.96], [-1.42, 1.3, s * 1.1], 0.014, { seg: 6 }); lamp('rubber', -1.42, 1.24, s * 1.12, 0.07, 0.28, 0.16); lamp('rubber', -0.02, 0.24, s * 0.6, 3, 0.14, 0.08);
    K.cyl('rubber', [-1.76, 1.2, s * 0.35 - 0.1], [-1.42, 1.6, s * 0.3 + 0.12], 0.008, { seg: 5 });
    // rear doors
    K.b.box('rubber', 2.601, 1.3, s * 0.4, 0.02, 0.56, 0.62, { matrix: K.m, collide: false, bevel: 0, shadow: false }); K.b.box('pane', 2.607, 1.33, s * 0.4, 0.02, 0.5, 0.56, { matrix: K.m, collide: false, bevel: 0, shadow: false });
  }
  const bar = (mat, x, y, z, w, h, d, bevel = 0.03) => K.b.box(mat, x, y, z, w, h, d, { matrix: K.m, collide: false, bevel: plain ? 0 : bevel }); bar('rubber', -2.62, 0.36, 0, 0.16, 0.24, 1.8, 0.05); bar('rubber', 2.6, 0.36, 0, 0.14, 0.2, 1.92, 0.04); bar('rubber', -2.6, 0.7, 0, 0.03, 0.2, 0.92, 0.01); for (let i = 0; i < 4; i++) bar('steel', -2.612, 0.72 + i * 0.045, 0, 0.02, 0.014, 0.88, 0); bar('rubber', 2.604, 0.6, 0, 0.012, 1.5, 0.012, 0); bar('steel', 2.615, 1.05, 0.12, 0.03, 0.04, 0.14, 0.01); bar('plate', -2.706, 0.42, 0, 0.012, 0.11, 0.5, 0); bar('plate', 2.61, 0.72, 0, 0.012, 0.11, 0.5, 0);
  for (const w of WHEELS) bar('rubber', w, 0.3, 0, 0.12, 0.12, 1.6, 0); bar('rubber', -0.05, 0.36, 0, 2.3, 0.1, 1.7, 0); bar('rubber', 2.25, 0.36, 0, 0.6, 0.1, 1.6, 0); for (const w of WHEELS) bar('rubber', w, 0.78, 0, 0.8, 0.03, 1.74, 0);
  if (which % 3 === 0) { // roof rack of the removal van: rails on feet, a rolled carpet, a ladder, two folded blankets
    const y = 2.3, z = 0.72; for (const s of [-1, 1]) { K.cyl('steel', [-0.45, y, s * z], [2.4, y, s * z], 0.014, { seg: 8 }); for (const x of [-0.35, 0.55, 1.45, 2.3]) K.cyl('steel', [x, 2.12, s * (z + 0.03)], [x, y, s * z], 0.011, { seg: 6 }); } for (let i = 0; i < (plain ? 4 : 8); i++) K.wood(-0.38 + i * (plain ? 0.9 : 0.385), y + 0.012, 0, 0.09, 0.02, 1.5, { tint: [0.62, 0.62, 0.6] });
    K.cyl('clothRed', [-0.3, y + 0.16, 0.4], [1.75, y + 0.16, 0.36], 0.125, { seg: 18, tint: [0.42, 0.9, 0.9] }); if (!plain) for (const [r, x] of [[0.125, -0.304], [0.092, -0.308], [0.058, -0.312], [0.026, -0.316]]) K.lathe('cloth', [[r - 0.012, 0], [r, 0]], x, y + 0.16, 0.4, { rz: Math.PI / 2, seg: 18, tint: [0.6, 0.5, 0.42], shadow: false }); for (const x of [0.1, 1.3]) K.lathe('leather', [[0.128, 0], [0.131, 0.012], [0.128, 0.024]], x, y + 0.16, 0.39, { rz: Math.PI / 2, seg: 18, tint: [0.5, 0.45, 0.4] });
    K.model('ladder', 1.0, y + 0.03, -0.28, Math.PI / 2, 1.1, { rz: Math.PI / 2 });
  }
}
