// GERBERGASSE as plain data: an old quarter around a small square with a dry fountain.
// Three lanes west to east: the street in the north, the square in the middle, the backyards in the south. Two cross streets join them at the ends.
import { makeLayout, wall, row, door, item } from '../shared/data.js';

const bounds = { x0: -30, x1: 30, z0: -22, z1: 22 };
const zones = [
  ['Gerberei', 10, 23, -6, 11], ['Gasthaus', -23, -9, -14.5, 2], ['Gerbergasse', -30, 30, -22, -14.5],
  ['Westgasse', -30, -23, -14.5, 22], ['Ostgasse', 23, 30, -14.5, 22], ['Hinterhöfe', -23, 23, 11, 22],
];

const perimeter = [
  wall('plaster', 'x', -21.6, -30, 30, 9, row(-28.5, 15, 4, 1.2, 4.6, 6.4)), wall('brickOld', 'x', 21.6, -30, 30, 3.6),
  wall('plaster', 'z', -29.8, -21.6, 21.6, 8, row(-19, 9, 4.6, 1.1, 4.4, 6)), wall('brick', 'z', 29.8, -21.6, 21.6, 8, row(-19, 9, 4.6, 1.1, 4.4, 6)),
  // The backyards are cut into three by old garden walls.
  wall('brickOld', 'z', -10, 11, 21.6, 2.6, [[13, 15.4, 0, 2.6, 'gate']]), wall('brickOld', 'z', 7, 11, 21.6, 2.6, [[17.4, 19.8, 0, 2.6, 'gate']]),
];

const gasthaus = {
  footprint: [-23, -9, -14.5, 2], height: 8.5, floorY: 0.03, floorMat: 'wood',
  walls: [
    wall('plaster', 'x', -14.5, -23, -9, 3.5, [door(-19, 1.6), ...row(-16.4, 2, 3.2, 1.4, 1, 2.4)]), wall('plaster', 'x', 2, -23, -9, 3.5, [door(-14.2, 1.6), ...row(-20.6, 2, 2.8, 1.3, 1, 2.4)]),
    wall('plaster', 'z', -23, -14.5, 2, 3.5, [door(-9.4, 1.6), ...row(-13, 1, 3, 1.4, 1, 2.4)]), wall('plaster', 'z', -9, -14.5, 2, 3.5, [door(-3.4, 1.6), ...row(-8.6, 1, 3, 1.8, 1, 2.4)]),
    // The storey above is only a facade.
    ...[-14.5, 2].map((z) => wall('plaster', 'x', z, -23, -9, 5, row(-21.4, 4, 3.4, 1.2, 1.1, 2.7), { y: 3.5, upper: true, facade: true })), ...[-23, -9].map((x) => wall('plaster', 'z', x, -14.5, 2, 5, row(-13, 4, 4, 1.2, 1.1, 2.7), { y: 3.5, upper: true, facade: true })),
  ],
  partitions: [wall('plaster', 'z', -16.2, -14.3, -6.4, 3.2, [door(-12, 1.4, 2.3)], { t: 0.2, trim: 'wood' }), wall('plaster', 'x', -6.4, -16.2, -9.2, 3.2, [door(-12.4, 1.6, 2.3)], { t: 0.2, trim: 'wood' })],
  slabs: [{ x0: -22.8, x1: -9.2, z0: -14.3, z1: 1.8, y: 3.5 }], roofs: [{ x0: -23.3, x1: -8.7, z0: -14.8, z1: 2.3, y: 8.5, mat: 'concreteDark' }],
};

const gerberei = {
  footprint: [10, 23, -6, 11], height: 7.4, floorY: 0.03, floorMat: 'concreteDark', upperY: 3.6,
  walls: [
    wall('brick', 'x', -6, 10, 23, 3.6, [door(18.4, 1.6), ...row(12, 1, 3, 1.6, 1, 2.4)]), wall('brick', 'x', 11, 10, 23, 3.6, [door(13.4, 1.6), ...row(17.6, 1, 3, 1.6, 1, 2.4)]),
    wall('brick', 'z', 10, -6, 11, 3.6, [door(0.4, 1.8), ...row(-4.2, 1, 3, 1.8, 1, 2.4), ...row(5.4, 1, 3, 1.8, 1, 2.4)]), wall('brick', 'z', 23, -6, 11, 3.6, [door(4.6, 1.6), ...row(-3, 1, 3, 1.6, 1, 2.4)]),
    wall('brickOld', 'x', -6, 10, 23, 3.8, row(12, 3, 3.6, 1.4, 1, 2.5), { y: 3.6, upper: true }), wall('brickOld', 'x', 11, 10, 23, 3.8, row(12, 3, 3.6, 1.4, 1, 2.5), { y: 3.6, upper: true }),
    wall('brickOld', 'z', 10, -6, 11, 3.8, row(-4.2, 4, 3.8, 1.5, 0.9, 2.5), { y: 3.6, upper: true }), wall('brickOld', 'z', 23, -6, 11, 3.8, row(-3, 3, 4.6, 1.4, 1, 2.5), { y: 3.6, upper: true }),
  ],
  partitions: [wall('brick', 'x', 3.6, 14.6, 20, 3.3, [door(16.6, 1.5, 2.3)], { t: 0.2, trim: 'wood' })],
  // The opening above the stairs: x 20.4 to 22.8, z -3.4 to 3.6.
  slabs: [{ x0: 10.2, x1: 20.4, z0: -5.8, z1: 10.8 }, { x0: 20.4, x1: 22.8, z0: -5.8, z1: -3.4 }, { x0: 20.4, x1: 22.8, z0: 3.6, z1: 10.8 }],
  stairs: [{ x: 21.7, z: -3.4, dir: [0, 1], width: 1.6, height: 3.57, run: 7, mat: 'wood', y: 0.03 }], rails: [['z', 20.4, -3.4, 3.6, 3.6], ['x', -3.4, 20.4, 22.8, 3.6]],
  roofs: [{ x0: 9.7, x1: 23.3, z0: -6.3, z1: 11.3, y: 7.4, mat: 'concreteDark' }],
};

