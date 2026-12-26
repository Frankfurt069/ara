// SALZWERK as plain data. No three.js in here, so the checker (check-layout.mjs) can read it in node.
// Metres, Y up, +X east, +Z south. `rot` is rotation.y in radians and an item's length runs along its local x axis.
// Specialists read positions from here and never hard-code them, so visuals, collision and navigation stay in step.

const STREET_Y = -0.12;

const bounds = { x0: -44, x1: 44, z0: -34, z1: 34 };

// [name, x0, x1, z0, z1]; the first match wins, everything else is the Kristallhof.
const zones = [
  ['Siedehalle', -40, -12, -32, -8], ['Kontor', 14, 38, -32, -14], ['Pumpenhaus', -40, -24, 16, 30],
  ['Kai', 38, 45, -35, 35], ['Verladestraße', -45, 38, 11, 35],
];

// Openings: [from, to, bottom, top, kind], measured along the wall axis and up from the wall's own y.
const row = (from, count, step, width, bottom, top, kind = 'window') =>
  Array.from({ length: count }, (_, i) => [from + i * step, from + i * step + width, bottom, top, kind]);

// Walls: { mat, axis:'x'|'z', at, from, to, y, h, t, openings, trim }. `at` is the fixed coordinate of the centre line.
const wall = (mat, axis, at, from, to, h, openings = [], more = {}) =>
  ({ mat, axis, at, from, to, y: 0, h, t: 0.4, trim: 'concrete', openings: [...openings].sort((a, b) => a[0] - b[0]), ...more });

const perimeter = [
  wall('brickOld', 'x', -34, -44, 44, 6.5), wall('brick', 'x', 34, -44, 44, 5.5), wall('brickOld', 'z', -44, -34, 34, 6),
  // Short links close the dead strips behind the Siedehalle and the Kontor.
  wall('brickOld', 'z', -12, -34, -32, 5), wall('brickOld', 'z', 14, -34, -32, 5), wall('brickOld', 'z', 38, -34, -32, 5),
  wall('brickOld', 'x', -8, -44, -40, 5),
];

const siedehalle = {
  footprint: [-40, -12, -32, -8], height: 9, floorY: 0.03, floorMat: 'concreteDark',
  walls: [
    wall('brick', 'x', -8, -40, -12, 9, [[-34, -30, 0, 3.6, 'gate'], [-20, -16, 0, 3.6, 'gate'], ...row(-28, 2, 3.5, 2.4, 4.6, 7.6)]),
    wall('brick', 'x', -32, -40, -12, 9, row(-38, 6, 4.4, 2.6, 4.8, 7.8)),
    wall('brick', 'z', -40, -32, -8, 9, row(-30, 5, 4.4, 2.6, 4.8, 7.8)),
    wall('brick', 'z', -12, -32, -8, 9, [[-24, -19, 0, 3.6, 'gate'], ...row(-16, 1, 4, 3, 1.1, 3.4)]),
  ],
  // Truss frames stand at every x, columns at every z.
  frames: { xs: [-37, -31, -25, -19, -13], columnZ: [-26.5, -13.5], trussY: [8.9, 10.4], z0: -32, z1: -8 },
  // Roof strips run along x; `open` ones are broken skylights that let the sun in.
  roof: { y: 10.65, x0: -40.2, x1: -11.8, z0: -31.9, strip: 2.65, count: 9, open: [2, 5] },
  pans: [{ x: -32, z: -20, w: 8, d: 5, y: 0.35, rim: 0.8 }, { x: -20, z: -20, w: 8, d: 5, y: 0.35, rim: 0.8 }],
  catwalks: [{ x0: -39.5, x1: -12.5, z0: -31.5, z1: -28.9, y: 3.4, rails: [['x', -28.95, -39.5, -15.4]] }],
  stairs: [{ x: -14.5, z: -24, dir: [0, -1], width: 1.4, height: 3.4, run: 4.95, mat: 'steel' }],
};

