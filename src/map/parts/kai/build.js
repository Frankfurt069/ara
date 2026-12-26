// The quay: wall with coping stones, cast blocks along the edge, bollards, rings, ladders, fenders, lines to the barge, the sea. Collision is that of base/kai.js.
import * as THREE from 'three';
import { build as base } from '../../base/kai.js';
import { bench, writing } from '../../salzwerk/shapes.js';
import { models } from '../../salzwerk/models.js';
import { ropeCoil } from '../../salzwerk/things.js';
import { open, thrift } from '../ground/shared.js';
import { crane, grab } from './crane.js';
import { barge, DECK, HOLD } from './barge.js';

export async function build(ctx, L) {
  const b = bench(ctx, 'kai'), rnd = (b.random = b.at(0).random), plain = b.plain, { sea: water, time } = open(ctx, L), m = models(ctx), t = writing(ctx), k = L.kai, X = k.edgeX, o = { shadow: false }, colliders = base(ctx, L).colliders, objects = [];
  // Wall down to the bottom, coping stones of 1.2 m, a drip edge towards the water
  const Z = 60; b.box('outStone', X - 0.38, -5, 0, 0.66, 4.63, Z * 2, o); b.box('swTar', X - 0.42, -0.37, 0, 0.5, 0.35, Z * 2, o); for (let z = -Z; z < Z - 0.1;) { const l = plain ? 6 : rnd() < 0.15 ? 0.8 : 1.2; b.box('outStone', X - 0.35, -0.38, z + l / 2, 0.74, 0.4 + rnd(-0.004, 0), l - 0.009, { bevel: rnd() < 0.12 ? 0.04 : 0.018, ...o }); z += l; }
  // Cast blocks that keep lorries from the water: pockets for the fork at the foot, lifting loops, numbers
  const w = 1.8 - 0.03, half = 0.275 - 0.03, prof = new THREE.Shape(plain ? [[-1.8, 0.02], [1.8, 0.02], [1.8, 1.05], [-1.8, 1.05]].map((p) => new THREE.Vector2(...p)) : [[-w, 0.05], [-0.98, 0.05], [-0.95, 0.14], [-0.55, 0.14], [-0.52, 0.05], [0.52, 0.05], [0.55, 0.14], [0.95, 0.14], [0.98, 0.05], [w, 0.05], [w, 1.02], [-w, 1.02]].map((p) => new THREE.Vector2(...p)));
  for (const [i, [x, z]] of k.parapets.entries()) {
    const f = b.at(x, 0, z, Math.PI / 2 + (plain ? 0 : rnd(-0.002, 0.002))), g = new THREE.ExtrudeGeometry(prof, plain ? { depth: 0.55, bevelEnabled: false } : { depth: half * 2, bevelEnabled: true, bevelSize: 0.029, bevelThickness: 0.03, bevelSegments: 2, curveSegments: 1 }).translate(0, 0, plain ? -0.275 : -half); f.add('outStone', g.index ? g.toNonIndexed() : g); if (plain) continue;
    for (const s of [-1.15, 1.15]) { f.add('swShadow', new THREE.CircleGeometry(0.075, 18).rotateX(-Math.PI / 2).translate(s, 1.0548, 0), o); f.add('rust', new THREE.TorusGeometry(0.045, 0.008, 6, 14, Math.PI).translate(s, 1.049, 0), o); }
    t.put(`K ${String(i + 1).padStart(2, '0')}`, 1.42, 0.82, 0.2752, 0, { height: 0.09, color: 0x3a3833, matrix: f.matrix.clone().multiply(new THREE.Matrix4().makeRotationY(Math.PI)) }); if (i % 5 === 2) t.put('SCHWEBENDE LAST', -0.1, 0.55, 0.2752, 0, { height: 0.13, color: 0x8c2f22, matrix: f.matrix.clone().multiply(new THREE.Matrix4().makeRotationY(Math.PI)) });
  }
  // Bollards: cast iron, white head worn to the metal by ropes, set on a plate
  for (const [i, [bx, z]] of k.bollards.entries()) { const x = bx - 0.7, y = Math.abs(z - L.ground.kerb.z) < 0.5 ? L.ground.kerb.y + 0.003 : L.groundY(x, z), B = b.at(x, y, z, i * 0.4); B.box('steel', 0, -0.03, 0, 0.6, 0.042, 0.6, { bevel: 0.008 }); if (!plain) for (const q of [-1, 1]) for (const e of [-1, 1]) B.bolt('steel', [q * 0.24, 0.012, e * 0.24], [0, 1, 0], { r: 0.024 });
    B.lathe('swOchre', 0, 0.012, 0, [[0.255, 0], [0.25, 0.03], [0.21, 0.09], [0.178, 0.17]], { seg: plain ? 12 : 32 }); B.lathe('rust', 0, 0.012, 0, [[0.178, 0.17], [0.165, 0.28], [0.163, 0.42], [0.18, 0.52]], { seg: plain ? 12 : 32 }); B.lathe('swOchre', 0, 0.012, 0, [[0.18, 0.52], [0.235, 0.575], [0.262, 0.61], [0.266, 0.655], [0.245, 0.705], [0.19, 0.738], [0.09, 0.752], [0, 0.755]], { seg: plain ? 12 : 32 }); }
  // ---- crane and barge
  const s = k.barge, V = (...p) => new THREE.Vector3(...p), goal = V(s.x, 0, s.z - 1.6), dx = goal.x - k.crane.x, dz = goal.z - k.crane.z, turn = Math.atan2(-dz, dx), end = crane(b, t, k.crane, turn, [Math.hypot(dx, dz) - 0.26, 14.6]), ship = barge(b, t, m, s.x, k.waterY, s.z); grab(b, goal.x, end.y - 0.2, goal.z, 3.1, turn + 0.5);
  const solid = (x, y, z, sx, sy, sz, surface = 'metal') => colliders.push({ geometry: new THREE.BoxGeometry(sx, sy, sz), surface, only: 'shot', matrix: ctx.map.pose(x, y + sy / 2, z) }), d = k.waterY + DECK; solid(s.x, d - 2.5, s.z + 0.6, 7, 2.5, 24.5); solid(s.x, d, s.z + (HOLD.z0 + HOLD.z1) / 2, HOLD.x * 2, HOLD.high, HOLD.z1 - HOLD.z0, 'salt'); solid(s.x, d, s.z + 8.1, 4.3, 1.2, 4.4); solid(s.x, d + 1.2, s.z + 7.65, 2.7, 2.2, 2.4);
  // Mooring lines: two turns round the bollard, out through the gap between the blocks, down to the deck
  const line = (n, gap, to) => { const [bx, z] = k.bollards[n], x = bx - 0.7, y = L.groundY(x, z), P = [[x + 0.19, y + 0.36, z + 0.03], [43.42, 0.42, gap], ship.bollard(to)]; b.cable('swRope', P[0], P[1], 0.028, { sag: 0.02, seg: 10 }); b.cable('swRope', P[1], P[2], 0.028, { sag: 0.12, seg: 18 }); for (let i = 0; i < 3; i++) { const q = []; for (let j = 0; j <= 7; j++) { const a = (j / 7) * Math.PI * 2; q.push([0.195 + Math.cos(a) * 0.028, 0.29 + i * 0.054 + Math.sin(a) * 0.028]); } b.lathe('swRope', x, y, z, q, { seg: 30, rotZ: 0.05 * (i - 1) }); } for (let i = 0; i < 3; i++) { const e = ship.bollard(to), q = []; for (let j = 0; j <= 6; j++) { const a = (j / 6) * Math.PI * 2; q.push([0.115 + Math.cos(a) * 0.026, i * 0.05 - 0.05 + Math.sin(a) * 0.026]); } b.lathe('swRope', e[0], e[1], e[2] + (i % 2 ? 0.24 : -0.24), q, { seg: 18 }); } };
  line(4, -2, 1); line(7, 18, 2); line(8, 22, 3); if (!plain) ropeCoil(b.at(42.25, L.groundY(42, 19), 18.75, 0.4), 0.34, { turns: 11 });
  if (!plain) {
    // Face of the quay: timbers for ships to lean on, iron ladders with hoops, rings
    for (let z = -28; z <= 28; z += 4) { if (Math.abs(z - s.z) > 14 || (z / 4) % 2) { b.board('swTimber', X + 0.09, -2.4, z, 0.2, 2.25, 0.26, { bevel: 0.012 }); for (const y of [-0.45, -1.2]) b.bolt('steel', [X + 0.19, y, z], [1, 0, 0], { r: 0.028 }); } }
    for (const z of [-18, 22 + 4]) { for (const e of [-0.17, 0.17]) { b.cyl('steel', [X + 0.1, -2.8, z + e], [X + 0.1, 0.06, z + e], 0.02); b.pipe('steel', [[X + 0.1, 0.05, z + e], [X + 0.1, 0.34, z + e], [X - 0.6, 0.34, z + e], [X - 0.6, 0.02, z + e]], 0.02, { bend: 0.1 }); } for (let y = -2.7; y < 0; y += 0.28) b.cyl('steel', [X + 0.1, y, z - 0.17], [X + 0.1, y, z + 0.17], 0.013, { seg: 8 }); }
    for (const z of [-26, -14, 2, 14, 30]) { b.box('steel', X - 0.12, 0.016, z, 0.16, 0.012, 0.16, { bevel: 0.003 }); b.pipe('steel', [[X - 0.12, 0.02, z - 0.035], [X - 0.12, 0.075, z - 0.035], [X - 0.12, 0.075, z + 0.035], [X - 0.12, 0.02, z + 0.035]], 0.011, { bend: 0.02 }); b.add('steel', new THREE.TorusGeometry(0.085, 0.013, 8, 24).rotateX(Math.PI / 2 - 0.12).translate(X - 0.205, 0.048, z), o); }
    // Life ring on its board, one for each half of the quay
    for (const z of [-20.9, 9.1]) { const p = b.at(43.02, L.groundY(42.9, z), z, -Math.PI / 2); p.cyl('galvanisedOld', [0, 0, -0.03], [0, 2.15, -0.03], 0.024); p.box('swRed', 0, 1.05, 0.006, 0.86, 1.05, 0.018, { bevel: 0.004 }); for (const y of [1.2, 1.95]) p.box('galvanisedOld', 0, y, -0.03, 0.09, 0.03, 0.06, { bevel: 0.004 }); m.put('lifebuoy', m.at(0, 1.6, 0.075), { parent: p.matrix }); t.put('RETTUNGSRING', 0, 2.045, 0.0155, 0, { height: 0.052, color: 0xf0eadb, matrix: p.matrix }); }
  }
  // ---- water
  const geo = new THREE.PlaneGeometry(500, 900).rotateX(-Math.PI / 2); if (plain) geo.attributes.uv.array.forEach((v, i, a) => (a[i] = v * (i % 2 ? 60 : 34))); const sea = new THREE.Mesh(geo, water); sea.name = 'outSea'; sea.position.set(X + 250 - 0.2, k.waterY, 0); sea.receiveShadow = !plain; objects.push(sea);
  return thrift(b).done({ objects: [...objects, ...await m.objects(), t.mesh('kai')], colliders, update(dt) { time.value += dt; } });
}
