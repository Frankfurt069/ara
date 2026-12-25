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

const kontor = {
  footprint: [14, 38, -32, -14], height: 7.2, floorY: 0.02, floorMat: 'wood', upperY: 3.41,
  walls: [
    wall('plaster', 'x', -14, 14, 38, 3.4, [[24, 26.4, 0, 2.5, 'door'], ...row(15.5, 2, 4, 1.8, 1, 2.6), ...row(29, 2, 4, 1.8, 1, 2.6)]),
    wall('plaster', 'x', -32, 14, 38, 3.4, row(16, 5, 4.4, 1.8, 1, 2.6)),
    wall('plaster', 'z', 14, -32, -14, 3.4, [[-25, -22.6, 0, 2.5, 'door'], ...row(-19, 1, 4, 2, 1, 2.6)]),
    wall('plaster', 'z', 38, -32, -14, 3.4, [[-20, -17.6, 0, 2.5, 'door']]),
    wall('plasterTeal', 'x', -14, 14, 38, 3.8, row(15.5, 6, 3.7, 1.8, 0.9, 2.6), { y: 3.4, upper: true }),
    wall('plasterTeal', 'x', -32, 14, 38, 3.8, row(16, 5, 4.4, 1.8, 0.9, 2.6), { y: 3.4, upper: true }),
    wall('plasterTeal', 'z', 14, -32, -14, 3.8, [[-20, -17.8, 0, 2.4, 'door'], ...row(-29, 1, 4, 1.8, 0.9, 2.6)], { y: 3.4, upper: true }),
    wall('plasterTeal', 'z', 38, -32, -14, 3.8, row(-30, 4, 4, 1.8, 0.9, 2.6), { y: 3.4, upper: true }),
  ],
  // Inner walls belong to the Kontor part, not to the facade kit.
  partitions: [
    wall('plaster', 'z', 24, -31.8, -22, 3.25, [[-26, -24.6, 0, 2.3, 'door']], { t: 0.18, trim: 'wood' }),
    wall('plaster', 'x', -22, 14.2, 24, 3.79, [[18, 19.5, 0, 2.3, 'door']], { t: 0.18, trim: 'wood', y: 3.41 }),
  ],
  slabs: [{ x0: 14.2, x1: 31.8, z0: -31.8, z1: -14.2 }, { x0: 31.8, x1: 37.8, z0: -23.1, z1: -14.2 }],
  stairs: [{ x: 33.6, z: -30.4, dir: [0, 1], width: 1.8, height: 3.41, run: 7.3, mat: 'wood' }],
  balcony: { x0: 12.4, x1: 13.8, z0: -21, z1: -16.8, y: 3.4 },
  desks: [[18, 0.02, -28, 0], [28, 0.02, -19, 0.4], [18, 3.41, -28, 1.57], [21, 3.41, -18, 0.2], [29, 3.41, -20, 1.4]],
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

// Conveyor bridge from the salt side to the office side. Walkable half is south of beltZ.
const foerderbruecke = {
  y: 5, x0: -13, x1: 15, z: -2, width: 2.6, beltZ: -2.7, beltWidth: 1, railZ: [-3.3, -0.7], supports: [-10, 1, 12],
  stairs: [{ x: -22, z: -2, dir: [1, 0], width: 1.6, height: 5, run: 9, mat: 'steel' }, { x: 24, z: -2, dir: [-1, 0], width: 1.6, height: 5, run: 9, mat: 'steel' }],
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
  crane: { x: 41, z: -10, size: 2.2 }, barge: { x: 52, z: 8, length: 26, width: 7, rot: Math.PI / 2 },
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
  gas(-13.4, -12.4, 1.57), gas(-26, 28.8, 0), gas(15, 12.6, 0.1), drum(-41.6, 22, 1.2), drum(-6.5, 28.5, 0.4), drum(31, -10.5, 0.7),
];

// Lamp fixtures: pipes_cables draws them, lighting lights them. kind 'post' stands on the ground, the others hang at y.
const lamps = [
  ...[-20, 2, 24].map((x) => ({ kind: 'post', x, y: 6.45, z: 12.2, dir: [0, 1] })), { kind: 'post', x: 37, y: 6.45, z: 12.2, dir: [0, 1] },
  { kind: 'hall', x: -26, y: 7, z: -20, color: 0xffc890, intensity: 60 }, { kind: 'ceiling', x: 24.8, y: 2.9, z: -20, color: 0xffd9a8, intensity: 16 },
  { kind: 'ceiling', x: -32, y: 3.9, z: 23, color: 0xd8f0e4, intensity: 24 }, { kind: 'ceiling', x: 24.8, y: 6.6, z: -20, color: 0xffd9a8, intensity: 14 },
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
  yard: [[-20, 6, 14], [4, 1, -8]], street: [[-20, 1.7, 21], [30, 2, 20]], hall: [[-14, 2, -11], [-36, 3, -28]], office: [[16, 1.7, -16], [30, 1.6, -29]],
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
