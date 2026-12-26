// What belongs to the building and stops nobody: roof frames, the edge of the basin, lamps, fixtures on the walls, pipes, signs.
import * as THREE from 'three';
import { bench, mid } from '../shapes.js';
import { signs } from '../signs.js';
export async function build(ctx, L) {
  const b = bench(ctx), h = L.buildings.halle, rnd = b.random('structure'), S = signs(ctx);
  // Reinforced frames with haunches where post and beam meet
  for (const f of h.frames) {
    const w = f.width / 2; b.span('hbPaint', f.x - w, f.x + w, f.y - f.depth, f.y, f.z0, f.z1, { bevel: 0.025 }); b.span('hbPaint', f.x - w, f.x + w, 0, f.y - f.depth + 0.03, f.z1 - f.post, f.z1, { bevel: 0.02 }); b.span('hbPaint', f.x - w, f.x + w, h.upperY, f.y - f.depth + 0.03, f.z0, f.z0 + f.post, { bevel: 0.02 });
    for (const [z, s] of [[f.z1 - f.post, -1], [f.z0 + f.post, 1]]) { const p = new THREE.Shape([[0, 0], [1.1, 0], [0, -0.75]].map(([u, v]) => new THREE.Vector2(u, v))); b.add('hbPaint', new THREE.ExtrudeGeometry(p, { depth: f.width - 0.02, bevelEnabled: false }).translate(0, 0, -w + 0.01).rotateY(s > 0 ? -Math.PI / 2 : Math.PI / 2).translate(f.x, f.y - f.depth, z)); }
    b.span('tileTeal', f.x - w - 0.012, f.x + w + 0.012, 0, 0.62, f.z1 - f.post - 0.012, f.z1, { shadow: false });
  }
  edge(b, L, S); lamps(b, L, rnd); pipes(b, L);
  for (const f of L.fixtures) FIX[f.kind]?.(b, f, S, rnd);
  labels(S, L);
  return b.done({ objects: await S.mesh('building') });
}
// Edge of the basin: raised teal lip, overflow channel under a white grating, lane lines, ladders, lamps and inlets below the water line
function edge(b, L, S) {
  const { x0, x1, z0, z1, shallow, deep, lanes, rim } = L.basin, long = x1 - x0, tilt = Math.atan2(deep - shallow, long), G = 0.24, bar = b.plain ? 0.3 : 0.075;
  for (const z of lanes) { b.box('tileDark', 0.6, (shallow + deep) / 2 - 0.0252 - 0.6 * Math.tan(-tilt), z, long - 5.4, 0.03, 0.25, { rotZ: tilt, shadow: false }); b.box('tileDark', x1 - 1.55, L.groundY(x1 - 1.55, 0) - 0.0252, z, 0.25, 0.031, 1, { rotZ: tilt, shadow: false }); }
  for (const s of [-1, 1]) for (const [a0, a1, at, X] of [[x0 - rim, x1 + rim, z1, true], [z0, z1, x1, false]]) {
    const put = (m, p, q, u, v, lo, hi, o) => (X ? b.span(m, p, q, lo, hi, s * (at + u), s * (at + v), o) : b.span(m, s * (at + u), s * (at + v), lo, hi, p, q, o));
    put('tileTeal', a0, a1, -0.012, 0.035, -0.05, 0.028, { bevel: 0.012 }); put('tileTeal', a0, a1, 0.035 + G, rim, -0.03, 0.014, { bevel: 0.006, shadow: false }); put('hbShadow', a0 + 0.004, a1 - 0.004, 0.03, 0.04 + G, -0.03, 0.002, { shadow: false });
    let gap = 0; for (let q = a0 + 0.03; q < a1 - 0.03; q += bar) { if (gap > 0) { gap--; continue; } if (((Math.sin(q * 91.7 + s * 3 + at) * 43758.5) % 1 + 1) % 1 > 0.985) { gap = 9; continue; } put('hbPlastic', q, q + bar * 0.62, 0.037, 0.033 + G, 0.001, 0.016, { shadow: false }); }
    for (const u of [0.09, 0.2]) put('hbPlastic', a0, a1, u, u + 0.016, 0, 0.012, { shadow: false });
  }
  // Ladder in each corner of the deep end is gone for ramp and stair; two remain at the long sides
  for (const [x, s] of [[2.2, 1], [-3.2, -1]]) {
    const z = s * z1, f = L.groundY(x, 0); for (const e of [-0.25, 0.25]) b.pipe('hbSteel', [[x + e, 0.01, z + s * 0.62], [x + e, 0.86, z + s * 0.62], [x + e, 0.86, z - s * 0.09], [x + e, f + 0.28, z - s * 0.09]], 0.02, { bend: 0.2, seg: 10 });
    for (let y = -0.28; y > f + 0.25; y -= 0.27) { b.span('hbSteel', x - 0.25, x + 0.25, y - 0.012, y + 0.012, z - s * 0.13, z - s * 0.05, { bevel: 0.006 }); b.span('hbRubber', x - 0.2, x + 0.2, y + 0.012, y + 0.0165, z - s * 0.12, z - s * 0.06, { shadow: false }); }
  }
  // Under-water lamps and inlets
  for (const s of [-1, 1]) {
    const ring = (x, y, r, m2, lens) => { const M = new THREE.Matrix4().makeRotationX(s > 0 ? -Math.PI / 2 : Math.PI / 2).setPosition(x, y, s * z1); b.lathe('hbSteel', 0, 0, 0, [[r * 0.72, 0.004], [r * 0.76, 0.03], [r * 0.95, 0.03], [r, 0.012], [r, 0]], { matrix: M, seg: 20 }); b.cyl(m2, [0, 0, 0], [0, 0.012, 0], r * 0.74, { matrix: M, seg: 20 }); if (lens) for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; b.cyl('hbSteel', [Math.cos(a) * r * 0.86, 0.02, Math.sin(a) * r * 0.86], [Math.cos(a) * r * 0.86, 0.037, Math.sin(a) * r * 0.86], 0.009, { matrix: M, seg: 6 }); } };
    for (const x of [-4.6, -0.6, 3.4, 6.6]) ring(x + s * 0.4, -0.62, 0.17, (x + s) % 3 > 1 ? 'hbShadow' : 'hbDead', true); for (const x of [-6, -2.6, 1.2, 5]) ring(x - s * 0.3, L.groundY(x, 0) + 0.24, 0.05, 'hbShadow');
  }
  // Drain at the deepest point
  b.span('rust', x1 - 0.75, x1 - 0.15, deep, deep + 0.045, -0.3, 0.3, { bevel: 0.01 }); for (let i = 0; i < 9; i++) b.span('hbShadow', x1 - 0.7, x1 - 0.2, deep + 0.045, deep + 0.0495, -0.26 + i * 0.062, -0.232 + i * 0.062, { shadow: false });
  for (const [x, z] of [[-9.6, -6], [-3.8, 6.9], [6.3, 6.9], [9.4, -4.8], [-14.2, 6.3], [14.6, -1.2], [-9, -9.9], [6, -10.2]]) { b.cyl('hbSteel', [x, 0, z], [x, 0.004, z], 0.1, { seg: 20, shadow: false }); for (let k = 0; k < 5; k++) b.box('hbShadow', x, 0.002, z - 0.06 + k * 0.03, 0.13 - Math.abs(k - 2) * 0.02, 0.0063, 0.012, { shadow: false }); }
  const y = -0.42; for (const s of [-1, 1]) for (const [n, x] of [['d1', x0 + 0.5], ['d2', 0], ['d3', x1 - 2.7]]) S.put(n, x, y, s * (z1 - 0.012), s > 0 ? 'north' : 'south', { scale: 0.8 });
}
// Tubes in the annexes (some dead, one hanging by its wire), opal globes on rods in the hall
function lamps(b, L, rnd) {
  const tube = (x, y, z, turn, lit, tilt = 0) => { const M = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0, turn, tilt)).setPosition(x, y, z), o = { matrix: M }; b.box('paintWhite', 0, 0, 0, 1.3, 0.055, 0.17, { ...o, bevel: 0.012 }); for (const s of [-1, 1]) { b.cyl(lit ? 'hbTube' : 'hbDead', [-0.6, -0.022, s * 0.045], [0.6, -0.022, s * 0.045], 0.014, { ...o, seg: 8, shadow: false }); for (const e of [-1, 1]) b.box('hbPlastic', e * 0.615, -0.045, s * 0.045, 0.03, 0.05, 0.034, o); } };
  for (const l of L.lamps) if (l.kind === 'ceiling') tube(l.x, l.y - 0.04 > 3.05 ? 3.5 : 3.02, l.z, Math.abs(l.x) > 14 ? Math.PI / 2 : 0, true);
  for (const [x, y, z, t, k] of [[-9.9, 3.02, -10, 0, 0], [0.9, 3.02, -10, 0, 0], [10.6, 3.02, -10, 0, 0], [-15.4, 3.5, -3.2, Math.PI / 2, 0], [-7.4, 3.5, 10, 0, 0], [4.6, 3.42, 10, 0, 0.16], [8, 3.5, 10, 0, 0], [15.6, 3.5, 6, Math.PI / 2, 0], [14.6, 2.76, -2, Math.PI / 2, 0]]) tube(x, y, z, t, false, k);
  for (const z of [-5.6, 5.4]) for (const x of [-10.5, -6.3, -2.1, 2.1, 6.3, 10.5]) {
    if (x === 2.1 && z < 0) { b.cyl('hbRubber', [x, 8, z], [x + 0.05, 7.1, z], 0.006, { seg: 5 }); continue; } const y = 6.3; b.cyl('hbSteel', [x, y + 0.2, z], [x, 7.96, z], 0.012, { seg: 8 }); b.lathe('hbSteel', x, y + 0.16, z, [[0, 0.1], [0.05, 0.09], [0.075, 0.02], [0.1, 0]], { seg: 14 });
    b.add('hbOpal', new THREE.SphereGeometry(0.21, b.plain ? 10 : 18, b.plain ? 6 : 10).translate(x, y, z)); b.lathe('hbSteel', x, 7.9, z, [[0.06, 0], [0.06, 0.07], [0, 0.08]], { seg: 12 });
  }
}
// Every pipe has two ends (rooms.js)
function pipes(b, L) {
  const run = (m, r, ...p) => { b.pipe(m, p, r, { seg: 14 }); for (let i = 0; i + 1 < p.length; i++) { const [A, B] = [p[i], p[i + 1]], len = Math.hypot(...A.map((v, k) => B[k] - v)); for (let d = 0.6 + (A[1] * 7 % 1) * 0.3; d < len - 0.3; d += 2.1) { const q = A.map((v, k) => v + (B[k] - v) * d / len), e = A.map((v, k) => v + (B[k] - v) * (d + 0.05) / len); b.cyl('steel', q, e, r + 0.012, { seg: 12 }); if (Math.abs(A[1] - B[1]) < 0.01 && q[1] > 2.2) b.cyl('steel', q, [q[0], 3.6, q[2]], 0.007, { seg: 5, shadow: false }); } } };
  const F = [-3.6, -1.6, 0.4], z = 11.55; // header above and below the filters, along the outer wall
  run('paintTeal', 0.085, [3.4, 1.0, 9.1], [3.4, 3.05, 9.1], [3.4, 3.05, z], [-4.6, 3.05, z], [-4.6, 0, z]); run('paintGrey', 0.085, [-4.3, 0, z], [-4.3, 0.3, z], [2.4, 0.3, z], [2.4, 2.75, z], [8.7, 2.75, z], [8.7, 2.75, 11.2], [12.1, 2.75, 11.2], [12.1, 2.75, 9.6], [12.1, 2.1, 9.6]);
  for (const x of F) { run('paintTeal', 0.06, [x + 0.35, 3.05, z], [x + 0.35, 2.72, z], [x + 0.35, 2.72, 10.95], [x + 0.35, 2.3, 10.95]); valve(b, x + 0.35, 2.9, z, 'z'); }
  run('rust', 0.05, [9.3, 3.2, 8.3], [17.6, 3.2, 8.3]); run('rust', 0.05, [-17.6, 3.2, 8.3], [9.1, 3.2, 8.3]); run('paintRed', 0.045, [11.6, 1.9, 9.1], [11.6, 3.35, 9.1], [11.6, 3.35, 8.45], [17.5, 3.35, 8.45]); run('paintOchre', 0.03, [17.1, 1.55, 11.1], [17.1, 2.9, 11.1], [17.1, 2.9, 11.62], [8.8, 2.9, 11.62]);
  for (const y of [3.36, 3.42]) run('hbPlastic', 0.012, [-17.6, y, 11.7], [17.6, y, 11.7]);
  // Cable tray down the corridor
  b.span('steel', -17.6, 17.6, 3.3, 3.306, 9.45, 9.75); for (const q of [9.45, 9.75]) b.span('steel', -17.6, 17.6, 3.293, 3.36, q - 0.004, q + 0.004); for (let i = 0; i < 5; i++) b.cyl('hbRubber', [-17.6, 3.322, 9.5 + i * 0.048], [17.6, 3.322, 9.5 + i * 0.05], 0.014, { seg: 6, shadow: false }); for (let x = -17; x < 17.6; x += 1.7) for (const q of [9.44, 9.76]) b.cyl('steel', [x, 3.3, q], [x, 3.6, q], 0.006, { seg: 5, shadow: false });
  // Air duct over the changing rooms with outlets; the west end has come down a little
  const D = 'paintGrey'; b.span(D, -9.4, -0.2, 2.62, 2.98, -8.62, -8.22, { bevel: 0.008 }); b.span(D, 0.2, 9.4, 2.62, 2.98, -8.62, -8.22, { bevel: 0.008 }); for (let x = -9; x < 9.4; x += 1.5) { b.span('steel', x - 0.02, x + 0.02, 2.6, 3, -8.64, -8.2, { bevel: 0.004 }); if (Math.round(x * 2) % 2) continue; b.span('hbShadow', x + 0.445, x + 0.955, 2.612, 2.625, -8.555, -8.295, { shadow: false }); for (let k = 0; k < 6; k++) b.box('hbAlu', x + 0.7, 2.602, -8.53 + k * 0.042, 0.5, 0.012, 0.022, { rotX: 0.6, shadow: false }); }
  // Pipes to the showers
  for (const s of [-7.1, -5.7, -4.3, -2.9]) { b.pipe('hbSteel', [[16.02, 0.9, s], [15.96, 0.9, s], [15.96, 2.16, s], [15.72, 2.16, s], [15.72, 2.08, s]], 0.011, { seg: 8, bend: 0.05 }); b.lathe('hbSteel', 15.72, 2.03, s, [[0, 0], [0.055, 0], [0.058, 0.012], [0.02, 0.05], [0, 0.055]], { seg: 16 }); b.box('hbSteel', 16, 1.05, s, 0.07, 0.13, 0.1, { bevel: 0.012 }); b.cyl('hbSteel', [15.9, 1.115, s], [15.98, 1.115, s], 0.032, { seg: 12 }); b.box('hbPlastic', 15.99, 1.42, s + 0.3, 0.1, 0.02, 0.14, { bevel: 0.006 }); }
}
const valve = (b, x, y, z, axis) => { b.cyl('rust', [x, y - 0.09, z], [x, y + 0.09, z], 0.095, { seg: 10 }); const d = axis === 'z' ? [0, 0, -1] : [1, 0, 0]; b.cyl('steel', [x, y, z], [x + d[0] * 0.26, y, z + d[2] * 0.26], 0.014, { seg: 8 }); b.add('paintRed', new THREE.TorusGeometry(0.1, 0.012, 6, 18).translate(x, y, z - 0.26)); for (let k = 0; k < 2; k++) b.box('paintRed', x, y - 0.008, z - 0.26, k ? 0.016 : 0.2, 0.016, k ? 0.012 : 0.02, { rotZ: k ? 0 : 0.5 }); };