// Office of the works. Ground floor: wage hall (a) with pay counter, wages office (b), archive (c), laboratory (d), room for the samples (e), corridor (f), tea kitchen (g), washroom (h), stair hall (i).
// Upstairs: works office (k), drawing office (l), manager with the balcony (m), his secretary (n), landing (o), meeting room (p). Every room has two ways in, except the washroom.
// A door is an opening with a leaf: { hinge: 'a' (from) | 'b' (to), side: 1 | -1 across the wall it swings to, open: degrees, look: 'wood' | 'half' (glass above) | 'steel' }.
const door = (mid, leaf = {}, width = 1.2, top = 2.12) => [mid - width / 2, mid + width / 2, 0, top, 'door', { hinge: 'a', side: 1, open: 95, look: 'wood', ...leaf }];
const pair = (side, a, b) => [{ hinge: 'a', side, open: a, look: 'outer' }, { hinge: 'b', side, open: b, look: 'outer' }];
const inner = (axis, at, from, to, y, openings = []) => wall('plaster', axis, at, from, to, y ? 3.79 : 3.25, openings, { t: 0.16, trim: 'wood', y });
// Furniture that stops bodies and bullets: [kind, floor 0 | 1, x, z, turn, width, height, depth], front to +z before turning. base/kontor.js makes the collision, parts/kontor the picture.
const E = Math.PI / 2, N = Math.PI, W = -Math.PI / 2;
const kontorFurniture = [
  // a: benches of the wage hall, model of the works, cartons waiting for the van
  ['bench', 0, 16.6, -25.27, 0, 1.6, 0.46, 0.42], ['bench', 0, 18.4, -25.27, 0, 1.6, 0.46, 0.42], ['showcase', 0, 21.9, -23.1, E, 1.5, 1.2, 0.85], ['cartons', 0, 27.35, -14.7, 0, 1, 1.35, 0.7], ['cartons', 0, 22.1, -14.75, 0, 1.1, 0.7, 0.55], ['cartons', 0, 24.75, -20.1, 0, 1.2, 0.75, 0.56], ['clothes', 0, 14.72, -20.8, E, 1.5, 0.76, 0.75],
  // b
  ['counter', 0, 18.4, -17.8, N, 3.8, 1.05, 0.64], ['desk', 0, 17.3, -15.45, 0.06, 1.56, 0.76, 0.78], ['safe', 0, 20.5, -14.72, W, 0.72, 1.25, 0.66], ['files', 0, 14.64, -14.82, E, 0.92, 1.32, 0.62],
  // c
  ['rack', 0, 14.5, -28.7, E, 5, 2.2, 0.4], ['rack', 0, 17.5, -25.9, N, 5, 2.2, 0.4], ['rack2', 0, 16.3, -28.7, E, 3, 2.2, 0.64], ['rack2', 0, 18.5, -28, E, 2, 2.2, 0.64], ['rack', 0, 23.7, -26.9, W, 2, 2.2, 0.4], ['rack', 0, 23.7, -30.6, W, 2, 2.2, 0.4], ['table', 0, 21.4, -31.25, 0, 1.4, 0.76, 0.7],
  // d
  ['labwall', 0, 27.7, -31.35, 0, 6.4, 0.9, 0.7], ['labisland', 0, 28, -27.9, 0, 3.4, 0.9, 1.4], ['hood', 0, 25.05, -24.8, N, 1.6, 2.4, 0.82], ['labdry', 0, 27.8, -24.7, N, 3.2, 0.9, 0.64], ['scales', 0, 32.15, -26.9, W, 1.4, 0.8, 0.7],
  // e
  ['samples', 0, 26.9, -24.04, 0, 5.2, 2.1, 0.34], ['samples', 0, 32.34, -22.4, W, 2.8, 2.1, 0.34], ['hatchtable', 0, 24.45, -22.6, E, 1.8, 0.98, 0.7], ['table', 0, 29.4, -22.2, 0.05, 1.4, 0.86, 0.8],
  // f, i
  ['files', 0, 32.6, -17.5, N, 1.38, 1.32, 0.62], ['cartons', 0, 31.2, -20.12, 0, 1.2, 1.1, 0.58], ['locker', 0, 37.44, -23.6, W, 1.2, 1.8, 0.5], ['bench', 0, 37.46, -27.4, W, 1.6, 0.46, 0.42],
  // g, h
  ['kitchen', 0, 32.6, -15.66, W, 2.6, 0.9, 0.62], ['fridge', 0, 28.44, -14.66, 0, 0.6, 1.36, 0.62], ['table', 0, 30.4, -14.98, 0, 1.2, 0.76, 0.7], ['basins', 0, 33.3, -15.75, E, 1.7, 0.85, 0.44], ['locker', 0, 37.44, -15.66, W, 2.4, 1.8, 0.5],
  // k
  ['desk', 1, 16.2, -29.4, N, 1.56, 0.76, 0.78], ['desk', 1, 16.2, -28.6, 0, 1.56, 0.76, 0.78], ['desk', 1, 20.8, -29.4, N, 1.56, 0.76, 0.78], ['desk', 1, 20.8, -28.6, 0, 1.56, 0.76, 0.78], ['desk', 1, 21.2, -25.4, E, 1.56, 0.76, 0.78], ['files', 1, 15.5, -22.41, N, 2.3, 1.32, 0.62], ['rack', 1, 21, -22.3, N, 3, 2.2, 0.4], ['cartons', 1, 14.8, -24.7, E, 1.1, 0.7, 0.6], ['wardrobe', 1, 19.1, -31.42, 0, 1.2, 2, 0.55], ['rack', 1, 23.7, -30.2, W, 2, 2.2, 0.4],
  // l
  ['board', 1, 26, -29.7, 0.12, 1.6, 1.15, 0.8], ['board', 1, 29.6, -29.7, -0.08, 1.6, 1.15, 0.8], ['plans', 1, 32.05, -23.4, W, 1.3, 0.95, 0.9], ['plans', 1, 24.6, -28.6, E, 1.3, 0.95, 0.9], ['bigtable', 1, 28.1, -26.1, 0, 2.6, 0.9, 1.2], ['wardrobe', 1, 32.22, -30.7, W, 1.2, 2, 0.55], ['files', 1, 26.4, -22.41, N, 1.38, 1.32, 0.62],
  // m
  ['bossdesk', 1, 17.7, -16, N, 2, 0.78, 0.95], ['bookcase', 1, 15.85, -21.688, 0, 2.8, 2.1, 0.42], ['sideboard', 1, 20.66, -19.9, W, 2.4, 0.82, 0.46], ['armchair', 1, 15, -15.1, 0.9, 0.82, 0.8, 0.8], ['armchair', 1, 15, -16.8, 1.5, 0.82, 0.8, 0.8],
  // n, o
  ['desk', 1, 23.4, -18.2, N, 1.56, 0.76, 0.78], ['files', 1, 22.4, -21.59, 0, 1.84, 1.32, 0.62], ['telex', 1, 25.2, -14.95, N, 1.1, 0.74, 0.6], ['showcase', 1, 31.2, -21.6, 0, 1.5, 1.2, 0.5], ['bench', 1, 37.46, -20.8, W, 1.6, 0.46, 0.42], ['cartons', 1, 28.1, -21.6, 0, 1.1, 1.05, 0.56],
  // p
  ['meeting', 1, 32.4, -16.35, 0, 5.2, 0.76, 1.2], ['sideboard', 1, 27.54, -16.2, E, 2, 0.82, 0.46],
];