// Houses nobody can enter: they carry the lanes and block long views.
const blocks = [
  { x0: -9, x1: -2.4, z0: -14.5, z1: -9, h: 8, mat: 'plasterTeal' }, { x0: 2, x1: 23, z0: -14.5, z1: -9, h: 9, mat: 'plaster' }, { x0: -23, x1: -4, z0: 6, z1: 11, h: 7.5, mat: 'plaster' }, { x0: 0, x1: 10, z0: 6, z1: 11, h: 8, mat: 'plasterTeal' },
  // Houses that stand forward into the street.
  { x0: -14, x1: -8, z0: -21.6, z1: -18.2, h: 7, mat: 'brickOld' }, { x0: 8, x1: 14, z0: -21.6, z1: -18.2, h: 7.6, mat: 'plasterTeal' },
];

const kinds = {
  fountain: [4.6, 0.8, 4.6, 'concrete', 'round'], figure: [0.9, 1.9, 0.9, 'concrete', 'round'], van: [5.2, 2.2, 2.05, 'paintGrey'], cart: [2.4, 1.15, 1.3, 'woodDark'], planter: [2, 0.95, 0.8, 'concrete'], crate: [1.1, 1.1, 1.1, 'wood'],
  barrel: [0.75, 1.05, 0.75, 'woodDark', 'round'], woodpile: [2.6, 1.4, 0.9, 'woodDark'], shed: [3.4, 2.5, 2.6, 'wood'], vat: [2.4, 1.15, 2.4, 'woodDark', 'round'], counter: [4, 1.1, 0.8, 'wood'], table: [1.6, 0.95, 0.9, 'wood'], stall: [2.8, 2.3, 1.6, 'paintTeal'],
};
const make = Object.fromEntries(Object.keys(kinds).map((k) => [k, item('props', k)])), { fountain, figure, van, cart, planter, crate, barrel, woodpile, shed, vat, counter, table, stall } = make;
const props = [
  fountain(0.2, -1.6), figure(0.2, -1.6, 0, { y: 0.8 }),
  // Street
  van(-20.5, -19.6, 0.12), van(0.5, -19, 0.4), van(19.5, -17, -0.2), cart(-5.6, -15.4, 0.02), planter(6.4, -15.6, 0), crate(-15, -15.6, 0.1), barrel(14.8, -15.3), planter(-26.4, -13.5, 0.1), crate(25.4, -14.6, 0.5),
  // Square
  stall(-5.6, -6.2, 0.1), planter(5.4, -5.6, 0.7), planter(-5.2, 2.6, 0.8), cart(6.6, 3.2, 1.2), crate(-7.4, 4.6, 0.3), barrel(3, 5.1), stall(8.4, -2.4, 1.57),
  // Alleys and cross streets
  woodpile(-18, 5.2, 0), barrel(-11.6, 2.9), woodpile(16, -8.3, 0), barrel(21.9, -8.3), van(-26.8, 0.6, 1.4), van(26.8, 7.6, 1.72), planter(27.8, -6.6, 1.5), crate(-28.4, 8.6, 0.2), cart(-25.6, 13.6, 0.9), cart(26, 16.6, 0.4),
  // Backyards
  shed(-16.6, 17.4, 0.05), woodpile(-20.4, 13, 0.1), crate(-12.6, 12.4, 0.5), crate(-12.4, 19.6, 0.1), shed(-1.6, 17.6, 1.55), vat(3.4, 14), vat(-6.6, 13.2), barrel(-3.4, 14.6), woodpile(5.2, 20.3, 0.1), shed(14.4, 16.8, 0.1), crate(10, 13, 0.3), vat(19.6, 19), planter(20.6, 12.2, 0.1),
  // Houses
  counter(-19.6, -3.4, 0.1), table(-12.4, -1.2, 0.3), table(-19.4, -11.6, 1.4), table(-12.2, -11, 0.2), vat(13.4, -2.6), vat(13.2, 7.6), crate(18.2, 0.8, 0.2), table(20.6, 8.4, 1.5), crate(13.4, -2, 0.2, { y: 3.57 }), crate(17, 7.6, 0.5, { y: 3.57 }), table(13.6, 3.4, 1.5, { y: 3.57 }),
];

