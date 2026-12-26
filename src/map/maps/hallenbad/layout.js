// HALLENBAD as plain data: a closed-down indoor pool. Why it is built this way: rooms.js. What stands in it: furniture.js.
// Three lanes side by side: changing rooms and showers (north, gallery on top), hall with the empty basin (middle), plant corridor (south).
// The entrance (west) and the supervisor (east) join all three. The hall is nearly mirrored, so both ends are equally good.
import { makeLayout, wall, row, door } from '../shared/data.js';
import { kinds, props, GALLERY } from './furniture.js';
import { rooms, fixtures, leaks, pipes } from './rooms.js';

const bounds = { x0: -18.5, x1: 18.5, z0: -12.5, z1: 12.5 };
const TOP = 8, TOWER = 6.6, LOW = 3.6;                       // undersides of the roofs: hall, stair towers, annexes
const EX = 13, NZ = -8, SZ = 8;                              // walls of the hall
const BX = 8.35, BZ = 4, SHALLOW = -1.05, DEEP = -1.8;       // basin, 16.7 x 8 m, floor falls evenly to the east
const FRAME = 4.2;                                           // from one concrete frame to the next, windows between them
const basinY = (x) => SHALLOW + (DEEP - SHALLOW) * (x + BX) / (2 * BX);
const zones = [
  ['Galerie', -18, 18, -12, NZ + 0.2, 2.6], ['Umkleiden', -18, 18, -12, NZ], ['Technikgang', -18, 18, SZ, 12], ['Kassenhalle', -18, -EX, NZ, SZ],
  ['Duschen', EX, 16.1, NZ, 0.4], ['Aufsicht', EX, 18, NZ, SZ], ['Becken', -BX, BX, -BZ, BZ, -9, -0.35],
];
const thin = { t: 0.12 }, inner = { t: 0.3 }, upper = (y, more) => ({ y, upper: true, ...more });
/** n windows between the frames, half on each side of the middle */
const high = (n, bottom, top, width = 3.2) => row(-(n - 1) / 2 * FRAME - width / 2, n, FRAME, width, bottom, top);

