// Roofs of the works and what stands on them, gutters with their rain pipes, the chimney and the factory buildings beyond the wall (layout.outside).
// The hall under its roof belongs to parts/siedehalle: trusses, purlins, skylights and the band of windows. Here: sheets, verges, steam towers.
import * as THREE from 'three';
import { bench } from './steel/materials.js';
import { facing, rainPipe, writing } from './steel/facade.js';
import { bar } from './steel/steelwork.js';
import { mill, frameHouse, silos, chimney, ventilator } from './steel/factory.js';

export function build(ctx, L) {
  const b = bench(ctx, 'roofs'), t = writing(ctx), { siedehalle, kontor, pumpenhaus } = L.buildings, o = L.outside, [west, dock, north, tower, south, east] = o.blocks;
  hall(b, siedehalle); office(b, kontor); pumps(b, pumpenhaus);
  chimney(b, o.chimney, o.apron.y); mill(b, west, { floors: 3, bay: 5, hoist: 2 }); frameHouse(b, dock, { floors: 2, tank: true, head: 0 }); mill(b, north, { floors: 3, bay: 4.4, hoist: 6, saw: 7 }); silos(b, tower, { t }); mill(b, south, { floors: 2, bay: 5, hoist: 3, saw: 9, tall: 0.62 }); frameHouse(b, east, { floors: 4, bay: 5, tank: false });
  return b.done({ objects: [t.mesh('roofs')] });
}
const wallOf = (h, axis, at) => h.walls.find((w) => w.axis === axis && w.at === at);
/** Half round gutter along x or z with brackets; (s0, s1) its ends, at = its middle, y = its upper edge */
function gutter(b, axis, s0, s1, at, y, wall, r = 0.075) {
  const l = s1 - s0, c = (s0 + s1) / 2, M = new THREE.Matrix4().makeRotationZ(Math.PI / 2); if (axis === 'z') M.premultiply(new THREE.Matrix4().makeRotationY(Math.PI / 2)); M.setPosition(axis === 'x' ? c : at, y, axis === 'x' ? at : c);
  for (const [k, side] of [[r, 1], [r - 0.004, -1]]) { const g = new THREE.CylinderGeometry(k, k, l, b.plain ? 5 : 10, 1, true, Math.PI, Math.PI); if (side < 0) { const i = g.index.array; for (let n = 0; n < i.length; n += 3) { const v = i[n + 1]; i[n + 1] = i[n + 2]; i[n + 2] = v; } const q = g.attributes.normal; for (let n = 0; n < q.count; n++) q.setXYZ(n, -q.getX(n), -q.getY(n), -q.getZ(n)); } b.add('galvanisedOld', g, { matrix: M, shadow: side > 0 }); }
  const P = (s, h, a) => (axis === 'x' ? [s, h, a] : [a, h, s]), out = Math.sign(at - wall); b.cyl('galvanisedOld', P(s0, y, at + out * (r + 0.004)), P(s1, y, at + out * (r + 0.004)), 0.009, { seg: 6 }); if (b.plain) return; for (let s = s0 + 0.3; s < s1; s += 0.9) b.pipe('galvanisedOld', [P(s, y + 0.03, wall), P(s, y - r * 1.05, at - out * r * 0.7), P(s, y - r * 1.05, at + out * r * 0.6), P(s, y + 0.004, at + out * r * 1.05)], 0.006, { bend: 0.03 });
}

