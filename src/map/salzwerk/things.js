// Things no free scan exists for, built from the shapes of shapes.js. Every function takes a bench b or a frame b.at(x, y, z, turn) first and builds around the origin of it:
// standing things on y 0 around their middle, wall things with their back at z 0, looking to +z. Sizes are true; nothing collides.
import * as THREE from 'three';
const TAU = Math.PI * 2, spin = (x, y, z, turn) => new THREE.Matrix4().makeRotationZ(turn).setPosition(x, y, z);
/** Cast iron radiator on the wall, 60 cm high: n sections of 60 mm, valve on the right, feet, pipes into the floor */
export function radiator(b, n = 12, { mat = 'swCream', h = 0.58 } = {}) {
  const w = n * 0.06; for (let i = 0; i < n; i++) { const x = -w / 2 + 0.03 + i * 0.06; for (const z of [0.07, 0.115, 0.16]) b.box(mat, x, 0.115, z, 0.034, h - 0.03, 0.03, { bevel: 0.012 }); for (const y of [0.1, h + 0.055]) b.box(mat, x, y, 0.115, 0.056, 0.05, 0.13, { bevel: 0.018 }); }
  for (const s of [-1, 1]) b.box(mat, s * (w / 2 - 0.09), 0, 0.115, 0.03, 0.11, 0.1, { bevel: 0.01 }); for (const y of [0.125, h + 0.08]) b.cyl(mat, [-w / 2 - 0.01, y, 0.115], [w / 2 + 0.01, y, 0.115], 0.021);
  b.pipe('swCream', [[w / 2, h + 0.08, 0.115], [w / 2 + 0.09, h + 0.08, 0.115], [w / 2 + 0.09, 0, 0.115]], 0.011, { bend: 0.03 }); b.pipe('swCream', [[w / 2, 0.125, 0.115], [w / 2 + 0.05, 0.125, 0.115], [w / 2 + 0.05, 0, 0.115]], 0.011, { bend: 0.03 });
  b.cyl('swBrass', [w / 2 + 0.02, h + 0.08, 0.115], [w / 2 + 0.055, h + 0.08, 0.115], 0.017, { seg: 8 }); b.cyl('swBakelite', [w / 2 + 0.09, h + 0.09, 0.115], [w / 2 + 0.09, h + 0.135, 0.115], 0.022, { seg: 12 });
}
/** Pressure gauge looking to +z, r = radius of the case; at 0..1 = needle. Stub and tap hang below it. */
export function gauge(b, r = 0.05, { at = 0.02, stem = 0.08 } = {}) {
  b.lathe('swBlack', 0, 0, 0, [[0, 0], [r, 0], [r * 1.03, 0.004], [r * 1.03, 0.032], [r * 0.95, 0.036], [r * 0.9, 0.031]], { rotX: Math.PI / 2, seg: 28 }); b.lathe('swDial', 0, 0, 0.029, [[r * 0.93, 0], [0, 0.0005]], { rotX: Math.PI / 2, seg: 24, shadow: false });
  if (!b.plain) for (let i = 0; i <= 10; i++) { const a = (-0.375 + 0.75 * (i / 10)) * TAU, l = i % 5 ? 0.09 : 0.17; b.box('swShadow', 0, -r * l / 2, 0, r * 0.028, r * l, 0.0006, { shadow: false, matrix: spin(Math.sin(a) * r * (0.85 - l / 2), Math.cos(a) * r * (0.85 - l / 2), 0.0305, -a) }); }
  const a = (-0.375 + 0.75 * at) * TAU; b.box('swShadow', 0, -r * 0.45, 0, r * 0.05, r * 0.9, 0.001, { shadow: false, matrix: spin(Math.sin(a) * r * 0.27, Math.cos(a) * r * 0.27, 0.0325, -a) }); b.lathe('swBrass', 0, 0, 0.0325, [[r * 0.1, 0], [r * 0.08, 0.003], [0, 0.004]], { rotX: Math.PI / 2, seg: 12, shadow: false });
  if (stem) { b.cyl('swBrass', [0, -r * 0.98, 0.016], [0, -r - stem, 0.016], 0.007, { seg: 8 }); b.box('swBrass', 0, -r - 0.025, 0.016, 0.02, 0.016, 0.02, { bevel: 0.003 }); }
}
/** Hand wheel around the origin, axle along y, r = radius */
export function wheel(b, r = 0.14, { mat = 'swRed', spokes = 5 } = {}) {
  const ring = []; for (let i = 0; i <= 10; i++) { const a = (i / 10) * TAU; ring.push([r + Math.cos(a) * r * 0.085, Math.sin(a) * r * 0.085]); } b.lathe(mat, 0, 0, 0, ring, { seg: 36 }); b.cyl(mat, [0, -r * 0.14, 0], [0, r * 0.14, 0], r * 0.17, { seg: 14 });
  for (let i = 0; i < spokes; i++) { const a = (i / spokes) * TAU; b.cyl(mat, [Math.cos(a) * r * 0.12, 0, Math.sin(a) * r * 0.12], [Math.cos(a) * r * 0.96, 0, Math.sin(a) * r * 0.96], r * 0.06, { seg: 8 }); } b.bolt('swSteel', [0, r * 0.14, 0], [0, 1, 0], { r: r * 0.09 });
}
/** Gate valve in a pipe along x with radius r: body, flanges, bonnet, rising stem, hand wheel on top. Pipe axis at y 0. */
export function valve(b, r = 0.08, { mat = 'swTeal', wheelMat = 'swRed' } = {}) {
  const l = r * 2.1; b.cyl(mat, [-l, 0, 0], [l, 0, 0], r * 1.12, { seg: 24 }); b.lathe(mat, 0, 0, 0, [[0, -r * 1.45], [r * 0.8, -r * 1.4], [r * 1.25, -r * 0.9], [r * 1.3, 0], [r * 1.2, r * 1.2], [r * 0.95, r * 1.75], [r * 0.95, r * 1.9]], { seg: 28 });
  for (const s of [-1, 1]) b.flange(mat, [s * (l + 0.004), 0, 0], [1, 0, 0], r); b.flange(mat, [0, r * 2.02, 0], [0, 1, 0], r * 0.8, { bolts: 6 }); b.lathe(mat, 0, r * 2.15, 0, [[r * 0.95, 0], [r * 0.6, r * 0.7], [r * 0.32, r * 1], [r * 0.32, r * 1.5], [0, r * 1.5]], { seg: 20 });
  for (const s of [-1, 1]) b.box(mat, s * r * 0.55, r * 2.9, 0, r * 0.16, r * 1.9, r * 0.34, { bevel: 0.004 }); b.box(mat, 0, r * 4.7, 0, r * 1.4, r * 0.24, r * 0.46, { bevel: 0.006 }); b.cyl('swSteel', [0, r * 3.4, 0], [0, r * 6.3, 0], r * 0.14, { seg: 10 }); wheel(b.at(0, r * 5.15, 0), r * 1.45, { mat: wheelMat });
}
/** Steel filing cabinet, 4 drawers for A4 files, 0.46 x 1.32 x 0.62, its middle at the origin, front to +z. open: [drawer 0 = lowest, metres] */
export function filingCabinet(b, { mat = 'swGrey', open = null, dent = 0 } = {}) {
  const w = 0.46, h = 1.32, d = 0.62, t = 0.012; b.box('swShadow', 0, 0, -0.01, w - 0.03, 0.05, d - 0.05); for (const s of [-1, 1]) b.box(mat, s * (w / 2 - t / 2), 0.05, 0, t, h - 0.05, d, { bevel: 0.003 }); b.box(mat, 0, h - 0.02, 0, w - t * 2, 0.02, d, { bevel: 0.003 }); b.box(mat, 0, 0.05, -d / 2 + 0.005, w - t * 2, h - 0.07, 0.01); b.box(mat, 0, 0.05, 0, w - t * 2, 0.012, d - 0.03);
  for (let i = 0; i < 4; i++) {
    const y = 0.066 + i * 0.309, out = open?.[0] === i ? open[1] : dent * (i % 2) * 0.004, z = d / 2 - 0.009 + out; b.box(mat, 0, y, z, w - t * 2 - 0.005, 0.303, 0.018, { bevel: 0.004 }); b.box('swShadow', 0, y + 0.004, d / 2 - 0.03 + Math.min(out, 0), w - t * 2 - 0.001, 0.3, 0.01, { shadow: false });
    b.box('swAlu', 0, y + 0.19, z + 0.014, 0.15, 0.012, 0.014, { bevel: 0.004 }); b.box('swAlu', 0, y + 0.225, z + 0.0115, 0.082, 0.044, 0.005, { shadow: false }); b.box('swLabel', 0, y + 0.23, z + 0.0143, 0.07, 0.034, 0.0006, { shadow: false }); if (i === 3) { b.cyl('swSteel', [w / 2 - 0.05, y + 0.26, z + 0.008], [w / 2 - 0.05, y + 0.26, z + 0.013], 0.009, { seg: 14 }); }
    if (out > 0.05) { b.box(mat, 0, y + 0.012, z - out / 2 - 0.009, w - 0.06, 0.006, out); for (const s of [-1, 1]) b.box(mat, s * (w / 2 - 0.035), y + 0.012, z - out / 2 - 0.009, 0.004, 0.2, out); let k = z - 0.03; while (k > d / 2 + 0.01) { b.box(b.random() < 0.3 ? 'swCarton' : 'swPaper', b.random(-0.006, 0.006), y + 0.02, k, w - 0.1, b.random(0.215, 0.235), 0.004, { rotX: b.random(-0.12, 0.02) }); k -= b.random(0.012, 0.03); } }
  }
}
/** Desk telephone of the seventies: sloped case, dial or keys, handset on the cradle, spiral cord */
export function telephone(b, { mat = 'swBakelite', off = false } = {}) {
  b.lathe(mat, 0, 0.004, 0, [[0.108, 0], [0.112, 0.012], [0.1, 0.045], [0.062, 0.085], [0.05, 0.094], [0, 0.094]], { seg: 4, rotY: Math.PI / 4 }); b.box(mat, 0, 0, 0, 0.166, 0.014, 0.166, { bevel: 0.006 });
  const lean = 0.978, up = Math.cos(lean), out = Math.sin(lean), on = (u, v, h) => [u, 0.0725 + v * out + h * up, 0.0597 - v * up + h * out], disc = (m, u, v, h, p, seg) => b.lathe(m, ...on(u, v, h), p, { rotX: lean, seg, shadow: false });
  disc('swDial', 0, 0, -0.002, [[0.029, 0], [0.029, 0.003], [0, 0.0032]], 28); disc('swAlu', 0, 0, 0.001, [[0.0275, 0], [0.0275, 0.003], [0.025, 0.0042], [0.0085, 0.0042], [0, 0.0046]], 28); if (!b.plain) for (let i = 0; i < 10; i++) disc('swShadow', Math.cos(0.5 + i * 0.52) * 0.0195, Math.sin(0.5 + i * 0.52) * 0.0195, 0.0051, [[0.0036, 0], [0, 0.0003]], 9);
  const h = off ? b.at(0.2, -0.082, 0.06, 0.9) : b; for (const s of [-1, 1]) { if (!off) for (const z of [-0.022, 0.022]) b.box(mat, s * 0.052, 0.09, z - 0.02, 0.012, 0.02, 0.01, { bevel: 0.003 }); h.lathe(mat, s * 0.088, 0.086, -0.02, [[0, 0], [0.026, 0.002], [0.029, 0.01], [0.024, 0.028], [0.012, 0.038]], { seg: 18 }); } h.pipe(mat, [[-0.088, 0.118, -0.02], [-0.06, 0.132, -0.02], [0.06, 0.132, -0.02], [0.088, 0.118, -0.02]], 0.0125, { bend: 0.02, seg: 8 });
  if (!b.plain) b.cable('swRubber', [-0.088, 0.09, -0.02], [-0.07, 0.03, -0.09], 0.0035, { sag: 0.04 });
}
/** Office swivel chair: five feet on castors, gas column, seat and back in worn cloth */
export function swivelChair(b, { mat = 'swFabric', turn = 0.4 } = {}) {
  for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + 0.2, c = Math.cos(a), s = Math.sin(a); b.cyl('swBlack', [c * 0.03, 0.115, s * 0.03], [c * 0.28, 0.078, s * 0.28], 0.016, { seg: 8 }); b.cyl('swRubber', [c * 0.29 - s * 0.016, 0.027, s * 0.29 + c * 0.016], [c * 0.29 + s * 0.016, 0.027, s * 0.29 - c * 0.016], 0.027, { seg: 14 }); b.cyl('swBlack', [c * 0.288, 0.045, s * 0.288], [c * 0.288, 0.086, s * 0.288], 0.007); }
  b.cyl('swBlack', [0, 0.08, 0], [0, 0.26, 0], 0.028); b.cyl('swSteel', [0, 0.26, 0], [0, 0.4, 0], 0.014); const t = b.at(0, 0, 0, turn); t.box('swBlack', 0, 0.395, 0, 0.2, 0.03, 0.22, { bevel: 0.008 }); t.box(mat, 0, 0.42, 0, 0.45, 0.075, 0.44, { bevel: 0.034 });
  t.pipe('swBlack', [[0, 0.41, -0.1], [0, 0.41, -0.255], [0, 0.72, -0.265]], 0.013, { bend: 0.06 }); t.box(mat, 0, 0.62, -0.235, 0.4, 0.32, 0.06, { bevel: 0.028, rotX: -0.08 });
}
/** Transport crate of boards, w x h x d standing at the origin: boards 16 mm, battens 22 x 70 with nails, lid, skids. open 0..1 slides the lid aside. More than 100 pieces: 5000 triangles on a computer, a few hundred on phones. */
export function crate(b, w = 1.2, h = 1.2, d = 1.2, { mat = 'swCrate', open = 0 } = {}) {
  const t = 0.016, k = 0.022, lath = 0.07, foot = 0.06, H = h - foot - t - k, inner = [w - 2 * (t + k), d - 2 * (t + k)], rows = Math.max(2, Math.round(H / 0.135)), step = H / rows, gap = () => b.random(0.002, 0.007);
  for (const s of [-1, 1]) b.board('swTimber', s * (w / 2 - 0.09), 0, 0, 0.08, foot, d - 0.01, { bevel: 0.004 });
  if (b.plain) { b.board(mat, 0, foot, 0, w - 2 * k, H, d - 2 * k); b.board(mat, 0, h - t - k, 0, w, t + k, d); for (const s of [-1, 1]) for (const e of [-1, 1]) { b.board(mat, e * (w / 2 - lath / 2), foot, s * (d / 2 - k / 2), lath, H, k); b.board(mat, s * (w / 2 - k / 2), foot, e * (d / 2 - lath / 2 - k), k, H, lath); } return; }
  for (const s of [-1, 1]) for (let i = 0; i < rows; i++) { b.board(mat, 0, foot + i * step, s * (d / 2 - k - t / 2), w - 2 * k, step - gap(), t); b.board(mat, s * (w / 2 - k - t / 2), foot + i * step, 0, t, step - gap(), d - 2 * (k + t) - 0.002); }
  b.box('swShadow', 0, foot + 0.02, 0, inner[0] - 0.004, 0.01, inner[1] - 0.004, { shadow: false }); if (!open) b.box('swShadow', 0, foot + H - 0.02, 0, inner[0] - 0.004, 0.01, inner[1] - 0.004, { shadow: false });
  const nail = (p, dir) => b.bolt('swSteel', p, dir, { r: 0.0032, washer: false }); for (const s of [-1, 1]) {
    for (const e of [-1, 1]) { b.board(mat, e * (w / 2 - lath / 2), foot, s * (d / 2 - k / 2), lath, H, k); b.board(mat, s * (w / 2 - k / 2), foot, e * (d / 2 - lath / 2 - k), k, H, lath); for (let i = 0; i < rows; i++) { nail([e * (w / 2 - lath / 2) + 0.012, foot + (i + 0.5) * step, s * d / 2], [0, 0, s]); nail([s * w / 2, foot + (i + 0.5) * step, e * (d / 2 - lath / 2 - k) + 0.01], [s, 0, 0]); } }
    for (const y of [foot, foot + H - lath]) { b.board(mat, 0, y, s * (d / 2 - k / 2), w - 2 * lath - 0.002, lath, k); b.board(mat, s * (w / 2 - k / 2), y, 0, k, lath, d - 2 * (lath + k) - 0.002); }
    const L = Math.hypot(w - 2 * lath, H - 2 * lath) - 0.085, a = Math.atan2(H - 2 * lath, w - 2 * lath); b.board(mat, 0, foot + H / 2 - lath / 2, s * (d / 2 - k / 2 - 0.001), L, lath, k - 0.002, { rotZ: s * a });
  }
  const lid = b.at(open * w * 0.5, open * 0.02, open * d * 0.12, open * 0.3), n = Math.max(2, Math.round(d / 0.14)), q = d / n; for (let i = 0; i < n; i++) lid.board(mat, 0, h - t - k, -d / 2 + (i + 0.5) * q, w, t, q - gap()); for (const s of [-1, 1]) { lid.board(mat, s * (w / 2 - 0.14), h - k, 0, lath, k, d - 0.02); if (!open) for (let i = 0; i < n; i++) nail([s * (w / 2 - 0.14), h, -d / 2 + (i + 0.5) * q], [0, 1, 0]); }
}
/** Euro pallet, 1.2 x 0.144 x 0.8: five top boards, three crosswise, nine blocks, three runners */
export function pallet(b, { mat = 'swCrateOld' } = {}) {
  for (const z of [-0.3275, 0, 0.3275]) { const w = z ? 0.1 : 0.145; b.board(mat, 0, 0, z, 1.2, 0.022, w); for (const x of [-0.5275, 0, 0.5275]) b.board('swTimber', x, 0.022, z, 0.145, 0.078, w); } for (const x of [-0.5275, 0, 0.5275]) b.board(mat, x, 0.1, 0, 0.145, 0.022, 0.8);
  for (const [z, w] of [[-0.3275, 0.145], [-0.18, 0.1], [0, 0.145], [0.18, 0.1], [0.3275, 0.145]]) { b.board(mat, 0, 0.122, z, 1.2, 0.022, w); for (const x of [-0.5275, 0, 0.5275]) b.bolt('swSteel', [x + 0.03, 0.144, z + 0.02], [0, 1, 0], { r: 0.0035, washer: false }); }
}
/** Cable drum on its edge, axle along z: r = radius, w = overall width; full 0..1 = how much cable is left */
/** One board of a round flange, sawn along the circle: lies along x between the heights lo and hi, thick in z. The grain runs along it, `no` picks its place in the picture */
function round(R, lo, hi, thick, no) {
  const line = [], k = 5, x = (y) => Math.sqrt(Math.max(1e-5, R * R - y * y)); for (let i = 0; i <= k; i++) { const y = lo + ((hi - lo) * i) / k; line.push([x(y), y]); } for (let i = k; i >= 0; i--) { const y = lo + ((hi - lo) * i) / k; line.push([-x(y), y]); }
  const pos = [], nor = [], uv = [], h = thick / 2, m = (lo + hi) / 2, u = 8 * (no % 7) + 0.13 * no, v = 8 * (no % 5), put = (px, py, pz, n, s = 0) => { pos.push(px, py, pz); nor.push(...n); uv.push((px + s) / 1.2 + u + 4, (py - lo + s) / 1.2 + v + 1); };
  for (let i = 0; i < line.length; i++) { const [ax, ay] = line[i], [bx, by] = line[(i + 1) % line.length]; for (const f of [1, -1]) for (const [px, py] of f > 0 ? [[0, m], [ax, ay], [bx, by]] : [[0, m], [bx, by], [ax, ay]]) put(px, py, f * h, [0, 0, f]); const dx = by - ay, dy = ax - bx, l = Math.hypot(dx, dy) || 1, n = [dx / l, dy / l, 0]; for (const [px, py, pz] of [[ax, ay, h], [ax, ay, -h], [bx, by, -h], [ax, ay, h], [bx, by, -h], [bx, by, h]]) put(px, py, pz, n, pz); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); return g;
}
export function cableDrum(b, r = 0.8, w = 0.9, { mat = 'swCrateOld', full = 0.6 } = {}) {
  const t = 0.032, core = r * 0.42, n = Math.round((2 * r) / 0.14); for (const s of [-1, 1]) for (const [lay, turn] of [[0, 0], [1, Math.PI / 2]]) for (let i = 0; i < n; i++) { const a = -r + (i + 0.5) * ((2 * r) / n), R = r - 0.005, lo = Math.max(-R, a - r / n + 0.0015), hi = Math.min(R, a + r / n - 0.0015); b.frame(spin(0, r, s * (w / 2 - t / 2 - lay * t), turn)).add(mat, round(R, lo, hi, t - 0.001, i + lay * 40), { uv: false, shadow: true }); }
  const hoop = [[r - 0.004, -0.02], [r + 0.004, -0.02], [r + 0.004, 0.02], [r - 0.004, 0.02]]; for (const s of [-1, 1]) { b.lathe('galvanisedOld', 0, r, s * (w / 2 - 0.032), hoop, { rotX: Math.PI / 2, seg: 48 }); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; b.bolt('swSteel', [Math.cos(a) * r * 0.5, r + Math.sin(a) * r * 0.5, s * w / 2], [0, 0, s], { r: 0.014 }); } b.cyl('swShadow', [0, r, s * (w / 2 - 0.02)], [0, r, s * (w / 2 + 0.0048)], 0.045, { seg: 18 }); b.lathe('swSteel', 0, r, s * (w / 2 + 0.0005), [[0.045, 0], [0.075, 0], [0.075, 0.006], [0.045, 0.006]], { rotX: s * Math.PI / 2, seg: 20 }); }
  b.cyl(mat, [0, r, -w / 2 + 2 * t], [0, r, w / 2 - 2 * t], core, { seg: 28 }); const layers = Math.floor((full * (r * 0.9 - core)) / 0.05); if (layers > 0) { const p = [], W = w - 4 * t - 0.01, k = Math.floor(W / 0.05), R = core + layers * 0.05; for (let i = 0; i <= k * (b.plain ? 1 : 4); i++) { const f = i / (b.plain ? 1 : 4); p.push([R - 0.025 + Math.abs(Math.sin(f * Math.PI)) * 0.025, -W / 2 + (f * W) / k]); } b.lathe('swRubber', 0, r, 0, p, { rotX: Math.PI / 2, seg: 40 }); }
}
/** Mooring bollard, cast steel, 0.55 high, with two turns of rope when rope is true */
export function bollard(b, { mat = 'swBlack', rope = false } = {}) {
  b.box(mat, 0, 0, 0, 0.56, 0.035, 0.56, { bevel: 0.012 }); for (const x of [-1, 1]) for (const z of [-1, 1]) b.bolt('galvanisedOld', [x * 0.22, 0.035, z * 0.22], [0, 1, 0], { r: 0.022 }); b.lathe(mat, 0, 0.035, 0, [[0.2, 0], [0.165, 0.03], [0.14, 0.1], [0.135, 0.3], [0.15, 0.36], [0.215, 0.41], [0.235, 0.45], [0.22, 0.49], [0.12, 0.515], [0, 0.52]], { seg: 36 });
  if (rope) for (let i = 0; i < 3; i++) { const q = []; for (let k = 0; k <= 8; k++) { const a = (k / 8) * TAU; q.push([0.165 + Math.cos(a) * 0.024, 0.16 + i * 0.049 + Math.sin(a) * 0.024]); } b.lathe('swRope', 0, 0, 0, q, { seg: 32, rotZ: 0.03 * (i - 1) }); }
}
/** Rope laid down in rings, r = outer radius */
export function ropeCoil(b, r = 0.35, { thick = 0.022, turns = 9 } = {}) {
  for (let i = 0; i < turns; i++) { const R = r - thick - (i % 4) * thick * 1.9, y = thick + Math.floor(i / 4) * thick * 1.7, q = []; for (let k = 0; k <= 7; k++) { const a = (k / 7) * TAU; q.push([R + Math.cos(a) * thick, Math.sin(a) * thick]); } b.lathe('swRope', b.random(-0.012, 0.012), y, b.random(-0.012, 0.012), q, { seg: 30, rotX: b.random(-0.02, 0.02) }); }
}
/** Row of books standing on a shelf along x from 0 to w */
export function bookRow(b, w = 0.8, { h = 0.24, d = 0.17, mats = ['swBlue', 'swRed', 'swGreen', 'swBlack', 'swOchre', 'swLeather', 'swCarton'] } = {}) {
  let x = 0; while (x < w - 0.05) { const t = b.random(0.018, 0.05), H = h * b.random(0.78, 1), D = d * b.random(0.82, 1), lean = b.random() < 0.08 ? -0.14 : 0, m = mats[Math.floor(b.random(0, mats.length - 0.01))], c = b.at(x + t / 2, 0, D / 2), q = { rotZ: lean, shadow: false }; if (b.plain) { c.box(m, 0, 0, 0, t, H, D); x += t; continue; }
    c.box('swPaper', 0, 0.003, -0.003, t - 0.0095, H - 0.006, D - 0.008, q); for (const s of [-1, 1]) c.box(m, s * (t / 2 - 0.0015), 0, 0, 0.003, H, D, q); c.box(m, 0, 0, D / 2 - 0.002, t, H, 0.004, q); if (b.random() < 0.6) c.box('swBrass', 0, H * 0.72, D / 2 + 0.0004, t * 0.7, 0.004, 0.0009, q); x += t + 0.0015 + (lean ? 0.03 : 0); }
}
/** Row of lever arch files on a shelf along x from 0 to w: 8 cm wide, 32 high, label and finger ring on the back */
export function fileRow(b, w = 0.8, { gaps = 0.1, mats = ['swBlack', 'swBlack', 'swGrey', 'swBlue', 'swGreen'] } = {}) {
  for (let x = 0; x < w - 0.078; x += 0.0795) { if (b.random() < gaps) continue; const m = mats[Math.floor(b.random(0, mats.length - 0.01))], c = b.at(x + 0.039, 0, 0.143 + b.random(-0.012, 0.004)); if (b.plain) { c.box(m, 0, 0, 0, 0.076, 0.318, 0.28); continue; } c.box('swPaper', 0, 0.006, -0.012, 0.066, 0.297, 0.25, { shadow: false }); for (const s of [-1, 1]) c.box(m, s * 0.0375, 0, 0, 0.0025, 0.318, 0.285); c.box(m, 0, 0, 0.141, 0.0775, 0.318, 0.003); c.box('swLabel', 0, 0.12, 0.1431, 0.052, 0.17, 0.0006, { shadow: false }); c.lathe('swSteel', 0, 0.06, 0.1427, [[0.011, 0], [0.0145, 0], [0.0145, 0.0012], [0.011, 0.0012]], { rotX: Math.PI / 2, seg: 14, shadow: false }); c.lathe('swShadow', 0, 0.06, 0.1427, [[0.011, 0.0003], [0, 0.0004]], { rotX: Math.PI / 2, seg: 12, shadow: false }); }
}
/** Light switch (or socket) of the seventies with its conduit up the wall, `up` metres long */
export function wallSwitch(b, { socket = false, up = 0 } = {}) {
  b.box('swPlastic', 0, -0.041, 0.016, 0.082, 0.082, 0.032, { bevel: 0.006 }); if (socket) { b.lathe('swPlastic', 0, 0, 0.0322, [[0.024, 0], [0.024, 0.003], [0.021, 0.003], [0.02, 0.0005], [0, 0.0005]], { rotX: Math.PI / 2, seg: 20, shadow: false }); for (const s of [-1, 1]) b.cyl('swShadow', [s * 0.0095, 0, 0.0322], [s * 0.0095, 0, 0.0334], 0.0026, { seg: 8 }); } else b.box('swPlastic', 0, -0.024, 0.034, 0.03, 0.048, 0.008, { bevel: 0.002, rotX: 0.09 });
  if (up) { b.cyl('swPlastic', [0, 0.04, 0.012], [0, up, 0.012], 0.009, { seg: 8 }); for (let y = 0.25; y < up; y += 0.45) b.box('swPlastic', 0, y, 0.011, 0.034, 0.014, 0.022, { bevel: 0.002 }); }
}
/** Fluorescent fitting under a ceiling, middle at the origin, along x, hanging down: tray, two tubes, end caps. on: lit */
export function tubeLight(b, l = 1.26, { on = false, one = false } = {}) {
  b.box('swWhite', 0, -0.055, 0, l, 0.055, 0.13, { bevel: 0.006 }); for (const z of one ? [0] : [-0.036, 0.036]) { b.cyl(on ? 'swTubeOn' : 'swLampOff', [-l / 2 + 0.05, -0.082, z], [l / 2 - 0.05, -0.082, z], 0.013, { seg: 10, shadow: false }); for (const s of [-1, 1]) b.box('swPlastic', s * (l / 2 - 0.035), -0.098, z, 0.02, 0.045, 0.03, { bevel: 0.003 }); }
}
/** Door handle with plate on a door leaf that looks to +z; side: where the lever points */
export function doorHandle(b, { side = 1, mat = 'swAlu' } = {}) {
  b.box(mat, 0, -0.155, 0.003, 0.038, 0.22, 0.006, { bevel: 0.0028 }); b.cyl(mat, [0, 0, 0.006], [0, 0, 0.05], 0.009); b.pipe(mat, [[0, 0, 0.044], [side * 0.03, 0, 0.05], [side * 0.125, 0, 0.05]], 0.0095, { bend: 0.012 }); b.cyl('swShadow', [0, -0.075, 0.0055], [0, -0.075, 0.0066], 0.0055, { seg: 10 }); b.box('swShadow', 0, -0.095, 0.0058, 0.003, 0.018, 0.0008, { shadow: false }); for (const y of [0.05, -0.14]) b.bolt('swSteel', [0, y, 0.006], [0, 0, 1], { r: 0.004, washer: false });
}