const halle = {
  // No floorY: the areas of the ground, basin included, are the floor.
  footprint: [-18, 18, -12, 12], height: TOP, floorMat: 'tileWhite', upperY: GALLERY,
  walls: [
    // North: strip windows for the changing rooms, large ones behind the seats of the gallery, towers lower than the hall.
    wall('concrete', 'x', -12, -18, 18, GALLERY, high(8, 2.35, 2.95, 2.6)), wall('concrete', 'x', -12, -EX, EX, TOP - GALLERY, high(6, 1.7, 3.9), upper(GALLERY)),
    ...[[-18, -EX], [EX, 18]].map(([a, b]) => wall('concrete', 'x', -12, a, b, TOWER - GALLERY, [], upper(GALLERY))),
    wall('concrete', 'x', 12, -18, 18, LOW, high(8, 2.35, 2.95, 2)),
    ...[-18, 18].flatMap((x) => [wall('concrete', 'z', x, -12, 12, LOW), wall('concrete', 'z', x, -12, -0.7, TOWER - LOW, [[-9.8, -7.4, 0.5, 2.3, 'window'], [-5.6, -3.2, 0.5, 2.3, 'window']], upper(LOW))]),
    // South faces of the two stair towers, above the flat roofs
    ...[[-18, -EX], [EX, 18]].map(([a, b]) => wall('concrete', 'x', -0.7, a, b, TOWER - LOW, [[a + 1.1, b - 1.1, 0.7, 2.4, 'window']], upper(LOW, { t: 0.3 }))),
  ],
  partitions: [
    // Hall to changing rooms, hall to plant corridor. Above the south annex the big windows that let the sun in.
    wall('tileWhite', 'x', NZ, -18, 18, 3.1, [door(-15.3, 1.6), door(-6.4, 1.6), door(4.8, 1.6), door(13.7, 1.6)], inner),
    wall('tileWhite', 'x', SZ, -18, 18, LOW, [door(-16, 1.6), door(-7.4, 1.6), door(5.8, 1.6), door(15.9, 1.6)], inner), wall('plaster', 'x', SZ, -EX, EX, TOP - LOW, high(6, 0.65, 3.8), upper(LOW, inner)),
    // Ends of the hall: two doors west, a door, a window and a door east, none opposite another. Daylight from above the annexes.
    wall('tileWhite', 'z', -EX, -7.85, 7.85, 3.4, [door(-6.8, 2, 2.5), door(3.6, 2.2, 2.5)], inner), wall('tileWhite', 'z', EX, -7.85, 7.85, 3.4, [door(-4, 2.2, 2.5), [0.9, 3.1, 1, 2.4, 'window'], door(5.7, 1.8, 2.5)], inner),
    ...[-EX, EX].map((x) => wall('plaster', 'z', x, -7.85, 7.85, TOP - 3.4, [[3.1, 6.9, 1, 3.6, 'window']], upper(3.4, inner))),
    // Gallery: a fire door at each end, away from the railing, so nobody shoots along all of it or from the stairs into the hall.
    ...[-EX, EX].map((x) => wall('plaster', 'z', x, -11.8, -7.85, TOP - GALLERY, [[-11.5, -9.8, 0, 2.5, 'door']], upper(GALLERY, inner))),
    // Changing rooms: fire walls, the way swings from side to side.
    wall('tileWhite', 'z', -9.6, -11.8, -8.15, 3.1, [door(-9.75, 1.4)], { t: 0.15 }), wall('tileWhite', 'z', 0, -11.8, -8.15, 3.1, [door(-11.6, 1.4)], { t: 0.15 }), wall('tileWhite', 'z', 9.6, -11.8, -8.15, 3.1, [door(-9.75, 1.4)], { t: 0.15 }),
    // Showers: three stalls, the closed escape stairs behind them, a door to the supervisor.
    ...[-6.4, -5, -3.6].map((z) => wall('tileTeal', 'x', z, 14.9, 16.04, 2, [], thin)), wall('tileTeal', 'z', 16.1, -7.85, 0.4, TOWER, [], thin), wall('tileTeal', 'x', 0.4, EX + 0.15, 16.16, 3.4, [door(14.4, 1.5)], { t: 0.15 }), wall('plaster', 'x', -7.9, EX + 0.15, 16.1, TOWER - GALLERY, [], upper(GALLERY, thin)), wall('plaster', 'x', -7.92, -16.25, -EX - 0.15, 1.05, [], upper(GALLERY, thin)),
    // Screens beside the doors of the changing rooms, so that nobody looks in from the deck.
    ...[-4.4, 4.4].map((x) => wall('tileTeal', 'z', x, -7.85, -6.1, 2.1, [], { t: 0.14 })),
    // The same beside the doors of the plant corridor; pole, ring and stretcher hang on them.
    ...[-5.35, 5.35].map((x) => wall('tileTeal', 'z', x, 6.1, 7.85, 2.1, [], { t: 0.14 })),
    // Entrance: cupboard for the cleaners under the stairs.
    wall('plaster', 'z', -16.25, -7.85, -5.1, 1.9, [], thin), wall('plaster', 'x', -5.1, -17.8, -16.2, 1.9, [], thin),
    // Plant: store and workshop, filters and pumps, heat and chlorine.
    wall('concreteDark', 'z', -9.2, 8.15, 11.8, LOW, [door(10.2, 1.4)], { t: 0.2 }), wall('concreteDark', 'z', 9.2, 8.15, 11.8, LOW, [door(8.4, 1.4)], { t: 0.2 }),
  ],
  slabs: [
    { x0: -17.8, x1: 17.8, z0: -11.8, z1: -7.85, mat: 'concrete' },
    // Two rows of seat steps on each side of the booth. High enough to be cover, too high to walk up.
    ...[-1, 1].flatMap((s) => [[-10.9, -10, 0.5], [-11.8, -10.9, 1]].map(([z0, z1, t]) => ({ x0: s < 0 ? -10.8 : 2.8, x1: s < 0 ? -2.8 : 10.8, z0, z1, y: GALLERY + t, t, mat: 'concrete' }))),
    // Ceiling of the showers
    { x0: EX + 0.15, x1: 16.04, z0: -7.85, z1: 0.4, y: 3, t: 0.2, mat: 'tileWhite' },
  ],
  stairs: [
    ...[-17, 17].map((x) => ({ x, z: -1.1, dir: [0, -1], width: 1.4, height: GALLERY, run: 6.75, mat: 'concrete' })),
    // Basin: broad steps in the shallow end; a timber ramp for barrows and a steel stair of the builders in the deep corners.
    { x: -6.2, z: 0, dir: [-1, 0], width: 7.96, run: BX - 6.2, y: basinY(-6.2), height: -basinY(-6.2), mat: 'tileWhite', kind: 'steps' },
    { x: 4.15, z: -3.25, dir: [1, 0], width: 1.4, run: BX - 4.15, y: basinY(4.15), height: -basinY(4.15), mat: 'wood', kind: 'ramp' },
    { x: 4.15, z: 3.25, dir: [1, 0], width: 1.4, run: BX - 4.15, y: basinY(4.15), height: -basinY(4.15), mat: 'steel', kind: 'scaffoldStairs' },
  ],
  rails: [['x', -7.9, -12.85, 12.85, GALLERY]],
  roofs: [
    { x0: -13.2, x1: 13.2, z0: -12.3, z1: 8.3, y: TOP, mat: 'concreteDark' }, ...[-1, 1].map((s) => ({ x0: s < 0 ? -18.3 : 13.2, x1: s < 0 ? -13.2 : 18.3, z0: -12.3, z1: -0.55, y: TOWER, mat: 'concreteDark' })),
    ...[-1, 1].map((s) => ({ x0: s < 0 ? -18.3 : 12.85, x1: s < 0 ? -12.85 : 18.3, z0: -0.85, z1: 12.3, y: LOW, mat: 'concreteDark' })), { x0: -12.85, x1: 12.85, z0: 7.86, z1: 12.3, y: LOW, mat: 'concreteDark' },
  ],
  // Reinforced frames that carry the roof of the hall: posts in both long walls and a beam. Half sunk, they stop nobody.
  frames: [-2, -1, 0, 1, 2].map((i) => ({ x: i * FRAME, z0: -11.8, z1: SZ - 0.15, y: TOP, width: 0.4, depth: 0.8, post: 0.35 })),
};