function hall(b, h) {
  const r = h.roof, [, , z0, z1] = h.footprint, x0 = r.x0 - 0.22, x1 = r.x1 + 0.22, cx = (x0 + x1) / 2, w = x1 - x0, y = 10.625, last = r.count - 1; // purlins end at 10.566
  for (let i = 0; i <= last; i++) {
    if (r.open.includes(i)) continue; const a = r.z0 + i * r.strip - (i ? 0.02 : 0.52), c = r.z0 + (i + 1) * r.strip + (i === last ? 0.55 : 0.02), n = b.plain ? 1 : 4, q = w / n;
    for (let k = 0; k < n; k++) b.sheet('galvanisedOld', x0 + (k + 0.5) * q, y + (k % 2) * 0.006 + b.random(0, 0.003), c, q + 0.03, c - a, { pitch: b.plain ? 0.6 : 0.177, deep: 0.048, round: true, rotX: -Math.PI / 2 }); 
  }
  // Flashing beside the skylights, verges, ridge cap over the joint of the middle strips
  for (const i of r.open) for (const [z, s] of [[r.z0 + i * r.strip, -1], [r.z0 + (i + 1) * r.strip, 1]]) { b.box('galvanised', cx, y + 0.012, z + s * 0.09, w - 0.02, 0.005, 0.24); b.box('galvanised', cx, y - 0.0, z - s * 0.026, w - 0.5, 0.09, 0.005); }
  for (const x of [x0, x1]) { const s = x < cx ? 1 : -1; b.box('paintTeal', x - s * 0.012, y - 0.2, (z0 + z1) / 2, 0.02, 0.27, z1 - z0 + 1.02, { bevel: 0.004 }); b.box('galvanisedOld', x + s * 0.06, y + 0.045, (z0 + z1) / 2, 0.2, 0.02, z1 - z0 + 1.06); }
  // Gables of sheet above the brick, on rails
  for (const [x, s] of [[h.footprint[0], -1], [h.footprint[1], 1]]) { b.sheet('paintTeal', x + s * 0.13, 9.04, (z0 + z1) / 2, z1 - z0 + 0.3, 1.52, { pitch: b.plain ? 0.6 : 0.177, deep: 0.045, round: true, rotY: s * Math.PI / 2 }); b.box('galvanisedOld', x + s * 0.18, 9.05, (z0 + z1) / 2, 0.16, 0.012, z1 - z0 + 0.5, { rotZ: -s * 0.2 }); for (const y1 of [9.35, 10.2]) b.box('steel', x + s * 0.03, y1, (z0 + z1) / 2, 0.07, 0.1, z1 - z0 - 0.3); for (const z of [z0 - 0.17, z1 + 0.17]) b.box('paintTeal', x + s * 0.1, 9.05, z, 0.2, 1.5, 0.04, { bevel: 0.004 }); if (!b.plain) for (const y1 of [9.4, 10.25]) for (let z = z0 + 0.3; z < z1; z += 0.885) b.bolt('swSteel', [x + s * 0.132, y1, z], [s, 0, 0], { r: 0.01 }); }
  // Eaves: board, gutter, rain pipes at the ends
  for (const [z, s] of [[z0 - 0.2, -1], [z1 + 0.2, 1]]) { b.box('swTimber', cx, 10.42, z + s * 0.27, w - 0.1, 0.16, 0.025); gutter(b, 'x', x0 + 0.02, x1 - 0.02, z + s * 0.38, 10.56, z + s * 0.285, 0.08); }
  const F = facing(b, wallOf(h, 'x', z1), 1), B = facing(b, wallOf(h, 'x', z0), -1); for (const s of [-38.9, -13.55]) rainPipe(F, s, 10.5, { d: 0.27, reach: 0.11, r: 0.055 }); for (const s of [-39.2, -12.8]) rainPipe(B, s, 10.5, { d: 0.27, reach: 0.11, r: 0.055 });
  // Steam towers over the pans: the vapour of the brine left through louvres. They stand out over the roofs from far away.
  for (const p of h.pans) steam(b, p.x, y + 0.02, p.z);
}
function steam(b, x, y, z) {
  const a = 1.32, H = 4.9, m = 'swTimber'; b.box('galvanised', x, y - 0.03, z, a * 2 + 0.5, 0.05, a * 2 + 0.5); for (const i of [-1, 1]) for (const k of [-1, 1]) b.box('steel', x + i * a, y, z + k * a, 0.14, H, 0.14);
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const n = 14, f = b.at(x + dx * a, y, z + dz * a, Math.atan2(dx, dz)); for (let i = 0; i < (b.plain ? 1 : n); i++) b.plain ? f.box('swTimber', 0, 0, 0.02, a * 2, 3, 0.05) : f.board(m, -a + 0.07 + (i + 0.5) * ((a * 2 - 0.14) / n), 0.02, 0.035, (a * 2 - 0.14) / n - 0.008, 2.95, 0.03); f.box('steel', 0, 1.4, 0.066, a * 2, 0.09, 0.02);
    f.box('steel', 0, 2.97, 0.05, a * 2 + 0.16, 0.1, 0.08); f.box('sfDark', 0, 3.07, -0.09, a * 2 - 0.1, H - 3.15, 0.02, { shadow: true }); for (let i = 0; i < (b.plain ? 5 : 9); i++) f.box('galvanisedOld', 0, 3.14 + i * (b.plain ? 0.33 : 0.185), 0.02, a * 2 - 0.12, 0.012, 0.22, { rotX: 0.65 });
  }
  const e = a + 0.45, c = [x, y + H + 1.15, z], q = [[x - e, y + H, z + e], [x + e, y + H, z + e], [x + e, y + H, z - e], [x - e, y + H, z - e]]; for (let i = 0; i < 4; i++) { const A = q[i], B = q[(i + 1) % 4], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([...A, ...B, ...c], 3)); g.computeVertexNormals(); b.add('galvanisedOld', g, {}); b.cyl('galvanisedOld', A, c, 0.035, { seg: 6 }); b.box('swTimber', x, y + H - 0.1, z, i % 2 ? e * 2 : e * 2 - 0.002, 0.1, e * 2 - 0.05); }
  b.cyl('steel', [x, c[1] - 0.05, z], [x, c[1] + 0.9, z], 0.022);
}

