// HALLENBAD as plain data: a closed-down indoor pool. The hall is almost mirrored west to east, so both ends are equally good.
// Three lanes: changing rooms (north, with the gallery above), the hall with the empty basin, the plant corridor (south).
import { makeLayout, wall, row, door, item } from '../shared/data.js';

const bounds = { x0: -18.5, x1: 18.5, z0: -12.5, z1: 12.5 }, GALLERY = 3.4, BASIN = -1.5, TOP = 8;
const zones = [
  ['Galerie', -18, 18, -12, -7.8, 2.4], ['Umkleiden', -18, 18, -12, -8], ['Technikgang', -18, 18, 8, 12], ['Kassenhalle', -18, -13, -8, 8], ['Duschen', 13, 18, -8, 8], ['Becken', -9, 9, -4.5, 4.5, -9, -0.4],
];
/** The same wall on the other side of the hall. */
const mirror = (w) => ({ ...w, ...(w.axis === 'z' ? { at: -w.at } : { from: -w.to, to: -w.from, openings: w.openings.map(([a, b, ...o]) => [-b, -a, ...o]).reverse() }) });
const both = (w) => [w, mirror(w)];

const halle = {
  // No floorY: the areas of the ground, basin included, are the floor.
  footprint: [-18, 18, -12, 12], height: TOP, floorMat: 'concrete', upperY: GALLERY,
  walls: [
    wall('concrete', 'x', -12, -18, 18, TOP, row(-15.6, 8, 4.1, 2.4, 5, 7.2)), wall('concrete', 'x', 12, -18, 18, 3.4, row(-14, 4, 8.4, 1.8, 2.2, 2.9)),
    wall('brick', 'z', -18, -12, 12, TOP, row(-6, 3, 4.4, 2.6, 4.6, 7)), wall('brick', 'z', 18, -12, 12, TOP, row(-6, 3, 4.4, 2.6, 4.6, 7)),
  ],
  partitions: [
    // Hall to changing rooms and to the plant corridor; the high windows sit above the corridor roof and let the sun in.
    wall('plasterTeal', 'x', -8, -18, 18, 3.1, [door(-15.3, 1.6), door(-6.4, 1.6), door(4.8, 1.6), door(13.7, 1.6)], { t: 0.3 }),
    wall('plasterTeal', 'x', 8, -18, 18, 3.6, [door(-16, 1.6), door(-7.4, 1.6), door(5.8, 1.6), door(14.4, 1.6)], { t: 0.3 }), wall('plasterTeal', 'x', 8, -18, 18, TOP - 3.6, row(-16.4, 8, 4.2, 3.2, 0.5, 3.8), { t: 0.3, y: 3.6, upper: true }),
    // Ends of the hall. The openings are staggered, so nobody looks through both ends.
    wall('plaster', 'z', -13, -7.85, 7.85, 3.3, [door(-6.6, 2, 2.6), door(1.4, 2.4, 2.6)], { t: 0.3 }), wall('plaster', 'z', 13, -7.85, 7.85, 3.3, [door(-3.8, 2.4, 2.6), door(4.6, 2, 2.6)], { t: 0.3 }),
    // Changing rooms: cabins with a passage that swings from side to side.
    ...both(wall('plaster', 'z', -9.6, -11.8, -8.15, 2.6, [door(-10.9, 1.4, 2.6)], { t: 0.15 })), wall('plaster', 'z', 0, -11.8, -8.15, 2.6, [door(-11.6, 1.4, 2.6)], { t: 0.15 }),
  ],
  slabs: [{ x0: -17.8, x1: 17.8, z0: -11.8, z1: -7.85, mat: 'concrete' }],
  stairs: [-1, 1].map((s) => ({ x: s * 17, z: -1.1, dir: [0, -1], width: 1.4, height: GALLERY, run: 6.75, mat: 'steel' })),
  rails: [['x', -7.9, -16.2, 16.2, GALLERY]],
  roofs: [{ x0: -18.3, x1: 18.3, z0: -12.3, z1: 8.3, y: TOP, mat: 'concreteDark' }, { x0: -18.3, x1: 18.3, z0: 8.15, z1: 12.3, y: 3.4, mat: 'concreteDark' }],
};
// Four ways out of the basin, one near every corner.
const steps = [-1, 1].flatMap((sx) => [-1, 1].map((sz) => ({ x: sx * 6, z: sz * 3.2, dir: [sx, 0], width: 2, height: -BASIN, run: 3, mat: 'concrete', y: BASIN }))); halle.stairs.push(...steps);