const kontor = {
  footprint: [14, 38, -32, -14], height: 7.2, floorY: 0.02, floorMat: 'wood', upperY: 3.41,
  walls: [
    wall('plaster', 'x', -14, 14, 38, 3.4, [[24, 26.4, 0, 2.5, 'door', pair(-1, 97, 102)], ...[15.5, 18.7, 21.6, 29.4, 34.4].map((x) => [x, x + 1.8, 1, 2.6, 'window'])]),
    wall('plaster', 'x', -32, 14, 38, 3.4, row(16, 5, 4.4, 1.8, 1, 2.6)),
    wall('plaster', 'z', 14, -32, -14, 3.4, [[-25, -22.6, 0, 2.5, 'door', pair(1, 92, 100)], [-21.7, -19.9, 1, 2.6, 'window'], [-17.2, -15.4, 1, 2.6, 'window']]),
    wall('plaster', 'z', 38, -32, -14, 3.4, [[-20, -17.6, 0, 2.5, 'door', pair(-1, 0, 94).slice(1)]]),
    wall('plasterTeal', 'x', -14, 14, 38, 3.8, [15.5, 18.7, 21.6, 24.3, 29.4, 34.4].map((x) => [x, x + 1.8, 0.9, 2.6, 'window']), { y: 3.4, upper: true }),
    wall('plasterTeal', 'x', -32, 14, 38, 3.8, row(16, 5, 4.4, 1.8, 0.9, 2.6), { y: 3.4, upper: true }),
    wall('plasterTeal', 'z', 14, -32, -14, 3.8, [[-20, -17.8, 0, 2.4, 'door', pair(1, 96, 108)], [-29, -27.2, 0.9, 2.6, 'window'], [-25.6, -23.8, 0.9, 2.6, 'window']], { y: 3.4, upper: true }),
    wall('plasterTeal', 'z', 38, -32, -14, 3.8, row(-30, 4, 4, 1.8, 0.9, 2.6), { y: 3.4, upper: true }),
  ],
  // Lining of the outer walls on the inside: plaster on laths, so deep that the frames of the facade end in it.
  lining: 0.09,
  // Inner walls belong to the Kontor part, not to the facade kit.
  partitions: [
    inner('x', -25.6, 14.2, 24, 0, [door(21.25, { hinge: 'b', side: -1, open: 104 })]), inner('z', 24, -31.8, -20.42, 0, [door(-28.75, { hinge: 'a', side: 1, open: 168, look: 'half' }), [-23.3, -21.9, 1, 1.95, 'hatch']]),
    inner('x', -24.3, 24, 32.6, 0, [door(30.75, { hinge: 'b', side: -1, open: 98 })]), inner('x', -20.5, 23.92, 37.8, 0, [door(26.75, { hinge: 'b', side: -1, open: 96, look: 'half' }), [34.7, 37.3, 0, 2.5, 'portal']]),
    inner('z', 32.6, -31.8, -20.5, 0, [door(-30.85, { hinge: 'b', side: -1, open: 172 })]), inner('x', -17.1, 27.92, 37.8, 0, [door(30.25, { hinge: 'a', side: 1, open: 92 }), door(34.75, { hinge: 'a', side: 1, open: 100 })]),
    inner('z', 28, -17.18, -14.2, 0, [door(-15.75, { hinge: 'a', side: -1, open: 160, look: 'half' })]), inner('z', 33, -17.1, -14.2, 0),
    inner('x', -18.2, 14.2, 21.08, 0, [[14.6, 15.9, 0, 2.12, 'flap'], [16.5, 20.3, 1.05, 2.15, 'counter']]), inner('z', 21, -18.28, -14.2, 0, [door(-16.75, { hinge: 'a', side: 1, open: 150 })]),
    inner('x', -22, 14.2, 32.68, 3.41, [door(18.25, { hinge: 'b', side: -1, open: 96 }), door(29.25, { hinge: 'a', side: -1, open: 170, look: 'half' })]), inner('z', 24, -31.8, -22, 3.41, [door(-24.25, { hinge: 'b', side: 1, open: 94, look: 'half' })]),
    inner('z', 21, -22, -14.2, 3.41, [door(-16.25, { hinge: 'b', side: 1, open: 97 })]), inner('z', 27.2, -22, -14.2, 3.41, [door(-20.25, { hinge: 'b', side: -1, open: 165, look: 'half' })]),
    inner('x', -18.6, 27.2, 37.8, 3.41, [door(28.75, { hinge: 'b', side: 1, open: 170 }), door(36.25, { hinge: 'a', side: 1, open: 112 })]), inner('z', 32.6, -31.8, -21.92, 3.41, [[-28.6, -25.6, 1, 2.3, 'glazed']]),
  ],
  slabs: [{ x0: 14.2, x1: 32.66, z0: -31.8, z1: -14.2 }, { x0: 32.66, x1: 37.8, z0: -22.6, z1: -14.2 }],
  stairs: [{ x: 33.6, z: -29.9, dir: [0, 1], width: 1.8, height: 3.41, run: 7.3, mat: 'wood' }],
  balcony: { x0: 12.4, x1: 13.8, z0: -21, z1: -16.8, y: 3.4 },
  furniture: kontorFurniture,
};