// Letters of sheet steel, one unit high; the works had them made in their own smithy
const GLYPH = { S: [0.68, [[0, 0.1], [0.1, 0], [0.56, 0], [0.68, 0.12], [0.68, 0.46], [0.56, 0.58], [0.24, 0.58], [0.2, 0.62], [0.2, 0.77], [0.24, 0.81], [0.46, 0.81], [0.48, 0.79], [0.48, 0.72], [0.68, 0.72], [0.68, 0.88], [0.56, 1], [0.12, 1], [0, 0.88], [0, 0.52], [0.12, 0.4], [0.44, 0.4], [0.48, 0.36], [0.48, 0.23], [0.44, 0.19], [0.22, 0.19], [0.2, 0.21], [0.2, 0.3], [0, 0.3]]],
  A: [0.8, [[0, 0], [0.2, 0], [0.26, 0.2], [0.54, 0.2], [0.6, 0], [0.8, 0], [0.5, 1], [0.3, 1]], [[0.315, 0.38], [0.485, 0.38], [0.4, 0.7]]], L: [0.58, [[0, 0], [0.58, 0], [0.58, 0.19], [0.2, 0.19], [0.2, 1], [0, 1]]], Z: [0.66, [[0, 0], [0.66, 0], [0.66, 0.19], [0.25, 0.19], [0.66, 0.84], [0.66, 1], [0, 1], [0, 0.81], [0.41, 0.81], [0, 0.16]]],
  W: [1, [[0.16, 0], [0.36, 0], [0.5, 0.6], [0.64, 0], [0.84, 0], [1, 1], [0.8, 1], [0.725, 0.4], [0.59, 1], [0.41, 1], [0.275, 0.4], [0.2, 1], [0, 1]]], E: [0.6, [[0, 0], [0.6, 0], [0.6, 0.19], [0.2, 0.19], [0.2, 0.41], [0.52, 0.41], [0.52, 0.59], [0.2, 0.59], [0.2, 0.81], [0.6, 0.81], [0.6, 1], [0, 1]]],
  R: [0.7, [[0, 0], [0.2, 0], [0.2, 0.36], [0.3, 0.36], [0.48, 0], [0.71, 0], [0.5, 0.4], [0.62, 0.49], [0.68, 0.6], [0.68, 0.78], [0.61, 0.92], [0.47, 1], [0, 1]], [[0.2, 0.54], [0.42, 0.54], [0.48, 0.61], [0.48, 0.75], [0.42, 0.82], [0.2, 0.82]]], K: [0.72, [[0, 0], [0.2, 0], [0.2, 0.34], [0.29, 0.46], [0.49, 0], [0.72, 0], [0.42, 0.63], [0.7, 1], [0.46, 1], [0.2, 0.64], [0.2, 1], [0, 1]]] };
