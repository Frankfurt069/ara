// Gallery, its seat steps, stairs, railings; steps, timber ramp and builders' stair in the basin.
import * as THREE from 'three';
import { bench, mid } from '../shapes.js';
export function build(ctx, L) {
  const b = bench(ctx), h = L.buildings.halle, up = h.upperY;
  for (const s of h.slabs) {
    const t = s.t ?? 0.3, y = s.y ?? up;
    if (s.y == null) { // the gallery itself
      b.span('hbFloor', s.x0, s.x1, y - 0.08, y, s.z0, s.z1); b.span('hbForm', s.x0, s.x1, y - t, y - 0.08, s.z0 + 0.02, s.z1 - 0.01); b.span('hbCeil', s.x0, s.x1, y - t - 0.01, y - t, s.z0, s.z1 - 0.02, { shadow: false });
      b.span('hbPaint', -12.84, 12.84, y - t - 0.02, y + 0.09, s.z1 - 0.01, s.z1 + 0.035, { bevel: 0.01 }); b.span('tileTeal', -12.84, 12.84, y - 0.09, y - 0.02, s.z1 + 0.035, s.z1 + 0.045, { shadow: false }); continue;
    }
    if (s.mat === 'tileWhite') { b.span('hbCeil', s.x0, s.x1, y - t, y, s.z0, s.z1); continue; } // showers
    b.span('hbFloor', s.x0, s.x1, y - t, y, s.z0, s.z1, { bevel: 0.015 }); // seat steps with slats
    const wide = s.x1 - s.x0; for (let k = 0; k < 3; k++) for (let i = 0; i < 3; i++) { const a = s.x0 + 0.1 + i * (wide - 0.2) / 3; if ((k * 7 + i * 5 + Math.round(y * 10)) % 11 === 4) continue; b.span('wood', a + 0.01, a + (wide - 0.2) / 3 - 0.01, y + 0.025, y + 0.055, s.z1 - 0.09 - k * 0.135 - 0.115, s.z1 - 0.09 - k * 0.135, { bevel: 0.006 }); }
    for (let x = s.x0 + 0.5; x < s.x1; x += 1.1) b.span('steel', x - 0.02, x + 0.02, y, y + 0.025, s.z1 - 0.5, s.z1 - 0.07);
  }
  for (const s of h.stairs) (s.kind === 'ramp' ? ramp : s.kind === 'scaffoldStairs' ? site : flight)(b, s);
  // Railing of the gallery: flat steel posts, round bars, a wooden rail worn by hands
  for (const [, z, a, c, y] of h.rails) {
    const n = 10, step = (c - a) / n; b.span('wood', a, c, y + 1.02, y + 1.065, z - 0.032, z + 0.032, { bevel: 0.014 }); b.span('paintTeal', a + 0.022, c - 0.022, y + 0.985, y + 1.02, z - 0.02, z + 0.02); b.span('paintTeal', a + 0.022, c - 0.022, y + 0.12, y + 0.15, z - 0.015, z + 0.015);
    for (let i = 0; i <= n; i++) { const x = Math.min(c - 0.03, Math.max(a + 0.03, a + i * step)); b.span('paintTeal', x - 0.012, x + 0.012, y, y + 1, z - 0.03, z + 0.03); b.span('paintTeal', x - 0.05, x + 0.05, y, y + 0.01, z - 0.05, z + 0.045); }
    const gap = b.plain ? 0.36 : 0.125; for (let x = a + gap; x < c - 0.05; x += gap) if (Math.abs((x - a) / step - Math.round((x - a) / step)) * step > 0.03) b.span('paintTeal', x - 0.007, x + 0.007, y + 0.15, y + 0.985, z - 0.007, z + 0.007, { shadow: true });
  }
  return b.done();
}
const frameOf = ({ x, z, dir: [dx, dz], y = 0 }) => new THREE.Matrix4().makeBasis(new THREE.Vector3(dx, 0, dz), new THREE.Vector3(0, 1, 0), new THREE.Vector3(-dz, 0, dx)).setPosition(x, y, z);
// Solid stair: a profile with a sloped soffit, edges of artificial stone, rubber strips, steel handrail
function flight(b, s) {
  const pool = s.kind === 'steps', { width: w, run, height } = s, n = Math.round(height / 0.18), r = run / n, t = height / n, M = frameOf(s), o = { matrix: M }, core = pool ? 'tileWhite' : 'hbForm', top = pool ? 'tileWhite' : 'hbFloor';
  const p = new THREE.Shape(); p.moveTo(0, 0); for (let i = 0; i < n; i++) { p.lineTo(i * r, (i + 1) * t - 0.004); p.lineTo((i + 1) * r, (i + 1) * t - 0.004); } if (pool) p.lineTo(run, 0); else { p.lineTo(run, height - 0.32); p.lineTo(0.35, 0); }
  b.add(core, new THREE.ExtrudeGeometry(p, { depth: w, bevelEnabled: false }).translate(0, 0, -w / 2), o);
  for (let i = 0; i < n; i++) {
    b.box(pool ? 'tileTeal' : top, i * r + 0.035 + (pool ? 0 : r / 2 - 0.045), (i + 1) * t - (pool ? 0.045 : 0.04), 0, pool ? 0.09 : r + 0.03, pool ? 0.048 : 0.042, w + (pool ? 0 : 0.03), { ...o, bevel: 0.008 }); if (!pool) b.box('hbRubber', i * r + 0.03, (i + 1) * t, 0, 0.045, 0.006, w - 0.08, { ...o, shadow: false });
  }
  if (pool) { // handrail in the middle of the broad steps would block them; two at the sides
    for (const e of [-1, 1]) b.pipe('hbSteel', [[-0.25, 0.02, e * (w / 2 - 0.22)], [-0.25, 0.92, e * (w / 2 - 0.22)], [run + 0.15, height + 0.92, e * (w / 2 - 0.22)], [run + 0.45, height + 0.92, e * (w / 2 - 0.22)], [run + 0.45, height - 0.01, e * (w / 2 - 0.22)]], 0.021, { ...o, bend: 0.12, seg: 10 }); return;
  }
  for (const e of [-1, 1]) {
    const z = e * (w / 2 - 0.045), up = height / run, at = (q, k) => [q, up * q + k + t, z]; b.pipe('hbSteel', [at(-0.1, 0.92), at(run + 0.02, 0.92)], 0.022, { ...o, seg: 10 }); for (const k of [0.3, 0.6]) b.pipe('paintTeal', [at(0.05, k), at(run - 0.05, k)], 0.011, { ...o, seg: 6 });
    for (let i = 1; i < n; i += 3) b.cyl('paintTeal', [i * r + r / 2, (i + 1) * t, z], at(i * r + r / 2, 0.92), 0.016, { ...o, seg: 8 });
  }
}
// Barrow ramp: boards with gaps on two beams, battens to stop the feet
function ramp(b, s) {
  const { width: w, run, height } = s, M = frameOf(s), a = Math.atan2(height, run), len = Math.hypot(run, height), rnd = b.random('ramp'), R = M.clone().multiply(new THREE.Matrix4().makeRotationZ(a)), o = { matrix: R };
  for (let i = 0; i < 5; i++) { const z = -w / 2 + (i + 0.5) * w / 5; for (const [p, q] of i % 2 ? [[-0.05, len * 0.58], [len * 0.585, len + 0.12]] : [[-0.08, len * 0.4], [len * 0.405, len + 0.1]]) b.box('hbBoard', (p + q) / 2 + rnd(-0.03, 0.03), -0.04 + rnd(0, 0.006), z, q - p, 0.042, w / 5 - 0.014, { ...o, bevel: 0.006 }); }
  for (let x = 0.3; x < len; x += 0.42) b.box('wood', x, 0.001, rnd(-0.02, 0.02), 0.05, 0.022, w * 0.92, { ...o, bevel: 0.005, rotY: rnd(-0.02, 0.02) });
  for (const z of [-0.45, 0.45]) b.box('woodDark', len / 2, -0.2, z * w / 1.4, len, 0.155, 0.075, { ...o, bevel: 0.008 });
  for (const f of [0.45, 0.8]) for (const z of [-0.45, 0.45]) b.box('woodDark', run * f, 0, z * w / 1.4, 0.09, height * f - 0.18, 0.09, { matrix: M });
  for (const z of [-1, 1]) { for (const f of [0.03, 0.5, 0.97]) b.box('hbBoard', run * f, height * f - 0.1, z * (w / 2 + 0.02), 0.09, 1.1, 0.045, { matrix: M, bevel: 0.006 }); b.box('hbBoard', len / 2, 0.92, z * (w / 2 + 0.05), len, 0.12, 0.028, { ...o, bevel: 0.005 }); }
}
// Stair of the scaffolders: channel strings, treads of grating, tube rails with couplers
function site(b, s) {
  const { width: w, run, height } = s, M = frameOf(s), a = Math.atan2(height, run), len = Math.hypot(run, height), R = M.clone().multiply(new THREE.Matrix4().makeRotationZ(a)), n = Math.round(height / 0.18), r = run / n, t = height / n;
  for (const e of [-1, 1]) {
    const z = e * (w / 2 - 0.02); b.box('paintOchre', len / 2, -0.14, z, len, 0.17, 0.012, { matrix: R }); for (const k of [-0.145, 0.02]) b.box('paintOchre', len / 2, k, z + e * 0.02, len - 0.012, 0.012, 0.045, { matrix: R });
    for (const k of [0.5, 0.98]) b.cyl('steel', [-0.1, k, z + e * 0.045], [len + 0.2, k, z + e * 0.045], 0.024, { matrix: R, seg: 10 }); for (const f of [0.04, 0.5, 0.98]) { b.cyl('steel', [run * f, height * f - 0.15, z + e * 0.045], [run * f, height * f + 1.15, z + e * 0.045], 0.024, { matrix: M, seg: 10 }); for (const k of [0.5, 0.98]) b.box('rust', run * f, height * f + k - 0.02, z + e * 0.045, 0.075, 0.09, 0.075, { matrix: M, bevel: 0.015 }); }
  }
  for (let i = 0; i < n; i++) { const x = (i + 0.5) * r, y = (i + 1) * t; for (let k = 0; k < (b.plain ? 2 : 6); k++) b.box('steel', x - 0.13 + k * (b.plain ? 0.2 : 0.052), y - 0.034, 0, b.plain ? 0.15 : 0.006, 0.032, w - 0.06, { matrix: M }); if (!b.plain) for (let q = 0; q < 7; q++) b.box('steel', x, y - 0.016, -w / 2 + 0.1 + q * (w - 0.2) / 6, 0.27, 0.009, 0.009, { matrix: M }); b.box('steel', x - 0.14, y - 0.034, 0, 0.008, 0.036, w - 0.05, { matrix: M }); }
}