// Fixtures. u runs along the wall, d out of it.
const frame = (f) => { const s = f.face === 'west' ? -1 : 1; return (b, m, u0, u1, v0, v1, d0, d1, o) => b.span(m, f.x + s * d0, f.x + s * d1, f.y + v0, f.y + v1, f.z + u0, f.z + u1, o); };
const FIX = {
  entrance(b, f, S, rnd) { // four glazed leaves in aluminium, boarded up from outside, daylight in the gaps
    const p = frame(f), [w, h] = f.size, W = w / 2, H = h / 2; p(b, 'hbSky', -W, W, -H, H, 0.005, 0.012, { shadow: false }); let y = -H; while (y < H - 0.05) { const t = Math.min(H - y, rnd(0.17, 0.24)), skew = rnd(-0.006, 0.006); b.box('hbBoard', f.x + 0.03, f.y + y, f.z, 0.024, t - rnd(0.008, 0.035), w - 0.05, { rotX: skew, bevel: 0.004 }); y += t; }
    for (const u of [-W, -W / 2, 0, W / 2, W]) p(b, 'hbAlu', u - 0.05, u + 0.05, -H, H, 0.05, 0.11, { bevel: 0.008 }); for (const v of [-H + 0.04, 0.72, H - 0.04]) p(b, 'hbAlu', -W, W, v - 0.045, v + 0.045, 0.056, 0.104, { bevel: 0.008 }); for (const u of [-0.17, 0.17]) { b.pipe('hbSteel', [[f.x + 0.1, f.y - 0.5, f.z + u], [f.x + 0.19, f.y - 0.5, f.z + u], [f.x + 0.19, f.y + 0.1, f.z + u], [f.x + 0.1, f.y + 0.1, f.z + u]], 0.014, { seg: 10, bend: 0.04 }); }
    b.add('steel', new THREE.TorusKnotGeometry(0.1, 0.014, 60, 6, 3, 2).scale(0.5, 1.2, 1).translate(f.x + 0.2, f.y - 0.22, f.z)); S.put('closed', f.x + 0.115, f.y + 0.3, f.z - 0.95, 'east', { roll: 0.03 }); // mat well: coir between strips of aluminium
    p(b, 'hbCoir', -W - 0.05, W + 0.05, -H, -H + 0.014, 0.2, 1.3, { bevel: 0 }); for (const [u0, u1, d0, d1] of [[-W - 0.09, W + 0.09, 0.16, 0.2], [-W - 0.09, W + 0.09, 1.3, 1.34], [-W - 0.09, -W - 0.05, 0.2, 1.3], [W + 0.05, W + 0.09, 0.2, 1.3], [-0.02, 0.02, 0.2, 1.3]]) p(b, 'hbAlu', u0, u1, -H, -H + 0.02, d0, d1, { bevel: 0.004 });
  },
  emergencyExit(b, f, S) {
    const p = frame(f), [w, h] = f.size, W = w / 2, H = h / 2; for (const u of [-W - 0.05, W + 0.05]) p(b, 'paintGrey', u - 0.05, u + 0.05, -H, H, 0, 0.13, { bevel: 0.008 }); p(b, 'paintGrey', -W - 0.1, W + 0.1, H, H + 0.09, 0, 0.13, { bevel: 0.008 });
    for (const s of [-1, 1]) { p(b, 'paintTeal', s * 0.006, s * W, -H + 0.01, H, 0, 0.055, { bevel: 0.008 }); p(b, 'hbSteel', s * 0.1, s * (W - 0.08), -0.12, -0.06, 0.1, 0.14, { bevel: 0.015 }); for (const u of [0.1, W - 0.1]) p(b, 'paintGrey', s * u - 0.04, s * u + 0.04, -0.16, -0.02, 0.05, 0.12, { bevel: 0.01 }); p(b, 'hbSteel', s * 0.06, s * (W - 0.04), -H + 0.02, -H + 0.26, 0.055, 0.058); }
    for (let i = 0; i < 9; i++) { const u = -0.2 + i * 0.05, v = -0.14 - Math.sin(i / 8 * Math.PI) * 0.12; b.add('steel', new THREE.TorusGeometry(0.026, 0.006, 5, 10).rotateY(i % 2 ? Math.PI / 2 : 0.3).translate(f.x - 0.17, f.y + v, f.z + u)); } p(b, 'paintOchre', -0.03, 0.03, -0.34, -0.27, 0.15, 0.18, { bevel: 0.006 });
  },
  emergencyLight(b, f) { const p = frame(f); p(b, 'hbPlastic', -0.27, 0.27, -0.11, 0.11, 0, 0.05, { bevel: 0.01 }); p(b, 'hbWarm', -0.24, 0.24, -0.08, 0.08, 0.05, 0.1, { bevel: 0.02, shadow: false }); },
  clock(b, f, S) {
    const M = new THREE.Matrix4().makeRotationZ(-Math.PI / 2).setPosition(f.x, f.y, f.z); b.lathe('hbSteel', 0, 0, 0, [[0, 0], [0.75, 0], [0.77, 0.03], [0.77, 0.1], [0.72, 0.1], [0.7, 0.05], [0, 0.05]], { matrix: M, seg: 40 }); S.put('clock', f.x + 0.054, f.y, f.z, 'east', { scale: 0.99 });
    const hand = (a, len, w, d) => b.box('hbRubber', f.x + d, f.y + Math.cos(a) * len * 0.4 - len / 2, f.z - Math.sin(a) * len * 0.4, 0.008, len, w, { rotX: -a }); hand(2.05, 0.42, 0.05, 0.066); hand(5.3, 0.6, 0.034, 0.076); b.cyl('hbSteel', [f.x + 0.05, f.y, f.z], [f.x + 0.09, f.y, f.z], 0.035, { seg: 14 });
  },
  scoreboard(b, f, S) { const p = frame(f), [w, h] = f.size; p(b, 'paintGrey', -w / 2, w / 2, -h / 2, h / 2, 0, 0.13, { bevel: 0.015 }); for (const v of [-h / 2, h / 2]) p(b, 'hbAlu', -w / 2 - 0.03, w / 2 + 0.03, v - 0.03, v + 0.03, 0, 0.17, { bevel: 0.008 }); for (const u of [-w / 2, w / 2]) p(b, 'hbAlu', u - 0.03, u + 0.03, -h / 2 + 0.03, h / 2 - 0.03, 0, 0.17, { bevel: 0.008 }); S.put('score', f.x - 0.138, f.y, f.z, 'west', { scale: 1.02 }); for (const u of [-1.6, 1.6]) b.cyl('hbRubber', [f.x - 0.05, f.y + h / 2, f.z + u], [f.x - 0.02, 7.9, f.z + u], 0.012, { seg: 6 }); },
  electric(b, f, S) {
    const p = frame(f), [w, h, d] = f.size; for (const s of [-1, 1]) { p(b, 'paintGrey', s < 0 ? -w / 2 : 0.005, s < 0 ? -0.005 : w / 2, -h / 2, h / 2, 0, d, { bevel: 0.01 }); p(b, 'paintGrey', s < 0 ? -w / 2 + 0.05 : 0.05, s < 0 ? -0.05 : w / 2 - 0.05, -h / 2 + 0.06, h / 2 - 0.06, d, d + 0.012, { bevel: 0.006 }); p(b, 'hbRubber', s * 0.09 - 0.015, s * 0.09 + 0.015, -0.12, 0.06, d + 0.012, d + 0.045, { bevel: 0.008 }); for (let k = 0; k < 6; k++) p(b, 'hbShadow', s * 0.42 - 0.13, s * 0.42 + 0.13, -h / 2 + 0.16 + k * 0.03, -h / 2 + 0.17 + k * 0.03, d + 0.008, d + 0.0165, { shadow: false }); }
    S.put('volt', f.x + d + 0.016, f.y + 0.45, f.z - 0.4, 'east', { scale: 0.6 }); for (const [u, m] of [[-0.6, 'hbDead'], [-0.45, 'hbWarm'], [0.3, 'hbDead']]) b.cyl(m, [f.x + d, f.y + 0.7, f.z + u + 0.1], [f.x + d + 0.03, f.y + 0.7, f.z + u + 0.1], 0.016, { seg: 10 }); for (let i = 0; i < 5; i++) b.cyl('hbPlastic', [f.x + 0.06, f.y + h / 2, f.z - 0.6 + i * 0.1], [f.x + 0.06, 3.58, f.z - 0.6 + i * 0.1], 0.013 + (i % 2) * 0.008, { seg: 8 });
  },
  chlorineSign(b, f, S) { S.put('chlorine', f.x + 0.004, f.y, f.z, 'east', { roll: -0.04 }); },
};
// The way of a guest, readable: entrance, changing rooms, showers, hall
function labels(S) {
  const over = 2.36; // hall walls are 0.3 m thick
  S.put('name', -12.835, 4.35, -3.6, 'east', { scale: 0.72 }); S.put('changing', -14.5, over, -7.83, 'south'); S.put('changing', -5.6, over, -7.83, 'south'); S.put('showers', 13.7 + 0.8, over + 0.04, -8.17, 'north', { scale: 0.85 }); S.put('hall', -13.17, 2.82, 4.7, 'west'); S.put('hall', -5.6, over, -8.17, 'north', { scale: 0.85 });
  S.put('gallery', -17.785, 1.95, -0.2, 'east', { scale: 0.85 }); S.put('prices', -17.785, 1.75, 1.5, 'east'); S.put('poster', -13.17, 1.7, -0.9, 'west', { roll: 0.02 }); S.put('cash', -13.17, 2.3, 1.2, 'west', { scale: 0.7 });
  S.put('rules', -12.826, 1.65, -1.6, 'east', { scale: 1.05 }); S.put('nojump', 2.1, 1.95, 7.83, 'north', { scale: 0.85 }); S.put('nojump', 2.9, 2.75, -7.83, 'south', { scale: 0.85 });
  S.put('plant', -6.6, over, 7.83, 'north'); S.put('plant', 6.6, over, 7.83, 'north'); S.put('plant', -15.2, over, 7.83, 'north'); S.put('guard', 12.83, 2.82, 6.6, 'west', { scale: 0.9 }); S.put('firstaid', 14.6, 2.25, 7.83, 'north'); S.put('exit', 17.785, 2.85, 3.7, 'west', { scale: 0.9 }); S.put('exit', 14.9, 2.4, 0.49, 'south', { scale: 0.8 });
  S.put('men', -11, 2.32, -8.17, 'north');
}