const kinds = {
  startblock: [0.9, 0.75, 0.9, 'concrete'], tiles: [1.2, 1.1, 1, 'plaster'], bench: [3, 0.5, 0.5, 'wood'], reel: [3.4, 1.25, 1.1, 'paintWhite'], tower: [1.8, 2.6, 1.8, 'paintTeal'], lockers: [2.4, 1.9, 0.6, 'paintTeal'], slab: [2.6, 1.2, 0.5, 'concrete'],
  pump: [1.6, 1.1, 1, 'paintOchre'], filter: [1.7, 2.4, 1.7, 'paintGrey', 'round'], desk: [3.2, 1.1, 0.9, 'wood'], crate: [1, 1, 1, 'wood'], column: [0.6, 8, 0.6, 'concrete'], barrow: [1.4, 1, 0.8, 'rust'],
};
const make = Object.fromEntries(Object.keys(kinds).map((k) => [k, item('props', k)])), { tiles, reel, tower, lockers, slab, pump, filter, desk, crate, column, barrow, bench } = make;
/** Twice the same, turned half around the middle of the pool. */
const pair = (p) => [p, { ...p, x: -p.x, z: -p.z, rot: p.rot }], twin = (p) => [p, { ...p, x: -p.x, rot: -p.rot }];
const props = [
  // In the basin: broken slabs in the middle, pallets of tiles along the lane
  slab(0, 0, 1.3), slab(-0.9, -3.1, 0.15), slab(0.9, 3.1, 0.15), ...pair(tiles(-4.4, -0.6, 0.2)), ...pair(crate(-7.6, 0.4, 0.4)),
  // Around it
  ...pair(tower(-3.4, -6.2, 0)), ...pair(reel(4.4, -5.6, 0.12)), ...pair(tiles(-10.8, -5.4, 0.1)), ...pair(barrow(-10.6, -1.6, 0.7)), ...pair(bench(-7.6, -7.2, 0)), ...pair(tiles(10.6, -6.4, 0.4)),
  // Ends
  desk(-15.9, 2.2, 1.57), crate(-14, 6.7, 0.1), crate(-16.8, 5.4, 0.1), ...twin(tiles(-14.4, -4.2, 0.1)), slab(15.4, 3.6, 1.57), slab(15.2, 0.2, 1.57), crate(16.6, 6.6, 0.4),
  // Changing rooms, plant corridor, gallery
  ...twin(lockers(-12.4, -11.3, 0)), ...twin(lockers(-7.4, -11.3, 0)), ...twin(lockers(-3.2, -8.8, 0)), filter(-12, 10.7), pump(-8.6, 9.1, 0), filter(-3.4, 9.3), pump(0.4, 11, 0), filter(3.6, 9.3), pump(9.2, 11.1, 0), filter(12.6, 9.3),
  ...twin(crate(-11, -10.4, 0.2, { y: GALLERY })), ...twin(tiles(-5, -8.9, 0, { y: GALLERY })), tiles(0, -11, 0, { y: GALLERY }),
];