function office(b, k) {
  const [x0, x1, z0, z1] = k.footprint, y = k.height, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0 + 1, d = z1 - z0 + 1;
  b.box('sfTrim', cx, y, cz, w, 0.16, d, { bevel: 0.025 }); b.box('sfTrim', cx, y + 0.16, cz, w + 0.14, 0.12, d + 0.14, { bevel: 0.04 }); for (const q of [-1, 1]) { for (const [m, h0, h1, t, e] of [['sfRenderTeal', 0.28, 0.68, 0.24, 0.1], ['sfTrim', 0.68, 0.76, 0.34, 0.04]]) { b.box(m, cx, y + h0, cz + q * (d / 2 - e - t / 2), w - 2 * e, h1 - h0, t, { bevel: 0.012 }); b.box(m, cx + q * (w / 2 - e - t / 2), y + h0, cz, t, h1 - h0, d - 2 * e - 2 * t, { bevel: 0.012 }); } b.box('galvanisedOld', cx, y + 0.762, cz + q * (d / 2 - 0.21), w - 0.04, 0.006, 0.4); b.box('galvanisedOld', cx + q * (w / 2 - 0.21), y + 0.762, cz, 0.4, 0.006, d - 0.86); }
  b.box('swTar', cx, y + 0.28, cz, w - 0.9, 0.02, d - 0.9, { shadow: false });
  // Rain pipes with hopper heads below the cornice
  const S = facing(b, wallOf(k, 'x', z1), 1), N = facing(b, wallOf(k, 'x', z0), -1); for (const [F, s] of [[S, 14.86], [S, 36.98], [N, 15.1], [N, 36.9]]) { rainPipe(F, s, 6.42, { d: 0.18, r: 0.05 }); const f = F.frame(s, 6.36, 0.18); f.box('galvanisedOld', 0, 0.06, 0, 0.26, 0.2, 0.22, { bevel: 0.012 }); f.box('galvanisedOld', 0, 0, 0, 0.16, 0.07, 0.14, { bevel: 0.02 }); f.cyl('galvanisedOld', [0, 0.2, 0], [0, 0.72, 0.02], 0.045, { seg: 10 }); }
  // Stacks of the tiled stoves, ventilators, hatch, aerial with stays
  for (const [x, z, h] of [[20.2, -24, 1.9], [30.5, -26.5, 1.7]]) { b.box('sfBrickWall', x, y + 0.25, z, 0.98, h, 0.62); b.box('sfTrim', x, y + 0.25 + h, z, 1.14, 0.1, 0.78, { bevel: 0.02 }); for (const s of [-0.25, 0.25]) b.lathe('sfBrickOne', x + s, y + 0.35 + h, z, [[0.13, 0], [0.11, 0.38], [0.135, 0.4], [0.135, 0.45], [0.09, 0.45]], { seg: 16 }); }
  ventilator(b, 25, y + 0.3, -21, 0.22); ventilator(b, 34, y + 0.3, -20, 0.26); const mast = [17.4, y + 0.3, -17.5], T = mast[1] + 6.2; b.cyl('galvanisedOld', mast, [mast[0], T, mast[2]], 0.032, { seg: 10 }); b.box('sfTrim', ...mast, 0.4, 0.12, 0.4, { bevel: 0.02 });
  for (const [dx, dz] of [[2.2, 1.6], [-2.2, 1.4], [0.2, -2.6]]) b.cyl('sfWire', [mast[0], T - 1.6, mast[2]], [mast[0] + dx, mast[1], mast[2] + dz], 0.007, { seg: 5, shadow: false }); const yagi = b.at(mast[0], T - 0.5, mast[2], 0.7); yagi.cyl('swAlu', [-0.3, 0, 0], [1.5, 0, 0], 0.013); for (let i = 0; i < 8; i++) yagi.cyl('swAlu', [-0.25 + i * 0.24, 0.012, -0.42 + i * 0.022], [-0.25 + i * 0.24, 0.012, 0.42 - i * 0.022], 0.006, { seg: 5 }); for (const h of [1.1, 1.9]) { const D = b.at(mast[0], T - h, mast[2], -0.4 + h); D.cyl('swAlu', [0, 0, -0.75], [0, 0, 0.75], 0.009); }
  // The name of the works on the edge of the roof. The E has come off its upper bolts.
  let s = 19.4; const size = 1.45, zf = z1 + 0.05, foot = y + 1.0; for (const h of [foot + 0.18, foot + 1.12]) bar(b, 'steel', 'U', [19, h, zf - 0.09], [33.2, h, zf - 0.09], 0.09, 0.05, { t: 0.008, side: -1 }); for (let x = 19.3; x < 33.3; x += 2.76) { bar(b, 'steel', 'L', [x, y + 0.3, zf - 0.12], [x, foot + 1.25, zf - 0.12], 0.07, 0.07, { t: 0.009, side: -1 }); bar(b, 'steel', 'L', [x, foot + 1.1, zf - 0.16], [x, y + 0.32, zf - 1.35], 0.055, 0.055, { t: 0.008, side: -1 }); }
  for (const ch of 'SALZWERK') { const [adv, outer, hole] = GLYPH[ch], shape = new THREE.Shape(outer.map(([p, q]) => new THREE.Vector2(p * size, q * size))); if (hole) shape.holes.push(new THREE.Path(hole.map(([p, q]) => new THREE.Vector2(p * size, q * size)))); const loose = ch === 'E', M = new THREE.Matrix4().makeTranslation(s, foot, zf); if (loose) M.multiply(new THREE.Matrix4().makeRotationZ(-0.17)).multiply(new THREE.Matrix4().makeTranslation(-0.02, -0.13, 0.03)); b.add('swRed', new THREE.ExtrudeGeometry(shape, { depth: 0.11, bevelEnabled: !b.plain, bevelThickness: 0.012, bevelSize: 0.012, bevelOffset: -0.012, bevelSegments: 1 }), { matrix: M }); s += (adv + 0.27) * size; }
}

