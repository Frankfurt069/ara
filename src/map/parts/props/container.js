// The 20 foot steel box: 6 x 2.6 x 2.44 m, door end towards +x. Folded walls with dents, corner castings with their holes, rails with fork pockets, stamped roof, two door leaves with gaskets,
// locking bars, cams, keepers, handles and hinges. shell() is everything but the leaves; leaf() hangs in its hinge at the origin and closes towards -z.
import * as THREE from 'three';
const L = 6, H = 2.6, W = 2.44, X = L / 2, Z = W / 2, BOTTOM = 0.165, TOP = H - 0.075, LEAF = 1.138, LEAF_Y = [0.175, H - 0.135];
export const SIDE = { w: L - 0.33, n: 20, deep: 0.036, h: TOP - BOTTOM }, HINGE = [X - 0.052, Z - 0.052];

/** One wave of the folded sheet, as [share of the pitch, depth 0..1] */
const WAVE = [[0, 0], [0.26, 0], [0.5, 1], [0.76, 1]];
export function fold(w, n, deep) {
  const p = w / n, line = []; for (let i = 0; i < n; i++) for (const [t, d] of WAVE) line.push([-w / 2 + (i + t) * p, -d * deep]); line.push([w / 2, 0]);
  return { line, cuts: line.map(([x]) => x), depth(x) { const s = Math.min(n - 1e-6, Math.max(0, (x + w / 2) / p)), t = s - Math.floor(s); return -deep * (t < 0.26 ? 0 : t < 0.5 ? (t - 0.26) / 0.24 : t < 0.76 ? 1 : 1 - (t - 0.76) / 0.24); } };
}
/** Folded sheet as a grid in the plane z = 0, seen from +z, folds along y. dents: [x, y, radius, depth]. back: seen from -z */
export function sheet(w, h, n, deep, { rows = [0, 1], dents = [], back = false } = {}) {
  const { line } = fold(w, n, deep), ys = rows.map((r) => r * h), dent = (x, y) => dents.reduce((s, [a, b, r, d]) => { const q = ((x - a) ** 2 + (y - b) ** 2) / (r * r); return s - (q < 1 ? d * (1 - q) ** 2 : 0); }, 0), pos = [], nor = [], P = (i, j) => { const [x, z] = line[i]; return [x, ys[j], z + (j && j < ys.length - 1 ? dent(x, ys[j]) : 0)]; }, A = new THREE.Vector3(), B = new THREE.Vector3();
  for (let i = 0; i < line.length - 1; i++) for (let j = 0; j < ys.length - 1; j++) { const a = P(i, j), b = P(i + 1, j), c = P(i + 1, j + 1), d = P(i, j + 1); for (const t of back ? [[a, c, b], [a, d, c]] : [[a, b, c], [a, c, d]]) { A.set(t[1][0] - t[0][0], t[1][1] - t[0][1], t[1][2] - t[0][2]); B.set(t[2][0] - t[0][0], t[2][1] - t[0][1], t[2][2] - t[0][2]); A.cross(B).normalize(); for (const q of t) { pos.push(...q); nor.push(A.x, A.y, A.z); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); return g;
}
const M = (x, y, z, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')).setPosition(x, y, z);

/** Corner casting: a hollow steel cube with an oval hole in each open face. at = its outer corner, s = [x, y, z] signs pointing outwards */
function casting(b, mat, at, s) {
  const [w, h, d] = [0.178, 0.118, 0.162], t = 0.024, c = at.map((v, i) => v - s[i] * [w, h, d][i] / 2);
  if (b.plain) { b.box(mat, c[0], c[1] - h / 2, c[2], w, h, d); return; }
  const plate = (pw, ph, hw, hh, m) => { // a plate with a rounded hole, its rim going 24 mm deep
    const r = 0.006, o = new THREE.Shape(); o.moveTo(-pw / 2 + r, -ph / 2); o.lineTo(pw / 2 - r, -ph / 2); o.lineTo(pw / 2, -ph / 2 + r); o.lineTo(pw / 2, ph / 2 - r); o.lineTo(pw / 2 - r, ph / 2); o.lineTo(-pw / 2 + r, ph / 2); o.lineTo(-pw / 2, ph / 2 - r); o.lineTo(-pw / 2, -ph / 2 + r); o.closePath();
    const k = Math.min(hw, hh) / 2, ring = []; for (let i = 0; i < 20; i++) { const a = (i / 20) * Math.PI * 2, cx = Math.cos(a), sy = Math.sin(a); ring.push([Math.sign(cx) * (hw / 2 - k) + cx * k, Math.sign(sy) * (hh / 2 - k) + sy * k]); } const hole = new THREE.Path(); ring.forEach(([x, y], i) => (i ? hole.lineTo(x, y) : hole.moveTo(x, y))); hole.closePath(); o.holes.push(hole); b.add(mat, new THREE.ShapeGeometry(o), { matrix: m });
    const pos = []; ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length]; pos.push(p[0], p[1], 0, p[0], p[1], -t, q[0], q[1], -t, p[0], p[1], 0, q[0], q[1], -t, q[0], q[1], 0); }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); const nn = g.attributes.normal; const mid = pos[0] * nn.getX(0) + pos[1] * nn.getY(0); if (mid > 0) { for (let i = 0; i < pos.length; i += 9) for (let e = 0; e < 3; e++) { const x = pos[i + 3 + e]; pos[i + 3 + e] = pos[i + 6 + e]; pos[i + 6 + e] = x; } g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); } b.add(mat, g, { matrix: m });
  };
  plate(w, h, 0.079, 0.079, M(c[0], c[1], at[2], 0, s[2] > 0 ? 0 : Math.PI, 0)); plate(d, h, 0.079, 0.079, M(at[0], c[1], c[2], 0, s[0] > 0 ? Math.PI / 2 : -Math.PI / 2, 0)); plate(w, d, 0.124, 0.063, M(c[0], at[1], c[2], -s[1] * Math.PI / 2, 0, 0));
  b.box('pDark', c[0], c[1] - h / 2 + t, c[2], w - 2 * t, h - 2 * t, d - 2 * t, { bevel: 0 }); // the dark inside
  for (const [a, i, j] of [[0, 1, 2], [2, 1, 0]]) { const p = [...c], q = [w, h, d]; p[a] = at[a] - s[a] * ([w, h, d][a] - 0.002); q[a] = 0.004; p[1] -= h / 2; b.box(mat, ...p, ...q, { bevel: 0 }); } b.box(mat, c[0], s[1] > 0 ? at[1] - h : at[1] + h - 0.004, c[2], w, 0.004, d, { bevel: 0 });
}
const DENTS = { front: [[-1.7, 1.1, 0.7, 0.05], [0.9, 1.7, 0.5, 0.03], [2.1, 0.6, 0.55, 0.045]], back: [[1.3, 0.8, 0.8, 0.045], [-0.7, 1.5, 0.6, 0.05], [-2.2, 1.9, 0.5, 0.035]], end: [[0.3, 1.1, 0.75, 0.06], [-0.6, 0.6, 0.4, 0.03]] };

