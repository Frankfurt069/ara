// Steel for bridges, roofs and masts: rolled sections between two points, gratings, stairs, motors, cable trays. Pictures only, nothing collides.
import * as THREE from 'three';
const V = (p) => new THREE.Vector3(...p);
/** Frame whose x axis runs from p to q with the origin half way; y looks up as far as it can */
export function between(b, p, q, up = [0, 1, 0]) {
  const A = V(p), B = V(q), x = B.clone().sub(A), l = x.length(); x.divideScalar(l); const y = V(up); if (Math.abs(y.dot(x)) > 0.99) y.set(0, 0, 1); const z = new THREE.Vector3().crossVectors(x, y).normalize(); y.crossVectors(z, x);
  const f = b.frame(new THREE.Matrix4().makeBasis(x, y, z).setPosition(A.add(B).multiplyScalar(0.5))); f.long = l; return f;
}
/** Section from p to q, the line in the middle of its height. kind I, U (web at the line, opens to side), L (upright leg at the line, other leg below to side), F flat. h high, w wide, t thick */
export function bar(b, m, kind, p, q, h, w = 0.05, { t = 0.008, up, side = 1, top = false, ...o } = {}) {
  const f = between(b, p, q, up), l = f.long; o.shadow ??= h > 0.045; if (b.plain && kind !== 'F') { f.box(m, 0, -h / 2, kind === 'I' ? 0 : (side * w) / 2, l, h, kind === 'I' ? w : w * 0.7, o); return f; }
  if (kind === 'I') { f.box(m, 0, -h / 2 + t * 1.3, 0, l, h - t * 2.6, t, o); for (const s of [0, 1]) f.box(m, 0, s ? h / 2 - t * 1.3 : -h / 2, 0, l, t * 1.3, w, { bevel: 0.003, ...o }); }
  else if (kind === 'U') { f.box(m, 0, -h / 2, (side * t) / 2, l, h, t, o); for (const s of [0, 1]) f.box(m, 0, s ? h / 2 - t : -h / 2, side * (t + (w - t) / 2), l, t, w - t, o); }
  else if (kind === 'L') { f.box(m, 0, -h / 2, (side * t) / 2, l, h, t, o); f.box(m, 0, top ? h / 2 - t : -h / 2, side * (t + (w - t) / 2), l, t, w - t, o); }
  else f.box(m, 0, -h / 2, 0, l, h, w, o); return f;
}
/** Grating with its top at y: flat bars across x every `pitch`, rods along x. w along x, d along z; matrix optional. Bars are 6 mm, a little stronger than real ones, so that they stay calm from afar. */
export function grid(b, m, x, y, z, w, d, { pitch = 0.045, high = 0.03, frame = true, matrix } = {}) {
  if (b.plain) { b.box('swChecker', x, y - high, z, w, high, d, { matrix }); return; } const pos = [], n = Math.max(1, Math.round(w / pitch)), k = Math.max(1, Math.round(d / 0.11)), quad = (A, B, C, D) => pos.push(...A, ...B, ...C, ...A, ...C, ...D);
  for (let i = 1; i < n; i++) { const a = x - w / 2 + (i * w) / n - 0.003, c = a + 0.006, z0 = z - d / 2 + 0.004, z1 = z + d / 2 - 0.004, l = y - high; quad([a, y, z1], [c, y, z1], [c, y, z0], [a, y, z0]); quad([a, l, z0], [a, l, z1], [a, y, z1], [a, y, z0]); quad([c, l, z1], [c, l, z0], [c, y, z0], [c, y, z1]); quad([a, l, z0], [c, l, z0], [c, l, z1], [a, l, z1]); }
  for (let i = 1; i < k; i++) { const a = z - d / 2 + (i * d) / k - 0.0035, c = a + 0.007, x0 = x - w / 2 + 0.004, x1 = x + w / 2 - 0.004, t = y - 0.0045, l = y - 0.013; quad([x0, t, c], [x1, t, c], [x1, t, a], [x0, t, a]); quad([x0, l, c], [x1, l, c], [x1, t, c], [x0, t, c]); quad([x1, l, a], [x0, l, a], [x0, t, a], [x1, t, a]); quad([x0, l, a], [x1, l, a], [x1, l, c], [x0, l, c]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); b.add(m, g, { matrix, shadow: true }); if (!frame) return;
  for (const s of [-1, 1]) { b.box(m, x, y - high, z + s * (d / 2 - 0.0025), w, high, 0.005, { matrix, shadow: false }); b.box(m, x + s * (w / 2 - 0.0025), y - high, z, 0.005, high, d - 0.01, { matrix, shadow: false }); }
}
/** Stairs of layout.js in steel: channels, grating treads with a chequered nose, two rails on posts. The body of it stays with Builder.stairs. */
export function steelStairs(b, { x, z, dir: [dx, dz], width, height, run, y = 0 }, { paint = 'swGrey', rail = 'swOchre', step = 'galvanised', pad = true } = {}) {
  const f = b.at(x, y, z, Math.atan2(-dz, dx)), n = Math.round(height / 0.18), rise = height / n, go = run / n, w = width, a = Math.atan2(height, run); // local x climbs
  for (const s of [-1, 1]) {
    const o = s * (w / 2 + 0.008); bar(f, paint, 'U', [-0.02, -0.02, o], [run - 0.02, height - 0.03, o], 0.2, 0.06, { side: s, t: 0.009 });
    const tube = (up, r, m = rail) => f.cyl(m, [0, up, o + s * 0.03], [run, height + up, o + s * 0.03], r, { seg: 12 }); tube(1, 0.022); tube(0.55, 0.014);
    const posts = Math.max(2, Math.round(run / 1.3)); for (let i = 0; i <= posts; i++) { const u = (run * i) / posts, h = (u * height) / run; f.cyl(rail, [u, h - 0.05, o + s * 0.03], [u, h + 1, o + s * 0.03], 0.019, { seg: 10 }); if (!b.plain) { f.box(paint, u, h - 0.1, o + s * 0.011, 0.1, 0.14, 0.008, { rotZ: a }); for (const e of [-0.03, 0.03]) f.bolt('swSteel', [u + e, h - 0.03 + e * Math.tan(a), o + s * 0.015], [0, 0, s], { r: 0.008 }); } }
    f.add(rail, new THREE.SphereGeometry(0.0235, 10, 6), { matrix: new THREE.Matrix4().makeTranslation(0, 1, o + s * 0.03) }); if (pad) { f.box('sfTrim', 0.02, -0.06, o, 0.42, 0.13, 0.36, { bevel: 0.02 }); f.box(paint, 0.02, 0.071, o + s * 0.01, 0.24, 0.012, 0.2); if (!b.plain) for (const e of [-0.08, 0.08]) f.bolt('swSteel', [0.02 + e, 0.083, o + s * 0.07], [0, 1, 0], { r: 0.012 }); }
  }
  for (let i = 0; i < n; i++) { const u = (i + 0.5) * go, h = (i + 1) * rise; if (b.plain) { f.box(paint, u, h - 0.03, 0, go + 0.02, 0.03, w - 0.01); continue; } grid(f, step, u + 0.012, h, 0, go - 0.02, w - 0.02, { pitch: 0.05, frame: false }); f.box(step, u - go / 2 + 0.005, h - 0.034, 0, 0.036, 0.0345, w - 0.012, { bevel: 0.004 }); f.box(step, u + go / 2 - 0.002, h - 0.031, 0, 0.005, 0.03, w - 0.012); for (const s of [-1, 1]) f.box(step, u, h - 0.05, s * (w / 2 - 0.003), go - 0.04, 0.048, 0.006); }
}
/** Electric motor along x, shaft end at +x: ribs, fan cover, terminal box, feet. Axis at y 0 */
export function motor(f, r = 0.12, l = 0.34, { mat = 'swBlue' } = {}) {
  f.cyl(mat, [-l / 2, 0, 0], [l / 2, 0, 0], r * 0.9, { seg: 24 }); if (!f.plain) for (let i = 0; i < 20; i++) { const a = (i / 20) * Math.PI * 2; if (Math.sin(a) < -0.75) continue; f.box(mat, 0, 0, 0, l * 0.86, r * 0.14, 0.006, { shadow: false, matrix: new THREE.Matrix4().makeRotationX(a).multiply(new THREE.Matrix4().makeTranslation(0, r * 0.88, 0)) }); }
  f.cyl(mat, [l / 2, 0, 0], [l / 2 + 0.03, 0, 0], r * 1.06, { seg: 24 }); f.lathe('swBlack', -l / 2 - 0.005, 0, 0, [[r * 1.02, 0], [r * 1.02, 0.07], [r * 0.8, 0.09], [0.001, 0.09]], { rotZ: Math.PI / 2, seg: 24 }); f.cyl('swSteel', [l / 2 + 0.03, 0, 0], [l / 2 + 0.11, 0, 0], r * 0.2, { seg: 12 });
  f.box(mat, 0, r * 0.85, 0, l * 0.36, r * 0.55, r * 1.1, { bevel: 0.008 }); for (const s of [-1, 1]) f.box(mat, 0, -r * 1.12, s * r * 0.75, l * 0.7, r * 0.5, r * 0.36, { bevel: 0.004 });
}
/** Perforated cable tray from p to q with cables lying in it */
export function tray(b, p, q, { w = 0.2, cables = 4, mat = 'galvanisedOld', cover = false } = {}) {
  const f = between(b, p, q), l = f.long; f.box(mat, 0, 0, 0, l, 0.004, w, { shadow: true }); for (const s of [-1, 1]) f.box(mat, 0, 0.0045, s * (w / 2 - 0.002), l, 0.05, 0.004); if (cover) { f.box(mat, 0, 0.056, 0, l, 0.004, w + 0.012); return f; } if (b.plain) return f;
  for (let i = 0; i < cables; i++) { const r = [0.014, 0.01, 0.018, 0.012, 0.009][i % 5], z = -w / 2 + 0.03 + ((w - 0.06) * i) / Math.max(1, cables - 1), pts = [], n = Math.max(3, Math.round(l / 1.4)); for (let k = 0; k <= n; k++) pts.push(new THREE.Vector3(-l / 2 + (l * k) / n, 0.0055 + r + (k % 2 ? 0.004 : 0), z + (k && k < n ? b.random(-0.012, 0.012) : 0))); f.add(['swRubber', 'swRubber', 'sfWire', 'swRubber', 'swGrey'][i % 5], new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n * 3, r, 6, false), { shadow: false }); }
  return f;
}
/** Smooth surface over a grid of points P(i, j), i 0..n, j 0..m; its front is where i x j points to */
export function skin(n, m, P) { const pos = [], index = []; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) pos.push(...P(i / n, j / m, i, j)); for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, c = a + n + 1; index.push(a, a + 1, c + 1, a, c + 1, c); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(index); g.computeVertexNormals(); return g; }
/** Sheet steel box open at both ends between two rectangles: chutes and hoppers. Corners a and c: four points each in the same order, counter-clockwise seen from a's side; thick 5 mm */
export function funnel(b, m, a, c, inner = 'sfDark') { for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; b.quad(m, [a[j], a[i], c[i], c[j]], { shadow: true }); b.quad(inner, [a[i], a[j], c[j], c[i]], { shadow: false }); } }
const fract = (v) => v - Math.floor(v), hash = (x, y) => fract(Math.sin(x * 127.1 + y * 311.7) * 43758.5453);
export const rough = (x, y = 0) => { let s = 0, k = 1, a = 0.5; for (let o = 0; o < 3; o++) { const X = x * k + o * 7, Y = y * k + o * 3, i = Math.floor(X), j = Math.floor(Y), u = (X - i) ** 2 * (3 - 2 * (X - i)), v = (Y - j) ** 2 * (3 - 2 * (Y - j)); s += a * ((hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v); k *= 2.3; a *= 0.55; } return s / 0.93; };