const pumpenhaus = {
  footprint: [-40, -24, 16, 30], height: 4.4, floorY: 0, floorMat: 'concrete',
  walls: [
    wall('brickOld', 'x', 16, -40, -24, 4.4, [[-34, -31.6, 0, 2.5, 'door'], [-29, -26.5, 1.1, 2.7, 'window']]),
    wall('brickOld', 'x', 30, -40, -24, 4.4, row(-38, 3, 4.5, 2, 1.4, 2.8)),
    wall('brickOld', 'z', -40, 16, 30, 4.4), wall('brickOld', 'z', -24, 16, 30, 4.4, [[22, 24.6, 0, 2.5, 'door']]),
  ],
  pumps: [{ x: -35.4, z: 20, rot: 0 }, { x: -35.4, z: 26, rot: 0 }],
};

// Conveyor bridge from the salt side to the office side. Walkable half is south of beltZ. The belt stands beltTop above the deck and is as solid as a low wall.
const foerderbruecke = {
  y: 5, x0: -13, x1: 15, z: -2, width: 2.6, beltZ: -2.7, beltWidth: 1, beltTop: 0.62, railZ: [-3.3, -0.7], supports: [-10, 1, 12],
  stairs: [{ x: -22, z: -1.5, dir: [1, 0], width: 1.4, height: 5, run: 9, mat: 'steel' }, { x: 24, z: -1.5, dir: [-1, 0], width: 1.4, height: 5, run: 9, mat: 'steel' }],
};