export function shell(b, { open = false } = {}) {
  const p = 'pPaint', { plain } = b, rows = plain ? [0, 1] : [0, 0.03, 0.13, 0.25, 0.37, 0.5, 0.62, 0.74, 0.86, 0.97, 1];
  for (const s of [-1, 1]) {
    const m = M(0, BOTTOM, s * (Z - 0.02), 0, s > 0 ? 0 : Math.PI, 0); b.add(p, sheet(SIDE.w, SIDE.h, SIDE.n, SIDE.deep, { rows, dents: DENTS[s > 0 ? 'front' : 'back'] }), { matrix: m });
    // lower rail in three lengths, between them the pockets for the forks
    const e = X - 0.178, z = s * (Z - 0.034), rail = (x0, x1) => { b.span(p, x0, x1, 0.014, BOTTOM - 0.002, z - s * 0.022, z + s * 0.022, { bevel: 0.006 }); if (!plain) b.span(p, x0, x1, 0.014, 0.022, z - s * 0.08, z + s * 0.03, { bevel: 0.003 }); }; const f = [[-1.205, -0.845], [0.845, 1.205]]; rail(-e, f[0][0]); rail(f[0][1], f[1][0]); rail(f[1][1], e);
    for (const [x0, x1] of f) { b.span(p, x0, x1, 0.132, BOTTOM - 0.004, z - s * 0.022, z + s * 0.02, { bevel: 0.005 }); b.span(p, x0, x1, 0.014, 0.026, z - s * 0.022, z + s * 0.02, { bevel: 0.003 }); if (!plain) { for (const x of [x0 - 0.02, x1 + 0.02]) b.box(p, x, 0.026, z + s * 0.012, 0.03, 0.106, 0.034, { bevel: 0.004 }); } }
    b.span(p, -e, e, TOP - 0.004, H - 0.014, z - s * 0.028, z + s * 0.026, { bevel: 0.007 }); if (!plain) { for (const y of [BOTTOM + 0.003, TOP - 0.008]) b.cyl(p, [-e, y, s * (Z - 0.019)], [e, y, s * (Z - 0.019)], 0.0065, { seg: 6 }); // weld beads
      for (const x of [-2.3, -0.75, 0.75, 2.3]) for (const y of [0.24, 2.36]) b.pipe('pGalv', [[x - 0.028, y, -s * 0.0 + s * (Z - 0.075 - 0.036)], [x, y + 0.02, s * (Z - 0.1 - 0.036)], [x + 0.028, y, s * (Z - 0.075 - 0.036)]], 0.004, { bend: 0.01 }); }
    // corner posts
    for (const x of [-1, 1]) { const c = x * (X - 0.004), zz = s * (Z - 0.004); b.span(p, c, c - x * 0.165, 0.112, H - 0.112, zz, zz - s * 0.03, { bevel: 0.007 }); b.span(p, c, c - x * 0.03, 0.112, H - 0.112, zz - s * 0.03, zz - s * (x > 0 ? 0.048 : 0.12), { bevel: 0.006 }); if (!plain) b.span(p, c - x * 0.135, c - x * 0.165, 0.112, H - 0.112, zz - s * 0.03, zz - s * 0.062, { bevel: 0.005 }); for (const y of [0, 1]) casting(b, 'pPaintOld', [x * X, y ? H : 0, s * Z], [x, y ? 1 : -1, s]); }
  }
  // blind end
  b.add(p, sheet(W - 0.236, SIDE.h, 9, 0.045, { rows, dents: DENTS.end }), { matrix: M(-X + 0.026, BOTTOM, 0, 0, -Math.PI / 2, 0) }); b.span(p, -X + 0.01, -X + 0.06, 0.014, BOTTOM - 0.002, -Z + 0.162, Z - 0.162, { bevel: 0.006 }); b.span(p, -X + 0.01, -X + 0.07, TOP - 0.004, H - 0.014, -Z + 0.162, Z - 0.162, { bevel: 0.007 });
  // roof, stamped across, and what is under the floor
  b.add(p, sheet(L - 0.36, W - 0.1, plain ? 6 : 26, 0.022, {}), { matrix: M(0, H - 0.022, W / 2 - 0.05, -Math.PI / 2, 0, 0) }); for (const x of [-1, 1]) b.span(p, x * (X - 0.018), x * (X - 0.19), H - 0.036, H - 0.02, -Z + 0.163, Z - 0.163, { bevel: 0.003 }); b.span('pBlack', -X + 0.08, X - 0.08, 0.134, 0.144, -Z + 0.09, Z - 0.09, { bevel: 0 });
  // door frame: header, sill, keepers for the cams
  b.span(p, X - 0.008, X - 0.085, H - 0.128, H - 0.014, -Z + 0.163, Z - 0.163, { bevel: 0.008 }); b.span(p, X - 0.012, X - 0.1, 0.02, 0.166, -Z + 0.163, Z - 0.163, { bevel: 0.008 });
  if (!plain) for (const s of [-1, 1]) for (const z of [0.29, 0.86]) for (const [y, up] of [[0.128, 1], [H - 0.105, -1]]) { for (const q of [-1, 1]) b.box('pGalv', X - 0.002, y - 0.032, s * z + q * 0.044, 0.03, 0.064, 0.012, { bevel: 0.003 }); b.box('pGalv', X - 0.006, y - 0.034 * up - 0.006, s * z, 0.024, 0.012, 0.1, { bevel: 0.003 }); }
  if (!open) b.span('pBlack', X - 0.12, X - 0.13, 0.17, H - 0.13, -Z + 0.05, Z - 0.05, { bevel: 0 });
  else { // the inside, only for boxes that stand open
    for (const s of [-1, 1]) b.add('pInside', sheet(SIDE.w, SIDE.h, SIDE.n, SIDE.deep, { back: true }), { matrix: M(0, BOTTOM, s * (Z - 0.022), 0, s > 0 ? 0 : Math.PI, 0) }); b.add('pInside', sheet(L - 0.36, W - 0.1, 26, 0.022, { back: true }), { matrix: M(0, H - 0.024, W / 2 - 0.05, -Math.PI / 2, 0, 0) }); b.add('pInside', sheet(W - 0.236, SIDE.h, 9, 0.045, { back: true }), { matrix: M(-X + 0.028, BOTTOM, 0, 0, -Math.PI / 2, 0) });
    for (let i = 0; i < 8; i++) b.board('swCrateOld', 0, 0.148, -Z + 0.213 + i * 0.2875, L - 0.25, 0.028, 0.284, { bevel: 0.002 });
  }
}

