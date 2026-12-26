// The loading street: worn paint on road and yard, gates and hatches in the walls, the scale with its post, signs. What a body bumps into beyond the walls of base/ gets its own box below.
import * as THREE from 'three';
import { bench, writing } from '../../salzwerk/shapes.js';
import { models } from '../../salzwerk/models.js';
import { minus, rect, around } from '../ground/plan.js';
import { open, thrift } from '../ground/shared.js';
import { gate, hatch } from './gates.js';
const o = { shadow: false };

export async function build(ctx, L) {
  const b = bench(ctx, 'verladestrasse'), rnd = b.at(0).random, { P } = open(ctx, L), t = writing(ctx), m = models(ctx), { bounds: W } = L, S = P.street.y, plain = b.plain, colliders = [], bay = (k) => W.x0 + ((W.x1 - W.x0) / 17) * (k + 0.5), south = W.z1 - 0.2, docks = [5, 8, 11, 13].map(bay);
  const solid = (M, w, h, d, z = d / 2) => colliders.push({ geometry: new THREE.BoxGeometry(w, h, d).translate(0, h / 2, z), surface: 'metal', matrix: M });

  // ---- paint. Corners in metres on the ground; broken places, grids and rails cut it
  const sunk = [...P.drains, ...P.gullies, ...P.ducts, P.scale, P.bed, ...P.breaks.map((q) => around(q.x, q.z, q.r * 2.4, q.r * 2.4)), ...P.holes.map((q) => around(q.x, q.z, q.r * 2.6, q.r * 2.2))], pos = [], uv = [], up = 0.0045;
  const tri = (list, y, tint) => { for (const [x, z, u = 0.5, v = 0.5] of list) { pos.push(x, y + up, z); uv.push(tint + Math.min(0.998, Math.max(0.002, u)), v); } }, height = (z) => (z < P.kerb.z ? P.yard.y : S);
  const strip = (x0, x1, z0, z1, tint = 0, cut = true) => { const r = rect(x0, x1, z0, z1), y = height((z0 + z1) / 2); for (const q of cut ? minus(r, sunk.filter((h) => h.x0 < x1 && h.x1 > x0 && h.z0 < z1 && h.z1 > z0)) : [r]) { const f = (x, z) => [x, z, (x - x0) / (x1 - x0), (z - z0) / (z1 - z0)]; tri([f(q.x0, q.z1), f(q.x1, q.z1), f(q.x1, q.z0), f(q.x0, q.z1), f(q.x1, q.z0), f(q.x0, q.z0)], y, tint); } };
  const poly = (pts, x, z, turn, tint = 0) => { const V = pts.map((p) => new THREE.Vector2(...p)), c = Math.cos(turn), s = Math.sin(turn); for (const f of THREE.ShapeUtils.triangulateShape(V, [])) { const q = f.map((i) => [x + V[i].x * c + V[i].y * s, z - V[i].x * s + V[i].y * c]), area = (q[1][0] - q[0][0]) * (q[2][1] - q[0][1]) - (q[1][1] - q[0][1]) * (q[2][0] - q[0][0]); tri(area > 0 ? [q[0], q[2], q[1]] : q, height(z), tint); } };
  // Lane in the middle, edge of the carriageway, stop bars at gate and scale, arrows
  for (let x = -22; x < 38; x += 5) strip(x - 1.2, x + 1.2, 19.54, 19.66); strip(-23, 38, 11.98, 12.08); const arrow = [[-1.5, -0.09], [0.35, -0.09], [0.35, -0.32], [1.5, 0], [0.35, 0.32], [0.35, 0.09], [-1.5, 0.09]]; poly(arrow, -26.4, 13.2, Math.PI); poly(arrow, 11.4, 17.9, Math.PI); poly(arrow, 14.4, 22.6, 0); strip(-40.5, -40.1, 12.1, 15.7); strip(15.0, 15.2, 23.7, 26.7); strip(24.8, 25, 23.7, 26.7);
  // Box in front of the gate that has to stay free
  const g0 = [-43.35, -41.1, 12.2, 15.8]; strip(g0[0], g0[1], g0[2], g0[2] + 0.1, 1); strip(g0[0], g0[1], g0[3] - 0.1, g0[3], 1); strip(g0[1] - 0.1, g0[1], g0[2] + 0.1, g0[3] - 0.1, 1); for (let i = 0; i < 4; i++) { const z = g0[2] + 0.2 + i * 0.75; poly([[g0[0], z], [g0[0], z + 0.13], [g0[1] - 0.14, z + 1.12], [g0[1] - 0.14, z + 0.99]], 0, 0, 0, 1); }
  // Bays in front of the hatches
  docks.forEach((x, i) => { for (const s of [-1, 1]) strip(x + s * 1.65 - 0.06, x + s * 1.65 + 0.06, 28.4, 33.3, 1); strip(x - 1.59, x + 1.59, 28.4, 28.52, 1); if (!plain) t.put(String(i + 1), x, S + 0.005, 29.3, 0, { height: 0.75, color: 0x8f6a2a, pitch: -Math.PI / 2 }); });
  // Nobody walks here while the crane works: yellow lines beside the track, ways to the doors in the yard
  for (const x of [38.42, 41.5]) { strip(x - 0.06, x + 0.06, -8.4, 10.7, 1); strip(x - 0.06, x + 0.06, 14.6, 33.4, 1); } for (const [x0, x1, z] of [[-11, -2, 8.6], [-11, -2, 10.1]]) strip(x0, x1, z - 0.05, z + 0.05, 1);
  for (let z = 14.8; z < 33; z += 4.6) if (!plain && z > 17) { t.put('GLEISBEREICH', 38.0, S + 0.005, z + 1, Math.PI / 2, { height: 0.24, color: 0x8f6a2a, pitch: -Math.PI / 2 }); z += 5; }
  // Phones have no paint material that knows two colours: yellow becomes a second mesh there
  const lay = (mat, keep) => { const p = [], u = []; for (let i = 0; i < pos.length / 3; i++) if (keep(uv[i * 2] >= 1)) { p.push(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); u.push(uv[i * 2], uv[i * 2 + 1]); } const g = new THREE.BufferGeometry(), nor = new Float32Array(p.length); for (let i = 1; i < nor.length; i += 3) nor[i] = 1; g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); b.add(mat, g, { uv: false, ...o }); };
  if (plain) { lay('outPaint', (y) => !y); lay('paintOchre', (y) => y); } else lay('outPaint', () => true);

  // ---- footing of the outer walls where the street lies lower than the yard
  b.span('outStone', W.x0, W.x1 - 0.3, S - 0.1, 0.012, south - 0.055, south + 0.25, { bevel: 0.012, ...o }); b.span('outStone', W.x0 - 0.1, W.x0 + 0.255, S - 0.1, 0.012, P.kerb.z + 0.18, south, { bevel: 0.012, ...o });
  // ---- hatches in the south wall, gates in west, south and north
  docks.forEach((x, i) => { const f = b.at(x, S, south, Math.PI); hatch(b, t, m, f, i + 1, { ajar: i === 1 ? 0.18 : 0 }); solid(f.matrix, 3, 3.6, 0.16); });
  const west = b.at(W.x0 + 0.2, S, 14.35, Math.PI / 2); gate(b, t, west, 4.3, 2.92, { name: 'TOR 1', panel: 4.05 }); solid(west.matrix, 4.75, 4.1, 0.3); for (const [z, y, turn] of [[south, S, Math.PI], [W.z0 + 0.2, 0, 0]]) { const f = b.at(L.ground.rails.x, y, z, turn); gate(b, t, f, 3.4, 4.05, { name: 'GLEIS', mat: 'paintGrey', step: false }); solid(f.matrix, 3.9, 4.3, 0.32); }
  // Spikes at both ends of the quay, where the wall meets the water
  for (const [z, y] of [[W.z1, 3.2], [W.z0, 3.4]]) { const f = b.at(W.x1, y, z); f.box('steel', 0.02, -2.3, 0, 0.05, 4.6, 0.12); if (plain) continue; for (let i = 0; i <= 12; i++) { const a = -1.45 + (i / 12) * 2.9, r = 1.5; f.cyl('steel', [0.05, Math.sin(a) * 0.25, 0], [Math.cos(a) * r, Math.sin(a) * r * 1.25, 0], 0.011, { seg: 6 }); } f.pipe('steel', [-1.35, -0.7, 0, 0.7, 1.35].map((a) => [Math.cos(a) * 0.9, Math.sin(a) * 1.12, 0]), 0.013, { bend: 0.15 }); }
  // ---- signs
  const plate = (f, w, h, mat = 'swWhite') => { f.box(mat, 0, -h / 2, 0.012, w, h, 0.012, { bevel: 0.003, ...o }); for (const s of [-1, 1]) for (const e of [-1, 1]) f.bolt('steel', [s * (w / 2 - 0.035), e * (h / 2 - 0.035), 0.018], [0, 0, 1], { r: 0.007 }); }, rows = (f, lines) => lines.forEach(([text, y, height, color = 0x17181a]) => t.put(text, 0, y, 0.0185, 0, { height, color, matrix: f.matrix }));
  if (!plain) {
    const a = b.at(W.x0 + 0.2, 2.15, 17.35, Math.PI / 2); plate(a, 0.9, 1.15); a.add('swRed', new THREE.RingGeometry(0.2, 0.26, 36).translate(0, 0.24, 0.0225), o); rows(a, [['10', 0.24, 0.17], ['SCHRITTTEMPO', -0.13, 0.075], ['ALLE FAHRZEUGE', -0.28, 0.055], ['ERST ZUR WAAGE', -0.38, 0.055]]);
    const c = b.at(37.45, 1.9, south, Math.PI); plate(c, 0.8, 0.62, 'swOchre'); rows(c, [['HALT', 0.14, 0.17], ['BEI ZUGVERKEHR', -0.06, 0.062], ['ZUTRITT VERBOTEN', -0.17, 0.062]]); const d = b.at(37.7, 2.3, W.z0 + 0.2, 0); plate(d, 0.8, 0.62, 'swOchre'); rows(d, [['HALT', 0.14, 0.17], ['BEI ZUGVERKEHR', -0.06, 0.062], ['ZUTRITT VERBOTEN', -0.17, 0.062]]);
    [0, 2].forEach((i) => { const f = b.at(docks[i] + 1.98, S + 2.15, south, Math.PI); plate(f, 0.42, 0.6); rows(f, [['MOTOR', 0.18, 0.07], ['AUS', 0.07, 0.07], ['KEILE', -0.1, 0.06], ['VORLEGEN', -0.19, 0.045]]); });
  }
  // Post of the weighbridge: card reader, small display under a hood, lamp for stop and go
  const q = P.scale, w = b.at(q.x1 + 0.9, S, q.z1 + 0.55, -Math.PI / 2); w.box('outStone', 0, -0.04, 0, 0.5, 0.13, 0.42, { bevel: 0.015 }); w.box('swGrey', 0, 0.09, 0, 0.2, 1.05, 0.14, { bevel: 0.012 }); w.box('swGrey', 0, 1.14, 0, 0.46, 0.42, 0.24, { bevel: 0.015 }); w.box('swWhite', 0, 1.6, 0, 0.62, 0.3, 0.02, { bevel: 0.004 }); t.put('WAAGE', 0, 1.75, 0.0105, 0, { height: 0.13, matrix: w.matrix }); t.put('WAAGE', 0, 1.75, -0.0105, Math.PI, { height: 0.13, matrix: w.matrix }); solid(w.matrix, 0.5, 1.6, 0.42, 0);
  if (!plain) { w.box('swBlack', 0, 1.36, 0.122, 0.34, 0.12, 0.006, o); t.put('0,00 T', 0, 1.42, 0.1255, 0, { height: 0.06, color: 0x5a2a18, matrix: w.matrix }); w.box('swBlack', -0.08, 1.22, 0.121, 0.13, 0.02, 0.006, o); for (let i = 0; i < 6; i++) w.box('swCream', 0.07 + (i % 3) * 0.032, 1.2 + Math.floor(i / 3) * 0.035, 0.122, 0.024, 0.025, 0.006, o); for (const s of [-0.13, 0.13]) w.cyl('steel', [s, 1.56, 0], [s, 1.62, 0], 0.012); w.cyl('swGrey', [0, 1.9, 0], [0, 2.3, 0], 0.025); w.box('swBlack', 0, 2.3, 0, 0.18, 0.4, 0.14, { bevel: 0.015 }); for (const [y, c] of [[2.6, 'swRed'], [2.41, 'swGreen']]) { w.add(c, new THREE.SphereGeometry(0.06, 14, 6, 0, 6.3, 0, 1.3).rotateX(Math.PI / 2).translate(0, y, 0.055), o); } for (const s of [-0.2, 0.2]) for (const e of [-0.16, 0.16]) w.bolt('steel', [s, 0.09, e], [0, 1, 0], { r: 0.012 }); }
  // Wheel chocks beside the hatches, chained to the wall by those who had to fetch them too often
  if (!plain) docks.forEach((x, i) => { for (const s of [0, 1]) { const f = b.at(x - 2.05 + s * 0.24, S, south - 0.3 - s * 0.05, rnd(-0.3, 0.3)), sh = new THREE.Shape([[-0.15, 0], [0.15, 0], [0.15, 0.03], [0.02, 0.17], [-0.03, 0.17], [-0.15, 0.03]].map((v) => new THREE.Vector2(...v))); f.add('swOchre', new THREE.ExtrudeGeometry(sh, { depth: 0.17, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 1 }).rotateY(Math.PI / 2).translate(-0.085, 0.006, 0), {}); } if (i % 2 === 0) b.cable('galvanisedOld', [x - 2.05, S + 0.62, south - 0.02], [x - 1.93, S + 0.1, south - 0.22], 0.006, { sag: 0.1 }); });
  return thrift(b).done({ objects: [...await m.objects(), t.mesh('verladestrasse')], colliders });
}