const ground = {
  yard: { x0: -45, x1: 45, z0: -35, z1: 11, y: 0, mat: 'yard' }, street: { x0: -45, x1: 45, z0: 11, z1: 35, y: STREET_Y, mat: 'asphalt' },
  kerb: { z: 11, width: 0.35, y: 0.02 }, rails: { x: 40, gauge: 1.435, z0: -33.8, z1: 33.8 },
  // [x, z, length, rot]: channel drains, kept in step by ground and the zone teams.
  drains: [[-2, 3, 14, 0], [-10, -20, 10, Math.PI / 2], [0, 22, 60, 0]],
  puddles: [[-5, 1, 2.6], [12, -3, 2.1], [-20, 0, 1.8], [2, -19, 1.7], [22, 11.8, 2.4], [-2, 20, 3.2], [16, 24, 2.6], [32, 28, 2.2], [36, -4, 1.6], [-18, 24, 2]],
};

const kai = {
  edgeX: 43.7, waterY: -1.6, bollards: Array.from({ length: 10 }, (_, i) => [42.9, -31 + i * 7]), parapets: Array.from({ length: 17 }, (_, i) => [43.4, -32 + i * 4]),
  crane: { x: 41, z: -10, size: 2.2 }, barge: { x: 47.7, z: 8, length: 26, width: 7, rot: Math.PI / 2 },
};

// Salt heaps: radius and height.
const heaps = [{ x: -3, z: -13, r: 5.2, h: 3.1 }, { x: 6, z: 5, r: 4, h: 2.3 }, { x: -15, z: 4, r: 3, h: 1.6 }, { x: 4, z: -25, r: 5, h: 2.8 }];

// Bounding size [length, height, depth] of one item. A replacement model keeps to it so lanes and cover stay fair.
const kinds = {
  container: [6, 2.6, 2.44], barrier: [2.4, 0.95, 0.6], sandbags: [2.6, 1.05, 0.7], bricks: [1.2, 1.1, 1],
  truck: [8.2, 3, 2.5], forklift: [3, 2.2, 1.3], wagon: [9, 3.4, 2.8],
  barrels: [1.3, 0.9, 1.3], pallets: [1.2, 0.14, 1.15], sacks: [1.2, 0.75, 1.15], crate: [1.2, 1.2, 1.2], gas: [1.2, 1.65, 0.7], drum: [1.6, 1.6, 0.9],
};
const item = (part, kind) => (x, z, rot = 0, more = {}) => ({ part, kind, x, z, rot, y: 0, ...more });
const [container, barrier, sandbags, bricks] = ['container', 'barrier', 'sandbags', 'bricks'].map((k) => item('props_cover', k));
const [truck, forklift, wagon] = ['truck', 'forklift', 'wagon'].map((k) => item('props_vehicles', k));
const [barrels, pallets, sacks, crate, gas, drum] = ['barrels', 'pallets', 'sacks', 'crate', 'gas', 'drum'].map((k) => item('props_industrial', k));