/** Right leaf (hinge at the origin, y as in the box, closed towards -z, outside towards +x); hand -1: the left one */
export function leaf(root, hand = 1) {
  const b = hand > 0 ? root : root.frame(new THREE.Matrix4().makeScale(1, 1, -1)), p = 'pPaint', { plain } = root, [y0, y1] = LEAF_Y, z0 = -LEAF - 0.008, z1 = -0.014, h = y1 - y0;
  for (const [a, c] of [[z0, z0 + 0.075], [z1 - 0.06, z1]]) b.span(p, -0.05, 0, y0, y1, a, c, { bevel: 0.006 }); for (const [a, c] of [[y0, y0 + 0.075], [y1 - 0.075, y1]]) b.span(p, -0.05, -0.001, a, c, z0 + 0.075, z1 - 0.06, { bevel: 0.006 });
  // stamped panel: five broad beads across. Folds run along z, so the sheet is laid on its side
  const pw = LEAF - 0.129, ph = h - 0.15; b.add(p, sheet(ph, pw, plain ? 2 : 5, 0.03, {}), { matrix: new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0)).setPosition(-0.008, y0 + h / 2, z0 + 0.075) }); b.span('pInside', -0.051, -0.054, y0 + 0.02, y1 - 0.02, z0 + 0.02, z1 - 0.02, { bevel: 0 });
  // gasket: rubber lip all around, a little proud of the leaf
  const lip = (ya, yb, za, zb) => b.span('pRubber', -0.042, 0.004, ya, yb, za, zb, { bevel: 0.003 }); lip(y0 - 0.012, y1 + 0.012, z0 - 0.0105, z0 - 0.001); lip(y0 - 0.012, y1 + 0.012, z1 + 0.001, z1 + 0.012); lip(y0 - 0.012, y0 - 0.001, z0 - 0.001, z1 + 0.001); lip(y1 + 0.001, y1 + 0.012, z0 - 0.001, z1 + 0.001);
  const zc = (d) => d - (Z - 0.052); // z in the box -> z from the hinge
  for (const [k, d] of [0.29, 0.86].entries()) {
    const z = zc(d), x = 0.03; b.cyl('pGalv', [x, 0.115, z], [x, H - 0.088, z], 0.0165, { seg: 14 }); if (plain) continue;
    for (const [y, up] of [[0.112, 1], [H - 0.086, -1]]) { b.box('pGalv', x + 0.004, y - 0.022, z, 0.03, 0.044, 0.056, { bevel: 0.008 }); b.box('pGalv', x + 0.014, y + up * 0.004 - 0.009, z + 0.026, 0.018, 0.018, 0.036, { bevel: 0.004 }); }
    for (const y of [0.34, 0.92, 1.62, 2.28]) { b.box('pGalv', 0.004, y - 0.03, z, 0.007, 0.06, 0.1, { bevel: 0.002 }); b.lathe('pGalv', x, y - 0.024, z, [[0.0175, 0], [0.026, 0.002], [0.026, 0.046], [0.0175, 0.048]], { seg: 14 }); b.box('pGalv', x - 0.012, y - 0.02, z, 0.024, 0.04, 0.05, { bevel: 0.003 }); for (const q of [-1, 1]) b.bolt('pGalv', [0.0076, y, z + q * 0.038], [1, 0, 0], { r: 0.0075, washer: false }); }
    // handle: hub on the bar, flat lever that lies in its catch, flap above it
    const y = k ? 1.13 : 1.25, dir = k ? -1 : 1, grip = z + dir * 0.4; b.lathe('pGalv', x, y - 0.03, z, [[0.0175, 0], [0.024, 0], [0.024, 0.06], [0.0175, 0.06]], { seg: 14 }); b.box('pGalv', x + 0.017, y - 0.02, z + dir * 0.03, 0.014, 0.04, 0.075, { bevel: 0.004 }); b.cyl('pSteel', [x + 0.018, y - 0.026, z + dir * 0.045], [x + 0.018, y + 0.026, z + dir * 0.045], 0.006, { seg: 8 });
    b.box('pGalv', x + 0.018, y - 0.014, z + dir * 0.215, 0.01, 0.028, 0.35, { bevel: 0.004 }); b.pipe('pGalv', [[x + 0.018, y, grip - dir * 0.03], [x + 0.018, y, grip + dir * 0.1]], 0.012, { bend: 0.02 });
    const c = z + dir * 0.31; b.box('pGalv', 0.004, y - 0.055, c, 0.007, 0.11, 0.075, { bevel: 0.002 }); b.box('pGalv', 0.024, y - 0.03, c, 0.045, 0.012, 0.05, { bevel: 0.003 }); b.box('pGalv', 0.026, y + 0.02, c, 0.048, 0.006, 0.056, { bevel: 0.002, rotZ: -0.12 }); b.box('pGalv', 0.05, y - 0.016, c, 0.005, 0.042, 0.03, { bevel: 0.0015 }); for (const q of [-1, 1]) b.bolt('pGalv', [0.0076, y + q * 0.044, c + 0.02], [1, 0, 0], { r: 0.0065, washer: false });
    if (k) { b.cyl('pYellow', [0.055, y - 0.05, c + 0.006], [0.055, y + 0.032, c + 0.006], 0.0045, { seg: 7 }); b.box('pYellow', 0.055, y - 0.078, c + 0.006, 0.016, 0.03, 0.022, { bevel: 0.004 }); } // seal
  }
  // hinges: blade on the leaf, pin, lugs on the post
  for (const y of [0.36, 0.94, 1.66, 2.24]) { b.box(p, 0.006, y - 0.045, -0.07, 0.012, 0.09, 0.13, { bevel: 0.003 }); b.cyl('pGalv', [0.012, y - 0.075, 0.012], [0.012, y + 0.075, 0.012], 0.0125, { seg: 10 }); if (plain) continue; for (const q of [-1, 1]) { b.box(p, 0.006, y + q * 0.06 - 0.0125, 0.02, 0.05, 0.025, 0.044, { bevel: 0.004 }); b.bolt(p, [0.0126, y + q * 0.025, -0.09], [1, 0, 0], { r: 0.008, washer: false }); } }
}
/** Where a coat fails first: along the welds, at the foot and under the roof rail */
export const wear = (x, y) => Math.max(0, 0.95 - Math.abs(y - BOTTOM) / 0.09, 0.62 - Math.max(0, y - 0.1) / 0.75, 0.8 - Math.abs(y - TOP) / 0.07, 0.3 - Math.max(0, TOP - y) / 1.2);