export const layout = makeLayout({
  id: 'hallenbad', name: 'HALLENBAD', zone: 'Schwimmhalle', bounds, zones, buildings: { halle }, kinds, props, bottom: BASIN, safe: [-15.5, 1, 0], play: { near: 10, ideal: 18, most: 8 },
  ground: { areas: [
    { x0: -18.5, x1: 18.5, z0: -12.5, z1: -4.5, y: 0, mat: 'concrete', kind: 'land' }, { x0: -18.5, x1: 18.5, z0: 4.5, z1: 12.5, y: 0, mat: 'concrete', kind: 'land' }, { x0: -18.5, x1: -9, z0: -4.5, z1: 4.5, y: 0, mat: 'concrete', kind: 'land' }, { x0: 9, x1: 18.5, z0: -4.5, z1: 4.5, y: 0, mat: 'concrete', kind: 'land' },
    { x0: -9, x1: 9, z0: -4.5, z1: 4.5, y: BASIN, mat: 'plasterTeal', kind: 'basin' },
  ] },
  lamps: [...[-15.5, 15.5].map((x) => ({ kind: 'ceiling', x, y: 7.6, z: 0, intensity: 30, color: 0xe6f0e2 })), ...[-8, 8].map((x) => ({ kind: 'ceiling', x, y: 3, z: -10, intensity: 9, color: 0xe6f0e2 })), ...[-10, 0, 10].map((x) => ({ kind: 'ceiling', x, y: 3.1, z: 10, intensity: 9, color: 0xffcf96 }))],
  clips: [[0, 3.4, 12, 37, 6, 0.6]],
  lanes: {
    umkleiden: [[-14.5, -5.4], [-14.5, -10], [-9.6, -10.2], [-5.2, -10.2], [-1, -10.8], [1, -10.8], [5.2, -10.2], [9.6, -10.2], [14.5, -10], [14.5, -5.4]],
    halle: [[-14.6, -1], [-14, 2.6], [-12.2, 2.9], [-10.4, 3.9], [-9.4, 3.2], [-5.4, 3.2], [-2.2, 2], [1.4, 1.95], [5.4, -3.2], [9.4, -3.2], [10.4, -3.9], [12.2, -2.9], [14.6, -2.6]],
    technik: [[-15.2, 5], [-15.2, 9], [-10.8, 9], [-10.1, 10.6], [-2.2, 11], [-1, 9.6], [1.5, 9.6], [2.4, 10.9], [5, 10.9], [7.6, 9.8], [10.3, 9.8], [11.2, 10.9], [15.2, 10.8], [15.2, 5.6]],
  },
  goals: { basin: [-2.6, BASIN, 1.4], gallery: [2, GALLERY, -10], galleryWest: [-17, GALLERY, -9.6], changing: [-4, 0, -10.4], plant: [7.6, 0, 10], showers: [16.4, 0, 1.4] },
  surfaces: [['deck', -11.4, 2, 0, 'concrete'], ['basin', -6, 1, 1.6, 'concrete'], ['gallery', 2.4, 6, -9.8, 'concrete'], ['filter', -12, 3.2, 10.9, 'metal']],
  spawns: {
    player: [[-16.6, 7, 0], [16.6, 2, 1.57], [-16.6, -10.6, -1.57], [16.8, 9.4, 1.57]],
    enemy: [[16.8, -10.8], [15.4, 7], [14.4, 1.6], [-16.8, 10.8], [-8.6, -8.9], [2.2, -10.9], [7.2, -9.4], [-7, 9.4], [6.8, 11.2], [-13.2, -9.6, 0, GALLERY], [13.2, -9.6, 0, GALLERY], [2.6, -9.6, 0, GALLERY]],
  },
  rules: { sight: 30, share: 0.01, cover: 5, meet: [2, 7] },
  views: {
    hall: [[-12.2, 1.7, -7], [8, 0.4, 4]], basin: [[-8.4, 0.2, 3.9], [6, -0.6, -2.6]], gallery: [[-14, 5.1, -9.4], [8, 0, 2]], changing: [[-16.6, 1.7, -9.6], [0, 1.3, -10.4]], plant: [[-17, 1.7, 10], [4, 1.3, 10.2]], foyer: [[-13.6, 1.7, -7], [-17, 1.4, 6]], over: [[0, 34, 26], [0, 0, 1]],
  },
});