// Every movable-looking object of the level. y is measured from the ground below.
const props = [
  container(-12, 19, 0.06, { mat: 'paintTeal' }), container(-11.4, 24, 1.5, { mat: 'paintOchre' }), container(12, 27, 0.02, { mat: 'rust' }), container(12.2, 27, 0.05, { mat: 'paintTeal', y: 2.6 }),
  container(27, 15.6, 1.62, { mat: 'paintOchre' }), container(-34, 1, 1.5, { mat: 'paintTeal' }), container(32, 2, 0.1, { mat: 'rust' }),
  container(1, 14.6, 1.38, { mat: 'paintOchre' }), container(36.6, 23.4, 0.12, { mat: 'paintTeal' }),
  container(-4.6, 2.2, 0.5, { mat: 'paintTeal' }), container(-25, -2.6, 1.45, { mat: 'rust' }), container(18, -8.4, 1.36, { mat: 'paintOchre' }), container(5.5, -13, 0.2, { mat: 'rust' }),
  barrier(-4, 21, 1.67), barrier(-4.1, 24.2, 1.51), barrier(7.5, 18.5, 1.2), barrier(20.5, 18.6, 1.77), barrier(20.4, 30, 2.87), barrier(-18, 29, 1.87), barrier(35, 9.5, 0.02), barrier(17, 8, 2.77), barrier(-8, 9, 0.12), barrier(29, 22.5, 1.5),
  sandbags(-30, 2.5, 0.2), sandbags(22.5, -9, 0.1), sandbags(10.5, -10.5, 1.5), sandbags(36, -10.5, 1.57), sandbags(-20.5, 21, 1.4),
  bricks(10, -18, 0.2), bricks(-8.5, -27, 0.1), bricks(24, 4.5, 1.4), bricks(0, 9.6, 0), bricks(37, 27.5, 0.3), bricks(-42, 10, 0.2),
  truck(1.5, 30.6, 0.03), forklift(-23, 9.4, 0.5), wagon(40, 7, Math.PI / 2),
  barrels(-10, -10), barrels(22, 8.5), barrels(-28, 8), barrels(30, 28), barrels(-21, 32), barrels(-37, -11), barrels(41, -26), barrels(9, -6),
  sacks(-6, -5, 0.2, { n: 1 }), pallets(13, -12, -0.2, { n: 3 }), sacks(-23.5, -10.6, 0.3, { n: 2 }), sacks(9, 12.6, -0.1, { n: 2 }), pallets(-15, 31.5, 0.2, { n: 4 }), sacks(23, 25.5, 0.35, { n: 1 }), pallets(-38, 10, -0.3, { n: 3 }),
  crate(-30, -11.5, 0.2), crate(-17, 14, 0.5), crate(-17.1, 14, 0.1, { y: 1.2, size: 0.8 }), crate(10, -8.4, 0.3), crate(29, 8, 0.1), crate(30.5, 8.3, 0.6), crate(33, 18.6, 0.2), crate(6, 23.4, 0.8), crate(-28, 24, 0.3), crate(20, -29, 0.2, { size: 0.9 }),
  gas(-13.4, -12.4, 1.57), gas(-26, 28.8, 0), gas(15, 12.6, 0.1), drum(-41.6, 22, 1.2), drum(-9.6, 32.9, 0.4), drum(31, -10.5, 0.7),
];

// Lamp fixtures: pipes_cables draws them, lighting lights them. kind 'post' stands on the ground, the others hang at y.
const lamps = [
  ...[-20, 2, 24].map((x) => ({ kind: 'post', x, y: 6.45, z: 12.2, dir: [0, 1] })), { kind: 'post', x: 37, y: 6.45, z: 12.2, dir: [0, 1] },
  { kind: 'hall', x: -26, y: 7, z: -20, color: 0xffc890, intensity: 60, range: 26 }, { kind: 'ceiling', x: 25.2, y: 2.9, z: -18.6, color: 0xffd9a8, intensity: 13 },
  { kind: 'ceiling', x: -32, y: 3.9, z: 23, color: 0xd8f0e4, intensity: 20 }, { kind: 'ceiling', x: 24.8, y: 6.6, z: -20, color: 0xffd9a8, intensity: 10 },
  // Left burning when the works were given up: archive, laboratory, works office, drawing office, meeting room.
  { kind: 'ceiling', x: 19.3, y: 2.9, z: -28.6, color: 0xffcf96, intensity: 9 }, { kind: 'ceiling', x: 28.3, y: 2.9, z: -28, color: 0xe2f0ea, intensity: 11 },
  { kind: 'ceiling', x: 18.7, y: 6.2, z: -27.2, color: 0xffd9a8, intensity: 9 }, { kind: 'ceiling', x: 28.1, y: 6.2, z: -26.4, color: 0xffd9a8, intensity: 9 }, { kind: 'ceiling', x: 32.5, y: 6.2, z: -16.5, color: 0xffcf96, intensity: 9 },
];

