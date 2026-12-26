// Conveyor bridge: a riveted lattice bridge that carried the salt on a rubber belt from the boiling hall to the heap in the yard and to the loading chute at the office.
// The belt runs on the north side, people walked on the grating beside it. Belt 2 stopped with salt on it. Sizes: layout.foerderbruecke; the belt of the hall drops onto the tail end at x -12.6.
import * as THREE from 'three';
import { build as base } from '../base/foerderbruecke.js';
import { bench } from './steel/materials.js';
import { between, bar, grid, steelStairs, motor, tray, skin, funnel, rough } from './steel/steelwork.js';
import { writing } from '../salzwerk/shapes.js';
import { models } from '../salzwerk/models.js';
const FRAME = 'swGrey', RAIL = 'swOchre', DRIVE = 'swOchre', ZINC = 'galvanised';

export async function build(ctx, L) {
  const b = bench(ctx, 'bridge'), t = writing(ctx), m = models(ctx), f = L.foerderbruecke, { y, x0, x1, z, railZ: [zn, zs], beltZ, beltTop = 0.62 } = f, plain = b.plain, len = x1 - x0, cx = (x0 + x1) / 2, edge = beltZ + 0.52, bays = Math.round(len / 2), step = len / bays;
  // Two lattice girders with the rail as upper chord
  for (const [k, s] of [[zn, -1], [zs, 1]]) {
    const out = s * 0.03; bar(b, FRAME, 'U', [x0 - 0.06, y - 0.27, k + out], [x1 + 0.06, y - 0.27, k + out], 0.28, 0.09, { t: 0.011, side: s }); bar(b, FRAME, 'L', [x0 - 0.04, y + 1.06, k + out], [x1 + 0.04, y + 1.06, k + out], 0.09, 0.08, { t: 0.009, side: s, top: true });
    for (let i = 0; i <= bays; i++) {
      const x = x0 + i * step, node = (yy) => { if (plain) return; b.box(FRAME, x, yy, k + out + s * 0.0165, 0.3, 0.2, 0.01, { shadow: true }); for (const e of [-0.1, 0, 0.1]) b.bolt(FRAME, [x + e, yy + (yy > y ? 0.13 : 0.07), k + out + s * 0.0215], [0, 0, s], { r: 0.011 }); };
      bar(b, FRAME, 'L', [x, y - 0.13, k + out], [x, y + 1.03, k + out], 0.06, 0.055, { t: 0.007, side: s, up: [1, 0, 0] }); node(y - 0.14); node(y + 0.88);
      if (i < bays) { const up = i < bays / 2, p = [x + 0.04, y - 0.05, k + out + s * 0.03], q = [x + step - 0.04, y + 1, k + out + s * 0.03]; if (!up) { p[1] = y + 1; q[1] = y - 0.05; } bar(b, FRAME, 'L', p, q, 0.05, 0.045, { t: 0.006, side: s }); }
    }
    // Hand rail, knee rail and toe board on the side of the people
    const inside = k - s * 0.015; if (s > 0) { b.cyl(RAIL, [x0, y + 1.13, k + 0.02], [x1, y + 1.13, k + 0.02], 0.023, { seg: 14 }); b.cyl(RAIL, [x0, y + 0.6, inside - 0.012], [x1, y + 0.6, inside - 0.012], 0.015, { seg: 10 }); b.box(RAIL, cx, y + 0.012, inside - 0.004, len, 0.12, 0.006, { shadow: true }); }
  }
  // Cross beams, stringers, wind bracing, grating in panels of a metre
  for (let i = 0; i <= bays; i++) { const x = x0 + i * step; bar(b, FRAME, 'I', [x, y - 0.16, zn + 0.04], [x, y - 0.16, zs - 0.04], 0.16, 0.08, { t: 0.008 }); if (i < bays && !plain) { b.cyl(FRAME, [x + 0.04, y - 0.3, zn + 0.05], [x + step - 0.04, y - 0.3, zs - 0.05], 0.011, { shadow: true }); b.cyl(FRAME, [x + 0.04, y - 0.325, zs - 0.05], [x + step - 0.04, y - 0.325, zn + 0.05], 0.011, { shadow: true }); } }
  const g0 = edge + 0.03, g1 = zs - 0.05, gz = (g0 + g1) / 2, gd = g1 - g0; for (const k of [g0 + 0.03, g1 - 0.03]) bar(b, FRAME, 'U', [x0, y - 0.0555, k], [x1, y - 0.0555, k], 0.05, 0.03, { t: 0.005, side: k < gz ? 1 : -1 });
  const panels = Math.round(len); for (let i = 0; i < panels; i++) { const x = x0 + (i + 0.5) * (len / panels), w = len / panels - 0.008, swap = i === 9 || i === 20; if (plain && i) continue; if (plain) { b.box('swChecker', cx, y - 0.03, gz, len, 0.03, gd); continue; } if (swap) { b.box('swChecker', x, y - 0.024, gz, w, 0.026, gd, { shadow: true }); for (const e of [-1, 1]) for (const q of [-1, 1]) b.bolt('swSteel', [x + e * (w / 2 - 0.06), y + 0.002, gz + q * (gd / 2 - 0.06)], [0, 1, 0], { r: 0.01 }); } else grid(b, ZINC, x, y, gz, w, gd); }

  // Trestles
  for (const x of f.supports) {
    for (const [zz, s] of [[z - 1.2, -1], [z + 1.2, 1]]) {
      b.box('sfTrim', x, -0.05, zz, 0.9, 0.42, 0.9, { bevel: 0.05 }); b.box('sfTrim', x, 0.365, zz, 0.62, 0.035, 0.62, { bevel: 0.012 }); b.box(FRAME, x, 0.4, zz, 0.46, 0.022, 0.46, { bevel: 0.003 });
      bar(b, FRAME, 'I', [x, 0.42, zz], [x, y - 0.42, zz], 0.28, 0.28, { t: 0.012, up: [0, 0, 1] }); if (plain) continue; for (const e of [-1, 1]) for (const q of [-1, 1]) { b.bolt('swSteel', [x + e * 0.19, 0.422, zz + q * 0.19], [0, 1, 0], { r: 0.017 }); b.cyl('swSteel', [x + e * 0.19, 0.43, zz + q * 0.19], [x + e * 0.19, 0.475, zz + q * 0.19], 0.011); }
      for (const e of [-1, 1]) b.add(FRAME, new THREE.ExtrudeGeometry(new THREE.Shape([[0, 0], [0.09, 0], [0.09, 0.03], [0, 0.22]].map(([p, q]) => new THREE.Vector2(p, q))), { depth: 0.01, bevelEnabled: false }).translate(0.14, 0, -0.005), { matrix: new THREE.Matrix4().makeRotationY(e > 0 ? 0 : Math.PI).setPosition(x, 0.422, zz) });
      // Warning paint against fork lifts, on the flanges
      for (let i = 0; i < 6; i++) for (const e of [-1, 1]) b.box(i % 2 ? 'swBlack' : 'swOchre', x, 0.45 + i * 0.16, zz + e * 0.1431, 0.281, 0.159, 0.0062, { shadow: false });
    }
    bar(b, FRAME, 'I', [x, y - 0.5, z - 1.42], [x, y - 0.5, z + 1.42], 0.18, 0.2, { t: 0.01 }); bar(b, FRAME, 'U', [x, 2.45, z - 1.06], [x, 2.45, z + 1.06], 0.14, 0.06, { t: 0.008 });
    for (const [p, q, o] of [[2.6, y - 0.66, 0.02], [y - 0.66, 2.6, -0.02]]) { b.cyl(FRAME, [x + o, p, z - 1.04], [x + o, q, z + 1.04], 0.013, { shadow: true }); } if (!plain) { b.box(FRAME, x, (2.6 + y - 0.66) / 2 - 0.09, z, 0.014, 0.18, 0.18, { rotX: 0.78 }); }
  }

  // ---- the belt: tail at x0, head over the loading chute
  const deck = y - 0.08, belt = y + beltTop - 0.16, half = 0.42, xa = x0 + 0.42, xe = x1 - 0.75, dl = xe - xa, wing = 0.42, rail0 = beltZ - 0.5, rail1 = beltZ + 0.5;
  for (const s of [-1, 1]) { const k = s < 0 ? rail0 : rail1; bar(b, DRIVE, 'U', [xa - 0.35, belt - 0.03, k], [xe + 0.35, belt - 0.03, k], 0.14, 0.05, { t: 0.007, side: s < 0 ? 1 : -1 }); }
  for (let x = xa + 0.6, i = 0; x < xe - 0.3; x += 2, i++) { for (const k of [rail0 + 0.02, rail1 - 0.02]) { bar(b, DRIVE, 'L', [x, deck, k], [x, belt - 0.1, k], 0.05, 0.05, { t: 0.006, up: [1, 0, 0], side: k < beltZ ? 1 : -1 }); b.box(DRIVE, x, deck, k, 0.14, 0.008, 0.11); } bar(b, DRIVE, 'L', [x, belt - 0.2, rail0 + 0.03], [x, belt - 0.2, rail1 - 0.03], 0.05, 0.05, { t: 0.006 }); }
  // Trough of three rollers every metre, return rollers every three
  const n = Math.floor(dl / 1); for (let i = 1; i < n; i++) {
    const x = xa + (dl * i) / n; b.cyl('swSteel', [x, belt - 0.062, beltZ - 0.15], [x, belt - 0.062, beltZ + 0.15], 0.045, { seg: 14 }); if (!plain) for (const s of [-1, 1]) { b.cyl('swSteel', [x, belt - 0.078, beltZ + s * 0.18], [x, belt + 0.02, beltZ + s * 0.452], 0.04, { seg: 14 }); b.box(DRIVE, x, belt - 0.1, beltZ + s * 0.475, 0.045, 0.21, 0.008); b.box(DRIVE, x, belt - 0.13, beltZ + s * 0.16, 0.045, 0.06, 0.008); }
    if (!plain) b.box(DRIVE, x, belt - 0.14, beltZ, 0.05, 0.02, 0.96); if (!plain && i % 3 === 1) { b.cyl('swSteel', [x + 0.4, belt - 0.27, beltZ - 0.44], [x + 0.4, belt - 0.27, beltZ + 0.44], 0.045, { seg: 14 }); for (const s of [-1, 1]) b.box(DRIVE, x + 0.4, belt - 0.29, beltZ + s * 0.475, 0.05, 0.2, 0.008); }
  }
  const line = [[-half - 0.02, 0.085], [-0.3, 0.03], [-0.17, -0.013], [0, -0.016], [0.17, -0.013], [0.3, 0.03], [half + 0.02, 0.085]], flat = [[-half, -0.016], [-0.3, -0.016], [-0.17, -0.016], [0, -0.016], [0.17, -0.016], [0.3, -0.016], [half, -0.016]], N = plain ? 14 : 112;
  const lie = (u, v) => { const x = xa + u * dl, k = Math.min(1, Math.min(x - xa, xe - x) / 1.1), j = Math.round(v * 6), sag = 0.008 * Math.abs(Math.sin(((x - xa) / dl) * n * Math.PI)); return [x, belt + flat[j][1] * (1 - k) + line[j][1] * k + 0.006 - sag * k, beltZ + flat[j][0] * (1 - k) + line[j][0] * k]; };
  b.add('sfBelt', skin(N, 6, (u, v) => lie(u, 1 - v)), { shadow: true }); if (!plain) b.add('sfBelt', skin(N, 6, (u, v) => { const p = lie(u, v); p[1] -= 0.011; return p; }), { shadow: false });
  b.box('sfBelt', (xa + xe) / 2, belt - 0.237, beltZ, dl, 0.011, half * 2, { shadow: true });
  // Salt that stayed on it: a low ridge that thins out where the wind had it
  if (!plain) b.add('swSalt', skin(N * 2, 8, (u, v) => { const j = 1 - v, w = (j - 0.5) * 2, x = xa + u * dl, thick = Math.max(0, rough(x * 0.45, 3) * 1.9 - 0.62) * Math.min(1, u * 24) * Math.min(1, (1 - u) * 14), wide = 0.1 + 0.2 * Math.min(1, thick * 1.6), a = lie(u, 0.5), rise = Math.abs(w) * wide > 0.17 ? (Math.abs(w) * wide - 0.17) * 0.33 : 0; return [x, a[1] - 0.004 + rise + 0.115 * thick * (1 - w * w) * (0.75 + 0.5 * rough(x * 5, w * 2 + 9)) - (thick < 0.03 ? 0.02 : 0), beltZ + w * wide + (rough(x * 1.4, 20) - 0.5) * 0.07]; }), { shadow: false });
  // Drums with bearings, take-up screws at the tail
  for (const [x, r] of [[xa, 0.112], [xe, 0.112]]) { b.cyl('swBlack', [x, belt - 0.112, beltZ - 0.45], [x, belt - 0.112, beltZ + 0.45], r, { seg: 30 }); b.cyl('swSteel', [x, belt - 0.112, rail0 - 0.12], [x, belt - 0.112, rail1 + 0.05], 0.028, { seg: 14 }); for (const k of [rail0 - 0.03, rail1 + 0.03]) { b.box('swBlack', x, belt - 0.17, k, 0.19, 0.11, 0.055, { bevel: 0.012 }); b.cyl('swBlack', [x, belt - 0.11, k - 0.032], [x, belt - 0.11, k + 0.032], 0.05, { seg: 18 }); } }
  if (!plain) for (const k of [rail0 - 0.03, rail1 + 0.03]) { b.cyl('swSteel', [xa - 0.42, belt - 0.11, k], [xa - 0.09, belt - 0.11, k], 0.011); b.box(DRIVE, xa - 0.36, belt - 0.17, k, 0.012, 0.12, 0.07); for (const e of [-0.02, 0.014]) b.bolt('swSteel', [xa - 0.36 + e, belt - 0.11, k], [e < 0 ? -1 : 1, 0, 0], { r: 0.017, washer: false }); }
  // Feed at the tail: skirt boards with rubber aprons under the belt that comes from the hall
  for (const s of [-1, 1]) { b.box('swTeal', xa + 1.0, belt + 0.1, beltZ + s * 0.37, 1.7, 0.3, 0.006, { rotX: s * 0.2, shadow: true }); b.box('swRubber', xa + 1.0, belt + 0.045, beltZ + s * 0.345, 1.7, 0.1, 0.01, { rotX: s * 0.3 }); if (!plain) for (const e of [-0.6, 0, 0.6]) bar(b, 'swTeal', 'L', [xa + 1 + e, belt - 0.02, beltZ + s * 0.49], [xa + 1 + e, belt + 0.36, beltZ + s * 0.42], 0.035, 0.035, { t: 0.005, up: [1, 0, 0] }); } b.box('swTeal', xa + 0.15, belt + 0.1, beltZ, 0.006, 0.3, 0.7, { shadow: true });
  // Side guards over the return belt, some taken off for the last repair
  for (let i = 0; i < Math.floor(dl / 2); i++) { if (i === 4 || i === 9) continue; const x = xa + 1.62 + i * 2; if (x > xe - 0.9) break; b.box(DRIVE, x, deck + 0.13, rail1 + 0.012, 1.9, 0.27, 0.004, { shadow: true }); if (plain) continue; for (const e of [-1, 1]) for (const h of [0.17, 0.35]) b.bolt('swSteel', [x + e * 0.9, deck + h, rail1 + 0.0145], [0, 0, 1], { r: 0.009 }); b.box('sfDark', x, deck + 0.2, rail1 + 0.0182, 0.5, 0.13, 0.0042, { shadow: false }); for (let k = 0; k < 6; k++) b.box(DRIVE, x, deck + 0.205 + k * 0.023, rail1 + 0.02, 0.5, 0.004, 0.014, { rotX: 0.6, shadow: false }); }
  // Emergency cord along the walkway with switches
  for (let x = xa + 1; x < xe; x += 3) { b.cyl(DRIVE, [x, belt - 0.02, rail1 + 0.02], [x, belt + 0.24, rail1 + 0.02], 0.009, { shadow: false }); if (!plain) b.add('swSteel', new THREE.TorusGeometry(0.014, 0.0035, 5, 12).rotateY(Math.PI / 2), { matrix: new THREE.Matrix4().makeTranslation(x, belt + 0.255, rail1 + 0.02), shadow: false }); }
  if (!plain) { for (let x = xa + 1; x < xe - 3; x += 3) b.cable('swRed', [x, belt + 0.255, rail1 + 0.02], [x + 3, belt + 0.255, rail1 + 0.02], 0.004, { sag: 0.03, seg: 8 }); for (const x of [-4.4, 7.6]) { const q = b.at(x, y + 0.72, rail1 + 0.05); q.box('swOchre', 0, 0, 0, 0.11, 0.17, 0.08, { bevel: 0.01 }); q.cyl('swRed', [0, 0.085, 0.04], [0, 0.085, 0.062], 0.024, { seg: 18 }); q.box(DRIVE, 0, -0.42, -0.02, 0.04, 0.42, 0.008); q.cable('swRubber', [0, 0, 0], [0.03, -0.66, -0.06], 0.006, { sag: -0.02 }); } }

  // ---- drive at the head, outside the north girder on a bracket
  const D = b.at(xe - 0.1, y + 0.02, zn - 0.62), axis = belt - 0.112 - y - 0.02; for (const s of [-1, 1]) { bar(b, FRAME, 'U', [xe - 0.1 + s * 0.42, y - 0.06, zn + 0.05], [xe - 0.1 + s * 0.42, y - 0.06, zn - 1.0], 0.12, 0.05, { t: 0.008, side: -s }); bar(b, FRAME, 'L', [xe - 0.1 + s * 0.42, y - 0.42, zn - 0.03], [xe - 0.1 + s * 0.42, y - 0.12, zn - 0.92], 0.05, 0.05, { t: 0.007 }); }
  D.box('swChecker', 0, -0.018, -0.02, 1.3, 0.016, 0.78, { shadow: true }); D.box('swGrey', 0.1, 0, 0.24, 0.34, axis + 0.17, 0.24, { bevel: 0.025 }); D.cyl('swGrey', [0.1, axis, 0.1], [0.1, axis, 0.38], 0.13, { seg: 26 }); D.cyl('swSteel', [0.1, axis, 0.36], [0.1, axis, 0.68], 0.034, { seg: 16 }); for (const s of [-1, 1]) D.box('swGrey', 0.1, 0, 0.24 + s * 0.14, 0.44, 0.03, 0.05, { bevel: 0.004 });
  motor(D.at(-0.3, 0.17, 0.2), 0.12, 0.34); D.cyl('swRed', [-0.1, 0.17, 0.2], [-0.05, 0.17, 0.2], 0.07, { seg: 18 }); D.box('swTeal', -0.3, 0, 0.2, 0.36, 0.05, 0.26, { bevel: 0.004 }); if (!plain) { D.cable('swRubber', [-0.3, 0.3, 0.2], [-0.62, -0.1, 0.36], 0.011, { sag: 0.12 }); for (const e of [-0.12, 0.12]) D.bolt('swSteel', [0.1 + e, axis, 0.105], [0, 0, -1], { r: 0.009 }); }
  // small rail around it
  for (const [p, q] of [[-0.62, -0.38], [0.62, -0.38]]) D.cyl(RAIL, [p, 0, q], [p, 1.1, q], 0.018); for (const h of [0.55, 1.1]) D.pipe(RAIL, [[-0.62, h, 0.54], [-0.62, h, -0.38], [0.62, h, -0.38], [0.62, h, 0.54]], h > 1 ? 0.02 : 0.013, { bend: 0.06 });

  // ---- hood over the head drum, scraper, chute down to the lorries with a rubber sleeve
  const H0 = xe - 0.75, H1 = xe + 0.42, top = belt + 0.42, zh = 0.49; for (const s of [-1, 1]) b.box('swTeal', (H0 + H1) / 2, deck + 0.05, beltZ + s * zh, H1 - H0, top - deck - 0.05, 0.005, { shadow: true }); b.box('swTeal', (H0 + H1) / 2, top, beltZ, H1 - H0 + 0.05, 0.006, zh * 2 + 0.05, { shadow: true }); b.box('swTeal', H1, deck + 0.05, beltZ, 0.006, top - deck - 0.05, zh * 2 - 0.006, { shadow: true });
  if (!plain) { for (let i = 0; i < 6; i++) b.box('swRubber', H0 + 0.004, belt + 0.03, beltZ - 0.4 + i * 0.16, 0.008, top - belt - 0.04, 0.152, { rotZ: b.random(-0.12, 0.02) }); for (const s of [-1, 1]) { for (const x of [H0 + 0.02, H1 - 0.02]) bar(b, 'swTeal', 'L', [x, deck + 0.05, beltZ + s * (zh + 0.0025)], [x, top, beltZ + s * (zh + 0.0025)], 0.04, 0.04, { t: 0.005, up: [1, 0, 0], side: s }); for (let i = 0; i < 5; i++) b.bolt('swSteel', [H0 + 0.12 + i * 0.22, top - 0.05, beltZ + s * (zh + 0.0025)], [0, 0, s], { r: 0.009 }); } const door = b.at((H0 + H1) / 2 - 0.05, belt + 0.12, beltZ + zh + 0.0035); door.box('swTeal', 0, 0, 0.004, 0.46, 0.24, 0.006, { bevel: 0.002 }); for (const s of [-1, 1]) door.hinge('swSteel', [s * 0.15, 0.235, 0.008], { h: 0.05 }); door.pipe('swSteel', [[-0.05, 0.05, 0.006], [-0.05, 0.05, 0.035], [0.05, 0.05, 0.035], [0.05, 0.05, 0.006]], 0.006, { bend: 0.01 }); }
  const mid = (H0 + H1) / 2 + 0.18, ring = (x, yy, zz, a, d) => [[x - a, yy, zz + d], [x + a, yy, zz + d], [x + a, yy, zz - d], [x - a, yy, zz - d]], c1 = ring(mid, deck + 0.05, beltZ, 0.38, 0.46), c2 = ring(mid, 4.15, beltZ, 0.21, 0.21); funnel(b, 'swTeal', c1, c2); b.cyl('swTeal', [mid, 4.17, beltZ], [mid, 3.82, beltZ], 0.215, { seg: 26 });
  for (let i = 0; i < (plain ? 1 : 5); i++) b.lathe('swRubber', mid, 3.86 - i * 0.16, beltZ, [[0.17, -0.2], [0.225, -0.17], [0.235, -0.03], [0.2, 0.01]], { seg: 24 }); if (!plain) { for (const s of [-1, 1]) b.cable('swSteel', [mid + s * 0.26, 4.2, beltZ], [mid + s * 0.24, 3.05, beltZ], 0.005, { sag: 0.005, seg: 4 }); b.lathe('swSteel', mid, 3.02, beltZ, [[0.225, 0], [0.245, 0], [0.245, 0.05], [0.225, 0.05]], { seg: 26 }); }
  spill(b, mid, L.groundY(mid, beltZ), beltZ, 1.05, 0.1);

  // ---- plough in the middle: throws the salt through the deck onto the heap in the yard
  const px = 5.4, P = b.at(px, belt, beltZ), heap = L.heaps[1]; P.box(DRIVE, 0, 0.3, 0, 0.07, 0.06, 1.12, { shadow: true }); for (const s of [-1, 1]) P.box(DRIVE, 0, -0.05, s * 0.54, 0.09, 0.4, 0.012, { shadow: true }); P.box('swSteel', 0.05, 0.1, 0.02, 0.012, 0.17, 0.98, { rotY: 0.62, shadow: true }); P.box('swRubber', 0.056, 0.055, 0.02, 0.014, 0.06, 0.96, { rotY: 0.62 }); if (!plain) { P.cyl('swSteel', [0, 0.36, 0], [0, 0.56, 0], 0.013); for (const s of [-1, 1]) P.bolt('swSteel', [0.05, 0.33, s * 0.3], [1, 0, 0], { r: 0.011 }); P.at(0, 0.56, 0).lathe('swRed', 0, 0, 0, [[0.1, -0.008], [0.112, 0], [0.1, 0.008], [0.088, 0]], { seg: 24 }); P.at(0, 0.56, 0).box('swRed', 0, -0.006, 0, 0.19, 0.012, 0.022); }
  const a1 = ring(px, y - 0.3, beltZ + 0.1, 0.36, 0.42), drop = Math.min(heap.z - 2.6, 1.9), m1 = [[px - 0.3, 3.98, -1.98], [px + 0.3, 3.98, -1.98], [px + 0.3, 4.4, -2.42], [px - 0.3, 4.4, -2.42]]; funnel(b, 'swTeal', a1, [[px - 0.3, 4.16, beltZ + 0.62], [px + 0.3, 4.16, beltZ + 0.62], [px + 0.3, 4.16, beltZ - 0.02], [px - 0.3, 4.16, beltZ - 0.02]]);
  // the slide: a trough of sheet under the walkway
  const q0 = [px, 4.02, beltZ + 0.1], q1 = [px, 2.45, drop], S = between(b, q0, q1); S.box('swTeal', 0, -0.02, 0, S.long, 0.006, 0.6, { shadow: true }); for (const s of [-1, 1]) { S.box('swTeal', 0.02, -0.014, s * 0.3, S.long - 0.04, 0.3, 0.006, { shadow: true }); S.box('swTeal', 0, 0.28, s * 0.315, S.long - 0.04, 0.03, 0.03); } if (!plain) { for (let i = 0; i < 5; i++) S.box('swTeal', -S.long / 2 + 0.4 + i * 0.95, -0.065, 0, 0.04, 0.045, 0.66); S.add('swSalt', skin(40, 6, (u, v) => { const j = 1 - v, w = (j - 0.5) * 0.5, k = rough(u * 7, 5); return [-S.long / 2 + 0.1 + u * (S.long - 0.2), -0.005 + 0.05 * Math.max(0, k * 1.8 - 0.55) * (1 - (w / 0.26) ** 2) * (0.6 + rough(u * 40, j * 5)), w]; }), { shadow: false }); }
  for (const s of [-1, 1]) for (const [u, zz] of [[0.52, zs + 0.03], [0.02, zn + 0.6]]) { const p = [px + s * 0.33, y - 0.36, zz], k = u ? (zz - q0[2]) / (q1[2] - q0[2]) : 0.05; if (zz > beltZ) b.cyl('steel', p, [px + s * 0.33, q0[1] + (q1[1] - q0[1]) * k + 0.28, zz], 0.011, { shadow: true }); }

  // ---- lamps on masts, cable tray, box, signs, what people left
  for (const x of [-8, 3, 11.6]) { const M = b.at(x, y, zn - 0.05); M.pipe(FRAME, [[0, -0.4, 0], [0, 2.75, 0], [0, 2.95, 0.7]], 0.026, { bend: 0.3 }); for (const h of [-0.25, 0.9]) M.box(FRAME, 0, h, 0.02, 0.1, 0.05, 0.07); enamel(M.at(0, 2.94, 0.78), 0.17); }
  tray(b, [x0 - 0.3, y - 0.52, zn - 0.16], [x1 - 0.2, y - 0.52, zn - 0.16], { w: 0.22, cables: 5 }); if (!plain) for (let x = x0 + 0.4; x < x1; x += 2) b.box(FRAME, x, y - 0.545, zn - 0.13, 0.04, 0.02, 0.32);
  const K = b.at(xe - 1.9, y + 0.62, zn - 0.05, Math.PI); K.box('swGrey', 0, 0, 0.1, 0.42, 0.52, 0.2, { bevel: 0.012 }); K.box('swGrey', 0, 0.02, 0.204, 0.38, 0.48, 0.01, { bevel: 0.004 }); K.box('swGrey', 0, 0.525, 0.12, 0.48, 0.015, 0.28); if (!plain) { K.cyl('swRed', [0, 0.36, 0.21], [0, 0.36, 0.235], 0.03, { seg: 18 }); K.cyl('swGreen', [-0.1, 0.36, 0.21], [-0.1, 0.36, 0.225], 0.016, { seg: 14 }); for (const e of [-0.1, 0, 0.1]) K.cable('swRubber', [e, 0, 0.1], [e * 1.4, -1.1, 0.06], 0.01, { sag: 0.01, seg: 6 }); }
  t.put('BAND 2', K ? xe - 1.9 : 0, y + 0.78, zn - 0.261, 'north', { height: 0.06, color: 0x1a1a18, style: 'paint' });
  const sign = (text, x, zz, face, w, mat, color, height = 0.075) => { const s = face === 'south' ? 1 : -1; b.box(mat, x, y + 0.62, zz, w, 0.24, 0.004, { shadow: true }); if (!plain) for (const e of [-1, 1]) b.bolt('swSteel', [x + e * (w / 2 - 0.03), y + 0.83, zz + s * 0.002], [0, 0, s], { r: 0.007, washer: false }); t.put(text, x, y + 0.74, zz + s * 0.002, face, { height, color, style: 'paint' }); };
  sign('Betreten des Bandes verboten', -9, zs + 0.13, 'south', 1.62, 'swOchre', 0x141518); sign('Durchfahrt 4,3 m', 1, zs + 0.13, 'south', 1.0, 'swWhite', 0x20262a); sign('Tragkraft 250 kg/m²', 9, zs + 0.13, 'south', 1.16, 'swWhite', 0x20262a);
  if (!plain) { m.put('spade', m.at(x0 + 1.9, y + 0.02, zs - 0.13, 0.2, 1, 0.1)); m.put('extinguisher', m.at(9.5, y, zs - 0.2, -0.6)); m.put('bucket', m.at(-6.3, y, zs - 0.24, 1.1)); }

  f.stairs.forEach((s) => steelStairs(b, s, { paint: FRAME, rail: RAIL }));
  // The rails of the bridge end in a round post where the stairs begin
  for (const [x, s] of [[x0, -1], [x1, 1]]) { b.box(FRAME, x + s * 0.03, y - 0.05, (zn + edge) / 2 - 0.02, 0.006, beltTop + 0.05, edge - zn - 0.08, { shadow: true }); b.box(RAIL, x + s * 0.03, y + beltTop + 0.02, (zn + edge) / 2 - 0.02, 0.03, 0.03, edge - zn - 0.08); }
  // Solid: what the stand-in has, plus the belt as a low wall
  const colliders = base(ctx, L).colliders, body = new THREE.BoxGeometry(len - 0.2, beltTop, 1.06).translate(cx, y + beltTop / 2, beltZ - 0.03); colliders.push({ geometry: body, surface: 'metal' }, { geometry: new THREE.BoxGeometry(H1 - H0, top - belt, 1).translate((H0 + H1) / 2, (top + belt) / 2, beltZ), surface: 'metal' });
  return b.done({ colliders, objects: [t.mesh('bridge'), ...(await m.objects())] });
}
/** Enamel shade on a bent arm, looking down, with a dead bulb */
export function enamel(f, r = 0.18, { on = false, mat = 'swGreen' } = {}) {
  f.lathe(mat, 0, -0.17, 0, [[r, 0], [r * 1.02, 0.006], [r * 0.93, 0.045], [r * 0.55, 0.09], [r * 0.3, 0.115], [r * 0.28, 0.17], [0, 0.175]], { seg: 28 }); f.lathe('swWhite', 0, -0.172, 0, [[0, 0.095], [r * 0.5, 0.082], [r * 0.9, 0.042], [r * 0.985, 0.002]], { seg: 28, shadow: false }); f.lathe(on ? 'sfBulb' : 'sfBowl', 0, -0.135, 0, [[0, -0.035], [0.024, -0.024], [0.032, 0], [0.018, 0.035], [0.016, 0.06]], { seg: 14, shadow: false });
}
/** Salt that fell beside a chute: a flat cone, too low to stop a boot */
function spill(b, x, y, z, r, h) { b.add('swSalt', skin(b.plain ? 10 : 30, b.plain ? 3 : 9, (u, v) => { const a = u * Math.PI * 2, q = 1 - v, R = r * q * (0.8 + 0.4 * rough(Math.cos(a) * 1.7 + 5, Math.sin(a) * 1.7 + 5)); return [x + Math.cos(a) * R, y + h * (1 - q) ** 1.5 * (0.7 + 0.6 * rough(Math.cos(a) * R * 3 + 9, Math.sin(a) * R * 3)) + (v > 0 ? 0.006 : -0.01), z - Math.sin(a) * R]; }), { shadow: false }); }
