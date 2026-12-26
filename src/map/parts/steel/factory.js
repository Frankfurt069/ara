// The works beyond the wall: mills, a row of silos and a chimney. Nobody gets nearer than 8 m, so their depth comes from piers and belts in front of a plain core, and panes lie between them.
import * as THREE from 'three';
import { facing } from './facade.js';
import { bar } from './steelwork.js';
const FACES = (o) => [[{ axis: 'x', at: o.z + o.d / 2 - 0.2, from: o.x - o.w / 2, to: o.x + o.w / 2 }, 1], [{ axis: 'x', at: o.z - o.d / 2 + 0.2, from: o.x - o.w / 2, to: o.x + o.w / 2 }, -1], [{ axis: 'z', at: o.x + o.w / 2 - 0.2, from: o.z - o.d / 2, to: o.z + o.d / 2 }, 1], [{ axis: 'z', at: o.x - o.w / 2 + 0.2, from: o.z - o.d / 2, to: o.z + o.d / 2 }, -1]]
  // the side that looks away from the works is never seen
  .filter(([w, out]) => (w.axis === 'x' ? Math.sign(-w.at) !== -out || Math.abs(w.at) < 40 : Math.sign(-w.at) !== -out || Math.abs(w.at) < 40)).map(([w, out]) => [{ ...w, y: 0, h: o.h, t: 0.4 }, out]);