/** Matrix of a leaf in the frame of the box: hand 1 = towards +z, angle 0 = shut */
export const hang = (hand, angle = 0) => M(HINGE[0], 0, hand * HINGE[1], 0, hand * angle, 0);
const DOOR = { ph: LEAF_Y[1] - LEAF_Y[0] - 0.15, mid: (LEAF_Y[0] + LEAF_Y[1]) / 2 }, doorFold = fold(DOOR.ph, 5, 0.03), side = fold(SIDE.w, SIDE.n, SIDE.deep);
/** Lettering of a box. at = matrix of the box, doors = [right leaf, left leaf] matrices in the box; o = { code: [letters, number], type, brand, color, mark } */
export function letter(t, at, doors, { code, type = '22G1', brand, color = 0xe8e4d6, big = 0.5, tare = '2.230', by = [1.6, 1.45] }) {
  const on = (x, y, z, turn) => at.clone().multiply(M(x, y, z, 0, turn, 0));
  for (const s of [-1, 1]) {
    const turn = s > 0 ? 0 : Math.PI, y0 = by[0], m = on(0, y0, s * (Z - 0.02), turn), o = (dx) => ({ color, cuts: { x: side.cuts.map((c) => c - dx) }, depth: (x) => side.depth(x + dx) }), put = (text, dx, y, height, more) => t.put(text, m.clone().multiply(M(dx, y - y0, 0)), { height, ...o(dx), ...more });
    if (brand) put(brand, -0.35, y0, big, { style: 'paint', gap: 0.06 }); put(code.join(' '), 2.62, 2.24, 0.1, { align: 'right' }); put(type, 2.62, 2.08, 0.1, { align: 'right' });
  }
  { const f = fold(W - 0.236, 9, 0.045), m = on(-X + 0.026, 2.25, 0, -Math.PI / 2); t.put(code.join(' '), m, { height: 0.1, color, cuts: { x: f.cuts }, depth: f.depth }); }
  const leafText = (hand, text, y, z, height, more = {}) => { const m = at.clone().multiply(doors[hand > 0 ? 0 : 1]).multiply(M(-0.008, y, -hand * z, 0, Math.PI / 2, 0)), off = y - DOOR.mid; t.put(text, m, { height, color, align: 'left', cuts: { y: doorFold.cuts.map((c) => c - off) }, depth: (x, yy) => doorFold.depth(yy + off), ...more }); };
  // right leaf seen from outside = hand +1? The reader looks to -x, so +z is on his left: number and weights go on the leaf at -z.
  leafText(-1, code[0], 2.21, 0.82, 0.1); leafText(-1, code[1], 2.05, 0.82, 0.1); leafText(-1, type, 1.86, 0.82, 0.1);
  [['MAX. GROSS', '30.480 KG'], ['TARE', `${tare} KG`], ['NET', '28.250 KG'], ['CU. CAP.', '33,2 CU.M']].forEach(([a, c], i) => { leafText(-1, a, 1.55 - i * 0.085, 0.82, 0.036, { style: 'paint' }); leafText(-1, c, 1.55 - i * 0.085, 0.5, 0.036, { style: 'paint' }); });
}
/** Data plate on the left leaf (hand +1) */
export function plate(b, t, m) { if (b.plain) return; const f = b.frame(m); f.box('pPlate', -0.002, 0.52, -0.6, 0.004, 0.16, 0.2, { bevel: 0 }); for (const y of [0.535, 0.665]) for (const z of [-0.51, -0.69]) f.bolt('pSteel', [0, y, z], [1, 0, 0], { r: 0.004, washer: false }); }
export function plateText(t, at, m, n) { const q = (y, text, height) => t.put(text, at.clone().multiply(m).multiply(M(0.0005, y, -0.6, 0, Math.PI / 2, 0)), { height, style: 'paint', color: 0x1c1d1e, gap: 0.05 }); q(0.655, 'CSC SAFETY APPROVAL', 0.0105); ['DATE MANUFACTURED 04 / 98', `IDENTIFICATION NO. ${n}`, 'MAXIMUM GROSS WEIGHT 30.480 KG', 'ALLOWABLE STACKING 192.000 KG', 'RACKING TEST LOAD 15.240 KG'].forEach((s, i) => q(0.632 - i * 0.019, s, 0.0068)); }
