// Cover of the Salzwerk: containers, road barriers, sand bags, bricks on pallets. Built in props/, placed by layout.js. Collision keeps the outer sizes of layout.kinds.
import * as THREE from 'three';
import { twice, yard, marks } from './props/forge.js';
import * as box from './props/container.js';
import * as piece from './props/cover.js';
const NAME = 'props_cover', TURN = new THREE.Matrix4().makeRotationY(Math.PI);
// One entry per container of the layout: colour, wear 0..1, print, number, turn: door end to the other side, open: angles of the two leaves [towards +z, towards -z]
const BOXES = [
  { tint: 0x2f7470, wear: 0.45, brand: 'SALZWERK', code: ['SZW', '304 217'] }, { tint: 0xb57a30, wear: 0.6, brand: 'MARSCH', code: ['MRL', '118 046'], turn: true }, { tint: 0x7d3829, wear: 0.95, brand: 'SIEL + WATT', code: ['SWK', '220 385'], big: 0.42 }, { tint: 0x30566e, wear: 0.35, brand: 'MARSCH', code: ['MRL', '118 211'] },
  { tint: 0xb97d2e, wear: 0.5, brand: 'SALZWERK', code: ['SZW', '304 093'], turn: true, open: [4.3, 0], cargo: true }, { tint: 0x3a7671, wear: 0.75, brand: 'SALZWERK', code: ['SZW', '304 118'] }, { tint: 0x74392c, wear: 0.8, code: ['SWK', '220 164'] },
  { tint: 0xa9a79b, wear: 0.7, brand: 'SALZWERK', code: ['SZW', '304 156'], ink: 0x2d5d62 }, { tint: 0x2d6b72, wear: 0.55, brand: 'SIEL + WATT', code: ['SWK', '220 902'], big: 0.42, turn: true },
  { tint: 0x35807a, wear: 0.6, brand: 'SALZWERK', code: ['SZW', '304 220'], open: [0, 4.35], cargo: true }, { tint: 0x843f2b, wear: 0.98, code: ['MRL', '117 640'], turn: true }, { tint: 0xb06a27, wear: 0.72, brand: 'MARSCH', code: ['MRL', '118 377'] }, { tint: 0x6f3327, wear: 0.85, brand: 'SALZWERK', code: ['SZW', '303 981'] },
];
export async function build(ctx, L) {
  const kit = ctx.map, b = kit.builder(), y = yard(ctx, NAME), t = marks(ctx, NAME), rnd = kit.random(NAME), list = (kind) => L.propsOf(NAME, kind), ground = (p) => L.groundY(p.x, p.z) + (p.y ?? 0), make = (seed, f, wear) => twice(ctx, seed, f, wear);

  // ---- containers
  const shut = [], open = [], sacks = [], closed = make('container', (w) => { box.shell(w); for (const h of [1, -1]) box.leaf(w.frame(box.hang(h)), h); box.plate(w, null, box.hang(1)); }, box.wear);
  list('container').forEach((p, i) => {
    const o = BOXES[i % BOXES.length], at = kit.place(p); if (o.turn) at.multiply(TURN); const place = { matrix: at, tint: o.tint, wear: o.wear, seed: i % 9 }, angles = o.open ?? [0, 0], doors = [box.hang(1, angles[0]), box.hang(-1, angles[1])];
    if (o.open) { open.push([place, doors]); if (o.cargo) for (const z of [-0.56, 0.56]) sacks.push(at.clone().multiply(kit.pose(2.27, 0.18, z, 0, z > 0 ? Math.PI : 0))); } else shut.push(place);
    box.letter(t, at, doors, { ...o, color: o.ink ?? 0xe3dfd2, tare: `2.${200 + ((i * 37) % 90)}` }); if (!ctx.mobile) box.plateText(t, at, doors[0], o.code.join(' '));
    b.colliderBox(p.x, ground(p), p.z, 6, 2.6, 2.44, 'metal', { rotY: p.rot }); angles.forEach((a, k) => { if (a) b.collider(new THREE.BoxGeometry(0.09, 2.3, 1.13).translate(-0.02, 1.31, k ? 0.58 : -0.58), 'metal', { matrix: at.clone().multiply(doors[k]) }); });
  });
  y.put(closed, shut, { at: 15 }); if (open.length) { const inside = make('container open', (w) => box.shell(w, { open: true }), box.wear); y.put(inside, open.map(([p]) => p), { at: 15 }); [1, -1].forEach((h, k) => { const leaf = make('container leaf', (w) => { box.leaf(w, h); if (h > 0) box.plate(w, null, new THREE.Matrix4()); }, (x, yy) => box.wear(x, yy)); y.put(leaf, open.map(([p, d]) => ({ ...p, matrix: p.matrix.clone().multiply(d[k]) })), { at: 15 }); }); }

  // ---- barriers: two casts, half of them turned round, some striped, some bare
  const one = make('barrier a', piece.barrier), two = make('barrier b', piece.barrier), bars = list('barrier').map((p, i) => { const at = kit.place(p); if (i % 4 > 1) at.multiply(TURN); return at; });
  y.put(one, bars.filter((_, i) => i % 2 === 0)); y.put(two, bars.filter((_, i) => i % 2)); bars.forEach((at, i) => i % 5 !== 4 && piece.stripes(t, at, i % 3 === 2 ? 0x1c1c1b : 0x8f2a20, i % 3 === 2 ? 0xb98a2c : 0xc9c5b8));
  const jersey = new THREE.ExtrudeGeometry(new THREE.Shape([[-0.3, 0], [0.3, 0], [0.3, 0.12], [0.16, 0.39], [0.09, 0.95], [-0.09, 0.95], [-0.16, 0.39], [-0.3, 0.12]].map(([x, h]) => new THREE.Vector2(x, h))), { depth: 2.4, bevelEnabled: false }).translate(0, 0, -1.2).rotateY(Math.PI / 2); for (const at of bars) b.collider(jersey, 'concrete', { matrix: at });

  // ---- sand bags
  const walls = list('sandbags'), bags = [[], [], []], TONE = [0x978a6e, 0x85795f, 0xa39779, 0x7c7463]; for (const p of walls) { const at = kit.place(p); for (const [x, h, z, turn, tx, tz, kind] of piece.bagWall(rnd)) bags[kind].push({ matrix: at.clone().multiply(kit.pose(x, h, z, tx, turn, tz)), tint: TONE[Math.floor(rnd(0, 3.99))], seed: Math.floor(rnd(0, 8.99)), wear: rnd(0.3, 0.9) }); b.colliderBox(p.x, ground(p), p.z, 2.6, 1.02, 0.6, 'fabric', { rotY: p.rot }); }
  bags.forEach((some, k) => y.put(make(`bag ${k}`, (w) => piece.bag(w, 'cJute', 0.55, 0.165, 0.33, { nu: 12, nv: 8, lumps: 0.01 + k * 0.003 })), some, { at: 9 }));

  // ---- bricks: new ones in their bands, others already used from
  const piles = list('bricks').map((p) => { b.colliderBox(p.x, ground(p), p.z, 1.2, 1.06, 1, 'concrete', { rotY: p.rot }); return kit.place(p); }); y.put(make('bricks a', (w) => piece.bricks(w)), piles.filter((_, i) => i % 2 === 0), { at: 9 }); y.put(make('bricks b', (w) => piece.bricks(w, { broken: true })), piles.filter((_, i) => i % 2), { at: 9 });

  // ---- what is in the open containers: sacks on pallets, piled up to the door
  if (sacks.length) { const { made: skin, ...sack } = make('sack', (w) => { w.stripe = 'cBlue'; return piece.bag(w, 'cBag', ...piece.SACK, { nu: 12, nv: 10, soft: 0.42, lumps: 0.008 }); }), all = []; for (const at of sacks) for (const s of piece.sackPile(kit.pose, 7, rnd)) { if (ctx.mobile && !s.front.length) continue; const m = at.clone().multiply(s.m); all.push({ matrix: m, tint: [0xd2ccbe, 0xc6bfae, 0xdad5c8][Math.floor(rnd(0, 2.99))], wear: rnd(0.1, 0.8) }); if (!ctx.mobile) piece.print(t, skin, m, { top: false, sides: s.front }); } y.put(sack, all, { at: 9 }); y.put(make('pallet', (w) => piece.pallet(w)), sacks, { at: 9 }); }
  return { objects: [...y.objects(), t.mesh()].filter(Boolean), colliders: b.result().colliders, update: y.update };
}