/** Window between two piers: panes of an old steel frame, a few blind, a few patched with sheet */
function lights(F, a, c, lo, hi, { cols = 5, rows = 4, arch = 0, frame = 'sfWire' } = {}) {
  const { b } = F, w = (c - a) / cols, h = (hi - lo) / rows; F.put('sfPane', a, c, lo, hi + arch, 0, 0.03, { shadow: false });
  if (b.plain) return; for (let i = 1; i < cols; i++) F.put(frame, a + i * w - 0.022, a + i * w + 0.022, lo, hi + arch, 0.03, 0.065, { shadow: false }); for (let j = 1; j <= rows; j++) F.put(frame, a, c, lo + j * h - 0.022, lo + j * h + 0.022, 0.03, 0.07, { shadow: false });
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) { const u = b.random(); if (u < 0.17) F.put(u < 0.12 ? 'sfPaneDull' : 'rust', a + i * w + 0.02, a + (i + 1) * w - 0.02, lo + j * h + 0.022, lo + (j + 1) * h - 0.022, 0.03, 0.036, { shadow: false }); else if (u > 0.9) F.put('sfDark', a + i * w + 0.02, a + (i + 1) * w - 0.02, lo + j * h + 0.022, lo + (j + 1) * h - 0.022, 0.03, 0.036, { shadow: false }); }
}
/** Masonry above a window with a flat arch cut out below: s0..s1 wide, window a..c, springing at y, crown `rise` higher, top at y1 */
function archway(F, mat, s0, s1, a, c, y, rise, y1, d) {
  const m = (a + c) / 2, half = (c - a) / 2, R = (half * half + rise * rise) / (2 * rise), n = F.plain ? 3 : 10, p = [[s0, y], [a, y]]; for (let i = 1; i < n; i++) { const x = -half + (2 * half * i) / n; p.push([m + x, y + rise - R + Math.sqrt(Math.max(0, R * R - x * x))]); } p.push([c, y], [s1, y], [s1, y1], [s0, y1]);
  const dir = F.w.axis === 'x' ? F.out : -F.out, f = F.frame(m, 0, -0.05), shape = new THREE.Shape(p.map(([s, h]) => new THREE.Vector2((s - m) * dir, h))); f.add(mat, new THREE.ExtrudeGeometry(shape, { depth: d + 0.05, bevelEnabled: false }), {});
}
/** Brick mill: piers and flat arches, storeys of 4 m, a belt under every row, corbels, loading doors with a hoist beam */
export function mill(b, o, { floors = 3, foot = 1.2, bay = 4.2, saw = 0, brick = 'sfFarBrick', trim = 'sfFarTrim', hoist = 2, tall = 0.68 } = {}) {
  const y0 = -0.35; b.box(brick, o.x, y0, o.z, o.w, o.h - y0, o.d); const top = o.h, H = (top - 1.3 - foot) / floors;
  for (const [w, out] of FACES(o)) {
    const F = facing(b, w, out), n = Math.max(2, Math.round((w.to - w.from) / bay)), q = (w.to - w.from) / n, d = 0.28;
    for (let i = 0; i <= n; i++) { const s = w.from + i * q, half = i % n ? 0.42 : 0.7, c = Math.min(w.to - half + 0.28, Math.max(w.from + half - 0.28, s)); F.put(brick, c - half, c + half, 0, top - 1.1, -0.05, d + 0.1); F.put(trim, c - half - 0.06, c + half + 0.06, top - 1.1, top - 0.92, -0.07, d + 0.2, { bevel: 0.03 }); }
    for (let k = 0; k < floors; k++) {
      const lo = foot + k * H + 0.55, hi = foot + k * H + 0.55 + H * tall; if (hi < 4.5) continue; F.put(brick, w.from, w.to, foot + k * H - 0.4, lo - 0.12, -0.05, d); F.put(trim, w.from + 0.011, w.to - 0.011, lo - 0.12, lo, -0.07, d + 0.06, { bevel: 0.02 });
      for (let i = 0; i < n; i++) { const a = w.from + i * q + 0.72, c = w.from + (i + 1) * q - 0.72, door = hoist && i === hoist && w.axis === 'x'; F.put(brick, w.from + i * q + 0.3, a, lo, hi, -0.05, d); F.put(brick, c, w.from + (i + 1) * q - 0.3, lo, hi, -0.05, d); archway(F, brick, w.from + i * q + 0.3, w.from + (i + 1) * q - 0.3, a, c, hi, 0.34, foot + (k + 1) * H - 0.4 + 0.001, d);
        if (door) { F.put('swTimber', a, c, lo, hi + 0.34, 0, 0.06); if (!b.plain) { for (const e of [0.25, 0.55, 0.85]) F.put('steel', a, c, lo + (hi - lo) * e, lo + (hi - lo) * e + 0.09, 0.06, 0.085, { shadow: false }); F.put('sfDark', (a + c) / 2 - 0.012, (a + c) / 2 + 0.012, lo, hi + 0.3, 0.06, 0.071, { shadow: false }); } if (k === floors - 1) { const m = (a + c) / 2; bar(b, 'steel', 'I', F.point(m, hi + 0.75, 0), F.point(m, hi + 0.75, 1.7), 0.24, 0.12, { t: 0.012 }); b.cyl('sfWire', F.point(m, hi + 0.65, 1.45), F.point(m, hi - 0.6, 1.45), 0.02); b.box('steel', ...F.point(m, hi - 0.9, 1.45), 0.16, 0.32, 0.16, { bevel: 0.03 }); } }
        else lights(F, a, c, lo, hi, { arch: 0.34 }); }
    }
    F.put(brick, w.from, w.to, top - 0.92, top - 0.6, -0.05, d + 0.04); if (!b.plain) for (let s = w.from + 0.3; s < w.to; s += 0.62) F.put(brick, s - 0.14, s + 0.14, top - 0.6, top - 0.32, -0.05, d + 0.16); F.put(brick, w.from - 0.2, w.to + 0.2, top - 0.32, top, -0.05, d + 0.22); F.put(trim, w.from - 0.3, w.to + 0.3, top, top + 0.16, -0.5, d + 0.32, { bevel: 0.03 });
    for (const s of [w.from + q - 0.62, w.to - q + 0.62]) b.cyl('galvanisedOld', F.point(s, 0, d + 0.12), F.point(s, top - 0.4, d + 0.12), 0.07, { seg: 10 });
  }
  if (saw) sheds(b, o, saw); else if (!b.plain) flat(b, o);
}
/** Saw-tooth roof: glass to the north, sheet to the south */
function sheds(b, o, n) {
  const q = o.w / n, y = o.h + 0.05, h = q * 0.5; for (let i = 0; i < n; i++) {
    const x0 = o.x - o.w / 2 + i * q, x1 = x0 + q, z0 = o.z - o.d / 2 + 0.3, z1 = o.z + o.d / 2 - 0.3, P = (x, yy, z) => [x, yy, z]; b.quad('galvanisedOld', [P(x0 + 0.5, y + h, z1), P(x1, y, z1), P(x1, y, z0), P(x0 + 0.5, y + h, z0)], {}); b.quad('sfPane', [P(x0, y, z0), P(x0, y, z1), P(x0 + 0.5, y + h, z1), P(x0 + 0.5, y + h, z0)], { shadow: true });
    for (const [z, f] of [[z1, 1], [z0, -1]]) { const t = [P(x0, y, z), P(x1, y, z), P(x0 + 0.5, y + h, z)]; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute((f > 0 ? t : [t[1], t[0], t[2]]).flat(), 3)); g.computeVertexNormals(); b.add('sfFarBrick', g, {}); b.cyl('galvanisedOld', [x0 + 0.5, y + h + 0.02, z], [x1, y + 0.04, z], 0.06, { seg: 6 }); }
    if (!b.plain) for (let k = 1; k < 9; k++) { const z = z0 + ((z1 - z0) * k) / 9; b.cyl('sfWire', [x0 - 0.02, y, z], [x0 + 0.48, y + h, z], 0.03, { seg: 5 }); }
  }
}
const flat = (b, o) => { for (let i = 0; i < 3; i++) ventilator(b, o.x - o.w * 0.3 + i * o.w * 0.27, o.h + 0.1, o.z + (i % 2 ? 2.5 : -2), 0.45 + 0.12 * (i % 2)); };
/** Concrete frame of the sixties: posts, beams, bands of windows, a corrugated head house, a tank */
export function frameHouse(b, o, { floors = 3, bay = 5, foot = 1.4, head = 1, tank = false } = {}) {
  b.box('sfFarTrim', o.x, -0.35, o.z, o.w, o.h + 0.35, o.d); const H = (o.h - foot - 0.4) / floors;
  for (const [w, out] of FACES(o)) {
    const F = facing(b, w, out), n = Math.max(2, Math.round((w.to - w.from) / bay)), q = (w.to - w.from) / n, d = 0.24; for (let i = 0; i <= n; i++) { const c = Math.min(w.to - 0.12, Math.max(w.from + 0.12, w.from + i * q)); F.put('sfFarTrim', c - 0.24, c + 0.24, 0, o.h, -0.07, d, { bevel: 0.02 }); }
    for (let k = 0; k <= floors; k++) F.put('sfFarTrim', w.from, w.to, foot + k * H - 0.22, foot + k * H + 0.2, -0.07, d - 0.03, { bevel: 0.02 });
    for (let k = 0; k < floors; k++) { const lo = foot + k * H + 0.2, hi = foot + (k + 1) * H - 0.22; if (hi < 4.5) continue; for (let i = 0; i < n; i++) { const a = w.from + i * q + 0.24, c = w.from + (i + 1) * q - 0.24, u = b.random(), sill = lo + (hi - lo) * 0.34; F.put(u > 0.3 ? 'sfFarBrick' : 'sfFarTrim', a, c, lo, sill, -0.05, 0.1); if (u < 0.16) { b.plain ? F.put('galvanisedOld', a, c, sill, hi, 0, 0.05) : F.frame((a + c) / 2, sill, 0.07).sheet('paintTeal', 0, 0, 0, c - a, hi - sill, { pitch: 0.25, deep: 0.04, back: false }); continue; } F.put('sfFarTrim', a, c, sill, sill + 0.08, -0.07, 0.19); lights(F, a, c, sill + 0.08, hi, { cols: 6, rows: 3 }); } }
    F.put('sfFarTrim', w.from - 0.25, w.to + 0.25, o.h, o.h + 0.5, -0.4, d + 0.06, { bevel: 0.03 }); F.put('galvanisedOld', w.from - 0.28, w.to + 0.28, o.h + 0.5, o.h + 0.55, -0.44, d + 0.1);
  }
  if (head) { const x = o.x + o.w * 0.22, h = 3.4, w = o.w * 0.3, d = o.d * 0.5, y = o.h + 0.1; b.box('galvanisedOld', x, y, o.z, w, h, d); if (!b.plain) for (const [zz, r] of [[d / 2 + 0.05, 0], [-d / 2 - 0.05, Math.PI]]) b.sheet('paintTeal', x, y, o.z + zz, w + 0.1, h, { pitch: 0.3, deep: 0.04, rotY: r, back: false }); b.box('sfFarTrim', x, y + h, o.z, w + 0.5, 0.2, d + 0.5, { bevel: 0.03 }); for (const s of [-1, 1]) b.box('sfPane', x + s * w * 0.22, y + 1.5, o.z, w * 0.3, 1.1, d + 0.2, { shadow: false }); }
  if (tank) { const x = o.x - o.w * 0.28, y = o.h + 0.2; for (const i of [-1, 1]) for (const k of [-1, 1]) bar(b, 'steel', 'L', [x + i * 1.5, y, o.z + k * 1.5], [x + i * 1.3, y + 3.2, o.z + k * 1.3], 0.16, 0.16, { t: 0.02 }); for (const h of [0.6, 2.4]) for (const k of [-1, 1]) { b.cyl('steel', [x - 1.45, y + h, o.z + k * 1.4], [x + 1.45, y + 3 - h, o.z + k * 1.4], 0.035); b.cyl('steel', [x + k * 1.4, y + h, o.z - 1.45], [x + k * 1.4, y + 3 - h, o.z + 1.45], 0.035); } b.lathe('steel', x, y + 3.2, o.z, [[0, -0.6], [1.2, -0.35], [2, 0.1], [2.05, 0.2], [2.05, 2.9], [2.2, 2.95], [2.2, 3.02], [0, 3.9]], { seg: 36 }); b.lathe('steel', x, y + 6.95, o.z, [[0.25, 0], [0.25, 0.4], [0, 0.5]], { seg: 14 }); }
  for (let i = 0; i < 2; i++) ventilator(b, o.x - o.w * 0.05 + i * 3, o.h + 0.4, o.z + 4, 0.5);
}
/** Row of concrete silos with a gallery on top, where the salt was thrown in */
export function silos(b, o, { n = 5, t } = {}) {
  const q = o.w / n, r = q / 2 - 0.06, top = o.h - 3.6, face = o.z < 0 ? 1 : -1, zf = o.z + face * (o.d / 2 - r); b.box('sfFarTrim', o.x, -0.35, o.z - face * 1.5, o.w, top, o.d - 5);
  for (let i = 0; i < n; i++) { const x = o.x - o.w / 2 + (i + 0.5) * q, g = new THREE.CylinderGeometry(r, r, top + 0.35, b.plain ? 14 : 44, 1, true), uv = g.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * Math.round((2 * Math.PI * r) / 3.2), (uv.getY(k) * (top + 0.35)) / 3.2); b.add('sfFarTrim', g, { matrix: new THREE.Matrix4().makeTranslation(x, top / 2 - 0.175, zf), uv: false }); if (!b.plain) for (let y = 3; y < top; y += 2.4) b.lathe('sfFarTrim', x, y, zf, [[r - 0.01, 0], [r + 0.015, 0.01], [r + 0.015, 0.05], [r - 0.01, 0.06]], { seg: 44, shadow: false }); t?.put(`${i + 1}`, x, top - 2.2, zf + face * (r + 0.03), face > 0 ? 'south' : 'north', { height: 1.5, color: 0x5d6460, style: 'stencil' }); }
  const H = { ...o, h: o.h }; b.box('sfFarTrim', o.x, top, o.z + face * 0.4, o.w + 0.5, 0.45, o.d - 0.4, { bevel: 0.04 }); b.box('galvanisedOld', o.x, top + 0.45, o.z + face * 0.9, o.w - 0.6, 2.9, o.d - 3); const F = facing(b, { axis: 'x', at: o.z + face * (0.9 + (o.d - 3) / 2 - 0.2), from: o.x - o.w / 2 + 0.3, to: o.x + o.w / 2 - 0.3, y: 0, h: H.h, t: 0.4 }, face), y = top + 0.45;
  if (!b.plain) { const f = F.frame(o.x, y, 0.045); f.sheet('galvanisedOld', 0, 0, 0, o.w - 0.6, 1, { pitch: 0.3, deep: 0.04, back: false }); f.sheet('galvanisedOld', 0, 2.2, 0, o.w - 0.6, 0.7, { pitch: 0.3, deep: 0.04, back: false }); } for (let i = 0; i < 9; i++) { const w = (o.w - 0.6) / 9, a = F.w.from + i * w; lights(F, a + 0.15, a + w - 0.15, y + 1.02, y + 2.18, { cols: 4, rows: 2 }); F.put('galvanisedOld', a - 0.15, a + 0.15, y + 1, y + 2.2, 0, 0.05); }
  // Shallow gable roof with a ridge vent, rail along the edge, elevator tower at the end
  const e = (o.d - 3) / 2 + 0.5, zc = o.z + face * 0.9; for (const s of [-1, 1]) { const p = [[o.x - o.w / 2, o.h - 0.25, zc + s * e], [o.x + o.w / 2, o.h - 0.25, zc + s * e], [o.x + o.w / 2, o.h + 1.3, zc], [o.x - o.w / 2, o.h + 1.3, zc]]; b.quad('galvanisedOld', s > 0 ? p : [p[1], p[0], p[3], p[2]], {}); } b.box('galvanisedOld', o.x, o.h + 1.15, zc, o.w * 0.7, 0.7, 1.1, { bevel: 0.03 });
  for (let x = o.x - o.w / 2; x <= o.x + o.w / 2; x += b.plain ? 34 : 2) b.cyl('sfWire', [x, top + 0.45, o.z + face * (o.d / 2 + 0.1)], [x, top + 1.5, o.z + face * (o.d / 2 + 0.1)], 0.03, { seg: 6 }); for (const h of [1, 1.5]) b.cyl('sfWire', [o.x - o.w / 2, top + h, o.z + face * (o.d / 2 + 0.1)], [o.x + o.w / 2, top + h, o.z + face * (o.d / 2 + 0.1)], 0.03, { seg: 6 });
  const tx = o.x + o.w / 2 - 2.2, T = { x: tx, z: o.z + face * 1.5, w: 4.2, d: 5, h: o.h + 5.5 }; b.box('sfFarTrim', T.x, o.h - 1, T.z, T.w, 6.5, T.d); b.box('galvanisedOld', T.x, T.h, T.z, T.w + 0.5, 0.25, T.d + 0.5, { bevel: 0.03 }); const G = facing(b, { axis: 'x', at: T.z + face * (T.d / 2 - 0.2), from: T.x - 2.1, to: T.x + 2.1, y: 0, h: 1, t: 0.4 }, face); lights(G, tx - 1.1, tx + 1.1, o.h + 2.6, o.h + 4.4, { cols: 3, rows: 3 }); G.put('sfFarTrim', tx - 1.25, tx + 1.25, o.h + 2.45, o.h + 2.6, -0.05, 0.14);
}
/** Chimney of ring bricks: square foot with a door for the sweep, iron hoops, a head with soot, climbing irons, lightning rods */
export function chimney(b, c, y) {
  const R = (h) => 2.3 - (h / c.h) * 0.95, seg = b.plain ? 16 : 56, rings = b.plain ? 6 : 14, foot = 5.2; b.box('sfFarBrick', c.x, y, c.z, 6, foot, 6); b.box('sfFarTrim', c.x, y + foot, c.z, 6.4, 0.3, 6.4, { bevel: 0.05 }); b.lathe('sfFarBrick', c.x, y + foot + 0.3, c.z, [[3, 0], [2.5, 0.7], [2.35, 0.75]], { seg });
  const p = []; for (let i = 0; i <= rings; i++) { const h = foot + ((c.h - foot) * i) / rings; p.push(new THREE.Vector2(R(h), h)); } const g = new THREE.LatheGeometry(p, seg), uv = g.attributes.uv, P = g.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 9, P.getY(i) / 1.36); b.add('sfFarBrick', g, { matrix: new THREE.Matrix4().makeTranslation(c.x, y, c.z), uv: false });
  const T = y + c.h, r = R(c.h); b.lathe('sfFarBrick', c.x, T - 1.9, c.z, [[r + 0.04, 0], [r + 0.16, 0.12], [r + 0.16, 0.4], [r + 0.05, 0.5], [r + 0.05, 1], [r + 0.2, 1.15], [r + 0.34, 1.3], [r + 0.34, 1.75]], { seg }); b.lathe('sfFarTrim', c.x, T - 0.16, c.z, [[r + 0.4, 0], [r + 0.4, 0.16], [r + 0.3, 0.26], [r - 0.25, 0.26], [r - 0.25, -1]], { seg }); if (b.plain) return;
  for (let h = foot + 1.5; h < c.h - 2.2; h += 2.35) { const k = R(h); b.lathe('steel', c.x, y + h, c.z, [[k, 0], [k + 0.02, 0.004], [k + 0.018, 0.1], [k - 0.004, 0.104]], { seg }); }
  const a = 0.9, at = (h, out) => { const k = R(h) + out; return [c.x + Math.cos(a) * k, y + h, c.z + Math.sin(a) * k]; }; for (const s of [-0.22, 0.22]) { const off = (q) => [q[0] - Math.sin(a) * s, q[1], q[2] + Math.cos(a) * s]; b.cyl('steel', off(at(3, 0.9)), off(at(c.h - 0.4, 0.55)), 0.03, { seg: 6 }); } for (let h = 3.2; h < c.h - 0.5; h += 0.4) { const q = at(h, 0.9 - (h / c.h) * 0.36), s = 0.22; b.cyl('steel', [q[0] - Math.sin(a) * s, q[1], q[2] + Math.cos(a) * s], [q[0] + Math.sin(a) * s, q[1], q[2] - Math.cos(a) * s], 0.018, { seg: 5, shadow: false }); }
  for (let i = 0; i < 3; i++) { const e = i * 2.1; b.cyl('steel', [c.x + Math.cos(e) * r, T - 0.4, c.z + Math.sin(e) * r], [c.x + Math.cos(e) * r, T + 1.7, c.z + Math.sin(e) * r], 0.025, { seg: 6 }); }
}
/** Mushroom ventilator, r = radius of its neck */
export function ventilator(b, x, y, z, r = 0.3, { mat = 'galvanisedOld', high = 0.9 } = {}) { b.box('sfTrim', x, y - 0.05, z, r * 3, 0.3, r * 3, { bevel: 0.02 }); b.cyl(mat, [x, y + 0.2, z], [x, y + high, z], r, { seg: 22 }); for (let i = 0; i < 4; i++) b.box(mat, x + Math.cos(i * 1.571) * r * 1.05, y + high - 0.05, z + Math.sin(i * 1.571) * r * 1.05, 0.03, 0.36, 0.03); b.lathe(mat, x, y + high + 0.2, z, [[0, -0.02], [r * 1.85, -0.04], [r * 1.9, 0], [r * 1.6, r * 0.3], [r * 0.7, r * 0.62], [0, r * 0.7]], { seg: 24 }); }