function pumps(b, p) {
  const [x0, x1, z0, z1] = p.footprint, y = p.height, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0 + 0.8, d = z1 - z0 + 0.8;
  b.box('sfTrim', cx, y, cz, w, 0.2, d, { bevel: 0.03 }); for (const q of [-1, 1]) { b.box('sfTrim', cx, y + 0.2, cz + q * (d / 2 - 0.17), w - 0.08, 0.32, 0.26, { bevel: 0.02 }); b.box('sfTrim', cx + q * (w / 2 - 0.17), y + 0.2, cz, 0.26, 0.32, d - 0.62, { bevel: 0.02 }); b.box('galvanisedOld', cx, y + 0.521, cz + q * (d / 2 - 0.17), w - 0.02, 0.008, 0.34); b.box('galvanisedOld', cx + q * (w / 2 - 0.17), y + 0.521, cz, 0.34, 0.008, d - 0.7); }
  b.box('swTar', cx, y + 0.2, cz, w - 0.62, 0.03, d - 0.62, { shadow: false }); for (const [x, z] of [[-35.4, 20.5], [-35.4, 26.5], [-28, 23]]) ventilator(b, x, y + 0.25, z, 0.24, { high: 0.75 });
  const N = facing(b, wallOf(p, 'x', z0), -1), E = facing(b, wallOf(p, 'z', x1), 1); rainPipe(N, -39.15, y + 0.02, { d: 0.17 }); rainPipe(N, -25, y + 0.02, { d: 0.17 }); rainPipe(E, 28.9, y + 0.02, { d: 0.17 });
}