export const layout = makeLayout({
  id: 'gerbergasse', name: 'GERBERGASSE', zone: 'Brunnenplatz', bounds, zones, perimeter, buildings: { gasthaus, gerberei }, blocks, kinds, props,
  safe: [-26.5, 1, 18], play: { near: 14, ideal: 26, most: 10 },
  ground: { areas: [
    { x0: -30, x1: 30, z0: -22, z1: -14.5, y: 0, mat: 'asphalt', kind: 'street' }, { x0: -30, x1: -23, z0: -14.5, z1: 22, y: 0, mat: 'asphalt', kind: 'street' }, { x0: 23, x1: 30, z0: -14.5, z1: 22, y: 0, mat: 'asphalt', kind: 'street' },
    { x0: -23, x1: 23, z0: -14.5, z1: 11, y: 0, mat: 'yard', kind: 'land' }, { x0: -23, x1: 23, z0: 11, z1: 22, y: 0, mat: 'dirt', kind: 'land' },
  ] },
  lamps: [
    { kind: 'post', x: -6.6, y: 4.4, z: -8.2 }, { kind: 'post', x: 8.6, y: 4.4, z: 5 }, { kind: 'wall', x: -14, y: 3.6, z: -14.9 }, { kind: 'wall', x: 12, y: 3.6, z: -14.9 },
    { kind: 'ceiling', x: -13, y: 3, z: -3, intensity: 16 }, { kind: 'ceiling', x: -19.5, y: 3, z: -10, intensity: 14 }, { kind: 'ceiling', x: 15, y: 3.1, z: 0, intensity: 18 }, { kind: 'ceiling', x: 16, y: 6.8, z: 4, intensity: 14 },
  ],
  // Nobody climbs over the houses: [x, y, z, w, h, d] from the base centre, felt by bodies only.
  clips: [[0, 3.6, 21.7, 60, 12, 0.6], [-11, 7.2, -19.9, 6.4, 6, 3.8], [11, 7.6, -19.9, 6.4, 6, 3.8]],
  lanes: {
    gasse: [[-28, -16.2], [-24, -16.2], [-17, -17], [-13.2, -17], [-9, -17], [-4, -17], [-2.4, -16.4], [4, -16.7], [8.6, -17], [15.6, -17.6], [17, -19.6], [22.6, -19.6], [27.4, -16.6]],
    platz: [[-24.6, -8.6], [-20, -8.6], [-17.6, -7], [-17, -4.6], [-8, -2.6], [-3.4, 0.8], [0, 2], [4.6, 1.2], [11.4, 1.2], [17.35, 2.2], [17.35, 4.8], [19.4, 5.4], [24.4, 5.4]],
    hof: [[-24.6, 16.6], [-21, 15.2], [-13.4, 14.4], [-8.6, 14.8], [-4.8, 16.4], [-3.8, 20.4], [1, 20.6], [2.4, 18.4], [8.4, 18.6], [11.6, 19.6], [17, 19.4], [17.6, 14.6], [24.4, 14]],
  },
  goals: { fountain: [-3, 0, -1.6], inn: [-14, 0, -10], upstairs: [12, 3.6, 0], stairs: [21.7, 3.6, 6], alley: [16, 0, -7], yard: [-14, 0, 14], east: [27, 0, -18] },
  surfaces: [['street', -24.6, 3, -15.4, 'concrete'], ['yard', -21, 2, 15.2, 'dirt'], ['inn floor', -14, 3, -5, 'wood'], ['upper floor', 12, 6, 0, 'wood'], ['fountain', 1.8, 3, -1.6, 'concrete'], ['van', -20.5, 5, -19.6, 'metal']],
  spawns: {
    player: [[-27.6, 19.4, -0.6], [27.6, -19.6, 2.4], [-27.6, -18.4, -1.7], [27.4, 19.6, 0.7]],
    enemy: [[27.6, -12], [27.8, 12.4], [27.4, -19.8], [19.4, -7.2], [21, 15.6], [16.8, 13.2], [-27.8, -10], [-23.8 + 2.4, 4.4], [-16.2, -19.8], [-12, 16.4], [-11.6, -8.6], [4.6, 16.4], [18, -4.4], [-20, 4]],
  },
  rules: { sight: 46, share: 0.01, cover: 6.5, meet: [3, 9] },
  views: {
    square: [[-7.5, 1.7, 4.8], [6, 1.6, -6]], street: [[-27, 1.7, -15.6], [10, 1.8, -17]], yards: [[-27, 1.7, 14], [4, 1.5, 16]], inn: [[-10, 1.7, 0.8], [-20, 1.4, -10]], upstairs: [[19.6, 5.2, 9.6], [6, 1.8, -4]], alley: [[-22.4, 1.7, 3.6], [-6, 1.6, 2]], over: [[0, 52, 34], [0, 0, 1]],
  },
});