// Outside the walls, never reachable. The apron is the land the skyline stands on.
const outside = {
  apron: { x0: -420, x1: 43.6, z0: -420, z1: 420, y: -0.35 }, chimney: { x: -30, z: -44, h: 31 },
  blocks: [
    { x: -62, z: -20, w: 24, h: 15, d: 30, mat: 'brickOld' }, { x: -60, z: 22, w: 20, h: 11, d: 28, mat: 'concrete' }, { x: -10, z: -52, w: 40, h: 13, d: 18, mat: 'brick' },
    { x: 30, z: -56, w: 34, h: 18, d: 20, mat: 'concrete' }, { x: -14, z: 52, w: 50, h: 12, d: 20, mat: 'brickOld' }, { x: 30, z: 54, w: 30, h: 16, d: 22, mat: 'concrete' },
  ],
};

// Invisible walls against the player only: [x, y, z, w, h, d] from the base centre.
const clips = [[44.3, 0, 0, 0.6, 14, 70], [0, 6, -34.4, 90, 8, 0.6], [0, 5, 34.4, 90, 9, 0.6], [-44.4, 5.5, 0, 0.6, 8, 70]];

// Main routes west to east as waypoints. Nothing may block them.
const lanes = {
  nord: [[-29, -9.5], [-19.75, -14.75], [-15.75, -16.75], [-12.75, -19.75], [-1.25, -19.25], [12.75, -23.25], [17.25, -23.25], [22.25, -18.25], [39.75, -18.75]],
  mitte: [[-40, 4], [-35.5, -3], [-26.25, -6.75], [-17.75, -5.4], [-4.25, -6.75], [8.75, -4.25], [12.25, -5.6], [18.25, -4.25], [38.25, -4.25]],
  sued: [[-42, 13], [-33.75, 14.75], [-32.5, 17.25], [-24.75, 22.75], [-16.75, 27.25], [-9.25, 28.25], [-3.25, 26.25], [2.25, 20.25], [11.75, 20.75], [24.25, 20.75], [28.25, 24.75], [34.75, 25.75], [42.25, 26.25]],
};

// yaw 0 looks north (-z), positive yaw turns left.
const spawns = {
  player: [[-6, 31.6, 0], [36, 30.5, 0.6], [-30, 11, -1], [26, 1, 1.4]],
  enemy: [[-36, -28], [-15, -12], [18, -30], [36, -16], [40, -30], [42, 27], [-42, 14], [-28, 27], [4, -31], [-42, -4], [16, 32], [-41, 32]],
};

// Fixed cameras for comparisons and draw-call counts: name: [position, target].
const views = {
  yard: [[-20, 6, 14], [4, 1, -8]], street: [[-20, 1.7, 21], [30, 2, 20]], hall: [[-14, 2, -11], [-36, 3, -28]], office: [[14.9, 1.65, -23.8], [22, 1.5, -20]],
  bridge: [[-12, 6.6, -1.4], [20, 5, -2.2]], quay: [[41.6, 1.7, 30], [40.6, 1.2, -10]], pumps: [[-25, 1.7, 17], [-38, 1.2, 27]], over: [[0, 60, 50], [0, 0, 0]],
};

const inside = ([x0, x1, z0, z1], x, z) => x > x0 && x < x1 && z > z0 && z < z1;

export const layout = {
  name: 'SALZWERK', seed: 7, bounds, zones, perimeter, buildings: { siedehalle, kontor, pumpenhaus }, foerderbruecke, ground, kai, heaps,
  kinds, props, lamps, outside, clips, lanes, spawns, views,
  // Height of the bare ground, floors of buildings included. Heaps, props and upper floors are not part of it.
  groundY(x, z) {
    for (const b of Object.values(this.buildings)) if (inside(b.footprint, x, z)) return b.floorY;
    return z > ground.street.z0 ? STREET_Y : 0;
  },
  zoneAt: (x, z) => zones.find(([, x0, x1, z0, z1]) => x > x0 && x < x1 && z > z0 && z < z1)?.[0] ?? 'Kristallhof',
  propsOf(part, kind) { return props.filter((p) => p.part === part && (!kind || p.kind === kind)); },
};