export const layout = makeLayout({
  id: 'hallenbad', name: 'HALLENBAD', zone: 'Schwimmhalle', bounds, zones, buildings: { halle }, kinds, props, bottom: DEEP, safe: [-15.5, 1, 1.9], play: { near: 10, ideal: 18, most: 8 },
  rooms, fixtures, leaks, pipes,
  basin: { x0: -BX, x1: BX, z0: -BZ, z1: BZ, shallow: SHALLOW, deep: DEEP, lanes: [-3, -1, 1, 3], rim: 0.3 },
  ground: { areas: [
    { x0: -EX, x1: EX, z0: NZ, z1: -BZ, y: 0, mat: 'tileWhite', kind: 'land' }, { x0: -EX, x1: EX, z0: BZ, z1: SZ, y: 0, mat: 'tileWhite', kind: 'land' }, { x0: -EX, x1: -BX, z0: -BZ, z1: BZ, y: 0, mat: 'tileWhite', kind: 'land' }, { x0: BX, x1: EX, z0: -BZ, z1: BZ, y: 0, mat: 'tileWhite', kind: 'land' },
    { x0: -BX, x1: BX, z0: -BZ, z1: BZ, y: SHALLOW, y2: DEEP, axis: 'x', mat: 'tilePool', kind: 'basin' },
    { x0: -18.5, x1: -EX, z0: NZ, z1: SZ, y: 0, mat: 'tileBrown', kind: 'land' }, { x0: EX, x1: 18.5, z0: NZ, z1: 0.4, y: 0, mat: 'tileTeal', kind: 'land' }, { x0: EX, x1: 18.5, z0: 0.4, z1: SZ, y: 0, mat: 'tileWhite', kind: 'land' },
    { x0: -18.5, x1: 18.5, z0: -12.5, z1: NZ, y: 0, mat: 'tileWhite', kind: 'land' }, { x0: -18.5, x1: 18.5, z0: SZ, z1: 12.5, y: 0, mat: 'concreteDark', kind: 'land' },
  ] },
  // Cold tubes that still get power, and one warm light: the battery lamp above the emergency exit in the east.
  lamps: [
    { kind: 'emergency', x: 17.4, y: 2.5, z: 3.7, intensity: 18, color: 0xff9a3c, range: 9 }, { kind: 'ceiling', x: -15.4, y: 3.3, z: 2.2, intensity: 10, color: 0xdceff0, range: 10 }, { kind: 'ceiling', x: -13, y: 2.9, z: -10, intensity: 9, color: 0xdceff0, range: 9, pc: true }, { kind: 'ceiling', x: -7, y: 2.9, z: -10, intensity: 8, color: 0xdceff0, range: 10 }, { kind: 'ceiling', x: 5.6, y: 2.9, z: -10, intensity: 8, color: 0xdceff0, range: 10 },
    { kind: 'ceiling', x: 14.4, y: 2.7, z: -5.2, intensity: 6, color: 0xcdeeea, range: 8 }, { kind: 'ceiling', x: -13, y: 3.4, z: 10, intensity: 12, color: 0xd6e6f2, range: 10 }, { kind: 'ceiling', x: -1.4, y: 3.4, z: 9.2, intensity: 13, color: 0xd6e6f2, range: 10 }, { kind: 'ceiling', x: 13.4, y: 3.4, z: 10.4, intensity: 12, color: 0xd6e6f2, range: 10 },
  ],
  // Flat roofs; the hollow below the upper ends of ramp and stair, so that nobody gets stuck under them.
  clips: [[0, LOW, 12, 37, 6, 0.6], ...[-3.25, 3.25].flatMap((z) => [[7.25, DEEP - 0.1, z, 2.2, 0.85, 1.3], [7.85, DEEP - 0.1, z, 1, 1.3, 1.3]])],
  lanes: {
    umkleiden: [[-14.5, -5], [-14.5, -9.6], [-9.6, -9.05], [-8, -9.3], [-5.6, -9.7], [-1, -10.8], [1, -10.8], [4.6, -10], [6, -9.9], [9.6, -9.05], [14.5, -9.6], [14.5, -7.4], [13.9, -6.8], [13.9, -2.9], [12.2, -2.9]],
    halle: [[-15.2, 3.4], [-14.6, 4.2], [-12.4, 4.2], [-9.4, 3], [-8, 0.8], [-5.8, 0.5], [-4.4, 0.5], [-2.5, 0.7], [-1.8, 2.05], [2, 2.05], [3.2, 0.5], [3.3, -2.9], [4.1, -3.25], [8.6, -3.25], [9.6, -3.2], [12.2, -3], [14, -3]],
    technik: [[-15.2, 7.2], [-15.2, 9.6], [-11.5, 10], [-10.4, 10.9], [-8.2, 10.9], [-6.4, 9.1], [1.6, 9.1], [2.8, 10.2], [5.4, 10.2], [7.6, 9.2], [9.9, 9.1], [10.6, 10.5], [13, 10.4], [15.9, 9.6], [16.7, 8.8], [16.7, 6.6]],
  },
  goals: { basin: [-2.4, basinY(-2.4), 0.6], deepEnd: [7.4, basinY(7.4), 0], gallery: [3, GALLERY, -9.2], galleryWest: [-17, GALLERY, -9.6], galleryEast: [15, GALLERY, -9.4], changing: [-4, 0, -10.4], plant: [7.6, 0, 10], showers: [14, 0, -4.8], supervisor: [16.6, 0, 1.4], ticket: [-15.6, 0, 0.4] },
  surfaces: [['deck', -11.4, 2, 3.4, 'concrete'], ['basin', -4.8, 1, 0, 'concrete'], ['gallery', 3.4, 6, -9.3, 'concrete'], ['filter', -1.6, 3.2, 10.9, 'metal'], ['ramp', 6, 1, -3.25, 'wood']],
  spawns: {
    player: [[-17, 7.1, -0.35], [16.6, 1.5, 2.6], [-16.2, -11, -1.57], [16.8, 9.1, 1.57]],
    enemy: [[16.4, -11], [16.9, 6.2], [14, -6.9], [14.4, 9], [8, 10.9], [-7.9, 8.9], [-10.2, 8.9], [-8.6, -10.3], [0.8, -9.8], [8.4, -9.2], [-15.7, -11.2, 0, GALLERY], [15.7, -11.2, 0, GALLERY], [2, -11, 0, GALLERY], [-3, -9.1, 0, GALLERY]],
  },
  rules: { sight: 30, share: 0.01, cover: 5, meet: [2, 7] },
  views: {
    card: [[-9.5, 2.7, 6.9], [4, 0.2, -3]],
    hall: [[-12.2, 1.7, -7], [8, 0.4, 4]], deck: [[11.9, 1.7, 7], [-8, 0.6, -3.5]], basin: [[-5.7, 0.55, 3], [7, -0.9, -2]], deep: [[7.4, -0.15, 0.9], [-6, 0.1, -1.6]], gallery: [[-12.2, 5.1, -8.6], [9, 0, 3]],
    changing: [[-16.4, 1.7, -9.4], [0, 1.3, -10.4]], cabins: [[0.5, 1.7, -11], [10, 1.2, -9.6]], showers: [[13.6, 1.7, -7.3], [15, 1, 0]], supervisor: [[13.8, 1.7, 7.2], [17.4, 1.5, 1.6]], foyer: [[-17.3, 1.7, 7.3], [-15, 1.3, -4]], stairs: [[-13.6, 1.7, -7.2], [-17.4, 1.8, 0]],
    plant: [[-8.8, 1.7, 8.7], [4, 1.2, 10.4]], heat: [[9.7, 1.7, 8.7], [17, 1.1, 10.8]], over: [[0, 34, 26], [0, 0, 1]],
  },
});
