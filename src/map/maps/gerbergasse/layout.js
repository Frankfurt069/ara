// GERBERGASSE as plain data: the tanners' quarter of an old town, built where a mill ditch once brought the water that tanning needs.
//
// The story, and the reason for the plan: upstream the weir was closed one afternoon and the quarter was cleared within the hour. Since then the
// ditch and the fountain are dry, the laundry still hangs, the market stalls stand half packed, vans wait with open doors.
//
//   north   GERBERGASSE   shopping street: inn, bakery, saddler. Houses stand forward and back, so it bends without a bend
//   centre  BRUNNENPLATZ  the market square with the dry fountain. Eight ways lead in: arch, saddler, alley and tannery (east), inn and alley (west), cooper, lane
//   south   HINTERHÖFE    the yards lie 0.6 m lower, down at the water: washing yard, cooper's yard, water stairs, bark mill, tannery yard
//           GRABEN        the dry mill ditch along the yards, 1.3 m deeper still. Three ways in: horse ramp (west), water stairs (middle), tanners' steps (east)
//   Two cross streets, WESTGASSE and OSTGASSE, join the three lanes at both ends and slope down to the water.
//
// Work order of a hide, and the way through the tannery: Ostgasse (delivery) - ditch (rinsing) - yard - wet workshop (vats) - drying loft - saddler - market.
// layout.places tells for every place who used it and what each object is for. A prop that has no such place does not exist.
import { makeLayout, wall, row, door, item } from '../shared/data.js';

const LOW = -0.6, BED = -1.9; // level of the yards, floor of the ditch
const bounds = { x0: -30, x1: 30, z0: -22, z1: 22 };
const zones = [
  ['Gerberei', 10, 23, -5, 11], ['Gasthaus', -23, -9, -14.5, 2], ['Sattlerei', 2, 10, -14.5, -8], ['Böttcherei', -15, -5.2, 6, 11],
  ['Gerbergasse', -30, 30, -22, -14.5], ['Westgasse', -30, -23, -14.5, 22], ['Ostgasse', 23, 30, -14.5, 22], ['Graben', -23, 23, 17.6, 22], ['Hinterhöfe', -23, 23, 11, 17.6],
];

// ---- Houses you can enter ----
const plank = { t: 0.2, trim: 'wood' }, over = { y: 3.5, upper: true, facade: true };
const gasthaus = { // guests from the street, kitchen behind the bar, dining hall towards the square
  use: 'Gasthaus Zum Krug', skirt: true, tone: 'limeOchre', footprint: [-23, -9, -14.5, 2], height: 8.3, floorY: 0.03, floorMat: 'boards', lining: 'limeSand', ridge: 'z', tiled: [-16.2, -9.2, -14.3, -6.4], // the kitchen: tiles on the floor and at the walls
  walls: [
    wall('limeOchre', 'x', -14.5, -23, -9, 3.5, [[-22.4, -21.2, 1, 2.4, 'window'], door(-20.6, 1.6), ...row(-18.2, 3, 2.9, 1.3, 1, 2.4)]),
    wall('limeOchre', 'x', 2, -23, -9, 3.5, [...row(-21.4, 2, 2.9, 1.3, 1, 2.4), door(-14.6, 1.6), [-11.6, -10.3, 1, 2.4, 'window']]),
    wall('limeOchre', 'z', -23, -14.5, 2, 3.5, [[-12.8, -11.5, 1, 2.4, 'window'], door(-9.6, 1.6), ...row(-5.2, 2, 3.2, 1.3, 1, 2.4)]),
    wall('limeOchre', 'z', -9, -14.5, 2, 3.5, [[-7.4, -5.9, 1, 2.4, 'window'], door(-3.6, 1.8), [-0.4, 1.1, 1, 2.4, 'window']]),
    wall('limeOchre', 'x', -14.5, -23, -9, 4.8, row(-21.6, 4, 3.3, 1.1, 0.9, 2.4), over), wall('limeOchre', 'x', 2, -23, -9, 4.8, row(-21.6, 4, 3.3, 1.1, 0.9, 2.4), over),
    wall('limeOchre', 'z', -23, -14.5, 2, 4.8, row(-12.8, 4, 3.8, 1.1, 0.9, 2.4), over), wall('limeOchre', 'z', -9, -14.5, 2, 4.8, row(-7.2, 3, 2.9, 1.1, 0.9, 2.4), over),
  ],
  partitions: [
    wall('limeWhite', 'z', -16.2, -14.3, -6.4, 3.2, [door(-8.5, 1.4, 2.3)], plank),
    wall('limeWhite', 'x', -6.4, -22.8, -9.2, 3.2, [[-21.6, -18.4, 0, 2.7, 'arch'], door(-12.2, 1.5, 2.3)], plank),
  ],
  slabs: [{ x0: -22.8, x1: -9.2, z0: -14.3, z1: 1.8, y: 3.5, mat: 'planks' }], gables: [{ x0: -23.3, x1: -8.7, z0: -14.8, z1: 2.3, y: 8.3, rise: 3.6 }],
};

const gerberei = { // wet work at the ground, drying in the wind above. Three ways up or down: inner stairs, outer stairs for the hides, hoist door (only down)
  use: 'Lohgerberei', skirt: true, tone: 'brick', footprint: [10, 23, -5, 11], height: 7.4, floorY: 0.03, floorMat: 'concreteDark', upperY: 3.6, ridge: 'z',
  walls: [
    wall('brick', 'x', -5, 10, 23, 3.6, [...row(11.6, 2, 3.2, 1.6, 1, 2.4), door(18.4, 1.6)]), wall('brick', 'x', 11, 10, 23, 3.6, [door(13.3, 1.7), ...row(16.8, 2, 3, 1.6, 1, 2.4)]),
    wall('brick', 'z', 10, -5, 11, 3.6, [[-3.6, -1.8, 1, 2.4, 'window'], door(0.4, 1.8)]), wall('brick', 'z', 23, -5, 11, 3.6, [door(-1.7, 1.7), [1.6, 3, 1, 2.4, 'window']]),
    wall('planks', 'x', -5, 10, 23, 3.8, row(11.6, 4, 2.9, 1.3, 1, 2.4), { y: 3.6, upper: true }), wall('planks', 'x', 11, 10, 23, 3.8, row(11.6, 4, 2.9, 1.3, 1, 2.4), { y: 3.6, upper: true }),
    wall('planks', 'z', 10, -5, 11, 3.8, [...row(-3.8, 3, 3, 1.4, 1, 2.4), [3.9, 5.5, 0, 2.3, 'hoist']], { y: 3.6, upper: true }),
    wall('planks', 'z', 23, -5, 11, 3.8, [...row(-3.6, 2, 3, 1.3, 1, 2.4), door(2.7, 1.4, 2.3), ...row(5.8, 2, 2.8, 1.3, 1, 2.4)], { y: 3.6, upper: true }),
  ],
  partitions: [wall('brick', 'x', 3.6, 10.2, 22.8, 3.3, [door(10.5, 1.4, 2.3), door(18.9, 1.5, 2.3)], plank)],
  // The opening above the inner stairs: x 12 to 18.4, z 1.9 to 3.5. The landing of the outer stairs lies in front of the upper east door.
  slabs: [[10.2, 22.8, -4.8, 1.9], [10.2, 12, 1.9, 3.5], [18.4, 22.8, 1.9, 3.5], [10.2, 22.8, 3.5, 10.8], [22.8, 24.7, 2.6, 4.2, 0.14]].map(([x0, x1, z0, z1, t]) => ({ x0, x1, z0, z1, t, mat: 'boards' })),
  stairs: [{ x: 18.4, z: 2.7, dir: [-1, 0], width: 1.4, height: 3.57, run: 6.4, mat: 'wood', y: 0.03, rail: 'timber' }, { x: 24, z: 11.6, dir: [0, -1], width: 1.3, height: 4.2, run: 7.4, mat: 'woodDark', y: LOW, rail: 'timber' }],
  rails: [['x', 1.9, 12, 18.4, 3.6], ['x', 3.5, 12, 18.4, 3.6], ['z', 18.4, 1.9, 3.5, 3.6], ['z', 24.7, 2.6, 4.2, 3.6], ['x', 2.6, 23.2, 24.7, 3.6]],
  posts: [[24.6, 2.7, 0, 3.5], [23.4, 2.7, 0, 3.5]], gables: [{ x0: 9.5, x1: 23.5, z0: -5.4, z1: 11.4, y: 7.4, rise: 3.4 }],
};

const sattlerei = { // shop at the street, workshop towards the square: the short way between both lanes, but in a Z
  use: 'Sattlerei', skirt: true, tone: 'limeSage', footprint: [2, 10, -14.5, -8], height: 7.6, floorY: 0.03, floorMat: 'boards', lining: 'limeSand', ridge: 'x',
  walls: [
    wall('limeSage', 'x', -14.5, 2, 10, 3.3, [door(2.8, 1.5), [6.8, 9.2, 0.9, 2.4, 'window']]), wall('limeSage', 'x', -8, 2, 10, 3.3, [[3.2, 4.8, 1, 2.4, 'window'], door(7.7, 1.5)]),
    wall('limeSage', 'z', 2, -14.5, -8, 3.3, [[-12.2, -10.8, 1, 2.4, 'window']]), wall('limeSage', 'z', 10, -14.5, -8, 3.3),
    wall('limeSage', 'x', -14.5, 2, 10, 4.3, row(2.9, 3, 2.5, 1.1, 0.9, 2.3), { ...over, y: 3.3 }), wall('limeSage', 'x', -8, 2, 10, 4.3, row(2.9, 3, 2.5, 1.1, 0.9, 2.3), { ...over, y: 3.3 }),
    wall('limeSage', 'z', 2, -14.5, -8, 4.3, row(-13.4, 2, 3.2, 1.1, 0.9, 2.3), { ...over, y: 3.3 }), wall('limeSage', 'z', 10, -14.5, -8, 4.3, [], { ...over, y: 3.3 }),
  ],
  partitions: [wall('limeWhite', 'z', 6, -14.3, -8.2, 3, [door(-10.4, 1.5, 2.3)], plank)],
  slabs: [{ x0: 2.2, x1: 9.8, z0: -14.3, z1: -8.2, y: 3.3, mat: 'planks' }], gables: [{ x0: 1.7, x1: 10.2, z0: -14.8, z1: -7.6, y: 7.6, rise: 2.4 }],
};

const boettcherei = { // the cooper made the barrels for tannery and inn; wood comes from the square, barrels roll down the ramp to the yard
  use: 'Böttcherei', skirt: true, tone: 'limeRose', footprint: [-15, -5.2, 6, 11], height: 7.2, floorY: 0.03, floorMat: 'boards', lining: 'limeWhite', ridge: 'x',
  walls: [
    wall('limeRose', 'x', 6, -15, -5.2, 3.4, [...row(-13.8, 2, 2.6, 1.5, 1, 2.4), door(-8.2, 2, 2.6)]), wall('limeRose', 'x', 11, -15, -5.2, 3.4, [[-13.6, -12.1, 1, 2.4, 'window'], door(-10.4, 1.8, 2.6), [-7.6, -6.1, 1, 2.4, 'window']]),
    wall('limeRose', 'z', -15, 6, 11, 3.4), wall('limeRose', 'z', -5.2, 6, 11, 3.4, [[7.8, 9.2, 1, 2.4, 'window']]),
    wall('limeRose', 'x', 6, -15, -5.2, 3.8, row(-13.8, 3, 3, 1.1, 0.8, 2.2), { ...over, y: 3.4 }), wall('limeRose', 'x', 11, -15, -5.2, 3.8, row(-13.8, 3, 3, 1.1, 0.8, 2.2), { ...over, y: 3.4 }),
    wall('limeRose', 'z', -15, 6, 11, 3.8, [], { ...over, y: 3.4 }), wall('limeRose', 'z', -5.2, 6, 11, 3.8, [[7.9, 9, 0.8, 2.2, 'window']], { ...over, y: 3.4 }),
  ],
  slabs: [{ x0: -14.8, x1: -5.4, z0: 6.2, z1: 10.8, y: 3.4, mat: 'planks' }], gables: [{ x0: -15.1, x1: -4.8, z0: 5.6, z1: 11.4, y: 7.2, rise: 2.2 }],
};

// Rooms above open ground: the house over the arch and the drying roof of the tannery.
const bogenhaus = { use: 'Bogenhaus', tone: 'limeWhite', footprint: [-2.6, 2, -13.4, -9.4], height: 7.8, slabs: [{ x0: -2.6, x1: 2, z0: -13.4, z1: -9.4, y: 7.8, t: 4.4, mat: 'limeWhite' }], gables: [{ x0: -2.7, x1: 2.1, z0: -13.8, z1: -9, y: 7.8, rise: 1.7 }], ridge: 'x', arch: { y: 3.4, rise: 0.9 } };
const trockendach = { use: 'Trockendach', tone: 'timber', footprint: [16.2, 22.4, 12.2, 16.6], height: 2.4, slabs: [{ x0: 16.2, x1: 22.4, z0: 12.2, z1: 16.6, y: 2.3, t: 0.16, mat: 'planks' }], posts: [[16.4, 12.4, LOW, 2.2], [16.4, 16.4, LOW, 2.2], [22.2, 12.4, LOW, 2.2], [22.2, 16.4, LOW, 2.2]] };

// ---- Houses nobody can enter. use: who lives there, front: sides towards the lanes, floors: rows of windows ----
const house = (use, x0, x1, z0, z1, h, mat, front, more = {}) => ({ use, x0, x1, z0, z1, h, mat, front, floors: Math.max(1, Math.round(h / 3.1)), rise: 2.4, y: -0.8, ...more });
const blocks = [
  // North side of the street. Two houses stand forward (their upper floors were built out for more room), so nobody looks down the whole street.
  house('Wohnhaus', -30, -22, -22, -20.6, 7.4, 'limeSand', 's'), house('Apotheke', -22, -15, -22, -19.8, 8.6, 'limeWhite', 's'), house('Zunfthaus der Gerber', -15, -9.6, -22, -17.9, 9.4, 'limeRose', 'sew', { ridge: 'z', fach: true, sign: 'tanner' }),
  house('Wohnhaus', -9.6, -3, -22, -20.4, 7.8, 'limeOchre', 's'), house('Eisenwaren', -3, 5.5, -22, -19.7, 8.4, 'limeSage', 's'), house('Schuhmacher', 5.5, 12, -22, -18, 8.8, 'limeSand', 'sew', { fach: true, ridge: 'z', sign: 'shoe' }), house('Wohnhaus', 12, 21.5, -22, -21, 7.6, 'limeRose', 's'), house('Fuhrhalter', 21.5, 30, -22, -19.8, 8, 'limeOchre', 's'),
  // Between street and square
  house('Bäckerei', -9, -2.6, -15.7, -8.5, 8, 'limeWhite', 'nsew', { fach: true, sign: 'bread', ridge: 'z' }), house('Färberei', 10, 23, -15.2, -9, 8.6, 'limeBlue', 'nse', { sign: 'dyer', ridge: 'x' }),
  // Between square and yards
  house('Mietshaus', -23, -15, 6, 11, 8.6, 'limeSand', 'nsw', { fach: true, ridge: 'x' }), house('Haus des Müllers', -1.6, 10, 6, 11, 8.2, 'limeBlue', 'nsw', { ridge: 'x' }),
  house('Lohmühle', 4.4, 10.6, 14, 17.6, 5.4, 'planks', 'nsew', { ridge: 'x', y: -2, floors: 2 }),
  // Westgasse and Ostgasse
  house('Wohnhaus', -30, -29, -20.6, -12, 7.6, 'limeRose', 'e'), house('Küsterhaus', -30, -28, -12, -4.5, 8.4, 'limeSage', 'ens', { fach: true }), house('Wohnhaus', -30, -29.2, -4.5, 4, 7.4, 'limeWhite', 'e'), house('Schmied', -30, -28.4, 4, 12, 7, 'brickOld', 'ens'), house('Wohnhaus', -30, -29.2, 12, 22, 8, 'limeOchre', 'e'),
  house('Wohnhaus', 29.2, 30, -19.8, -13, 7.8, 'limeSage', 'w'), house('Kerzenzieher', 28.2, 30, -13, -5.5, 8.6, 'limeSand', 'wns', { fach: true }), house('Wohnhaus', 29.2, 30, -5.5, 3, 7.4, 'limeRose', 'w'), house('Rindenlager', 28.6, 30, 3, 12, 6.8, 'brickOld', 'wns'), house('Wohnhaus', 29.2, 30, 12, 22, 7.8, 'limeWhite', 'w'),
  // South: the backs of the next street stand with their feet in the ditch, as houses at a mill ditch do. West and east the ditch runs under the streets.
  house('Stadttor, zu', -30, -23, 21.2, 22, 6.4, 'brickOld', 'n', { gate: true, floors: 1 }), house('Hinterhaus', -23, -12, 21.4, 22, 7.2, 'limeSand', 'n', { y: -2.4 }), house('Hinterhaus', -12, -2, 21.4, 22, 8, 'brickOld', 'n', { y: -2.4 }), house('Hinterhaus', -2, 9, 21.4, 22, 7, 'limeRose', 'n', { y: -2.4 }), house('Hinterhaus', 9, 23, 21.4, 22, 7.8, 'limeOchre', 'n', { y: -2.4 }), house('Grabentor, zu', 23, 30, 21.2, 22, 6.4, 'brickOld', 'n', { gate: true, floors: 1 }),
];

// Garden walls and parapets. y is the ground they stand on.
const low = { y: LOW }, stone = (axis, at, from, to, h = 1, openings = [], more = low) => wall('fieldstone', axis, at, from, to, h, openings, more);
const perimeter = [
  stone('z', -23, 11.2, 17.6, 2.3, [[14.7, 16.9, 0, 2.3, 'gate']]), stone('z', -14, 11.2, 17.6, 2.3, [[12.3, 14.4, 0, 2.3, 'gate']]), stone('z', 23, 11.2, 17.6, 2.3, [[14.9, 17, 0, 2.3, 'gate']]),
  // Edge of the ditch: 1 m high, with gaps where goods and washing went down to the water.
  stone('x', 17.6, -23, -4.6, 1, [[-19.4, -17.6, 0, 1, 'gap'], [-9.8, -8.2, 0, 1, 'gap']]), stone('x', 17.6, -2, 4.4, 1, [[1.4, 3, 0, 1, 'gap']]), stone('x', 17.6, 10.6, 19.8, 1, [[13.6, 16.2, 0, 1, 'gap']]),
  stone('z', -4.75, 14.4, 17.4, 0.95, [], { ...low, t: 0.3 }), stone('z', -1.85, 14.4, 17.4, 0.95, [], { ...low, t: 0.3 }), stone('z', 23, 19, 21.4, 1),
];

// ---- Objects. [length, height, depth, material, 'round'?]; `above` is a roof or crown overhead that hides nobody ----
const kinds = {
  fountain: [4.6, 0.8, 4.6, 'sandstone', 'round'], figure: [1.5, 2.8, 1.5, 'fieldstone', 'round'], linden: [0.75, 5, 0.75, 'timber', 'round'], roundbench: [2.8, 0.48, 2.8, 'wood', 'round'], stall: [2.8, 1.05, 1.2, 'wood'], planter: [2, 0.95, 0.8, 'sandstone'], wagon: [3.4, 2.4, 1.9, 'wood'], column: [1.3, 3, 1.3, 'limeSage', 'round'],
  van: [5.2, 2.2, 2.05, 'paintGrey'], car: [4.3, 1.45, 1.75, 'paintTeal'], cart: [2.4, 1.15, 1.3, 'woodDark'], barrier: [2.4, 1.05, 0.5, 'paintWhite'], luggage: [1.4, 1.1, 0.9, 'fabric'], crate: [1.1, 1.1, 1.1, 'wood'], bales: [1.3, 1.2, 1.1, 'leather'], woodpile: [2.6, 1.4, 0.9, 'woodDark'], barrel: [0.75, 1.05, 0.75, 'woodDark', 'round'],
  bar: [4, 1.1, 0.7, 'wood'], table: [1.6, 0.8, 0.9, 'wood'], longtable: [2.6, 0.8, 0.9, 'wood'], tabledown: [2.2, 1.05, 0.4, 'wood'], stove: [1.1, 2.1, 1.1, 'glaze'], range: [2.2, 0.95, 0.8, 'metal'], piano: [1.5, 1.25, 0.65, 'woodDark'], dresser: [2, 2.1, 0.5, 'woodDark'], sink: [1.4, 0.88, 0.6, 'sandstone'], larder: [1.7, 2, 0.45, 'wood'], prep: [1.3, 0.88, 0.6, 'wood'], shavehorse: [1.5, 0.8, 0.5, 'wood'], settle: [2, 1, 0.5, 'wood'], sideboard: [1.8, 0.98, 0.5, 'woodDark'],
  counter: [2.2, 1.05, 0.6, 'wood'], bench: [2.4, 0.95, 0.75, 'wood'], cutting: [1.8, 0.95, 1, 'wood'], saddles: [1.6, 1.25, 0.6, 'leather'],
  hoopfire: [1.1, 1, 1.1, 'woodDark', 'round'], staves: [2.3, 1.4, 0.9, 'wood'], stavetower: [1.3, 2.2, 1.3, 'wood', 'round'], barrels: [2.6, 1.5, 1.5, 'woodDark'],
  shed: [2.6, 2.4, 2.2, 'wood'], trough: [1.8, 0.85, 0.75, 'sandstone'], hutch: [1.6, 1.15, 0.7, 'wood'], sacks: [1.8, 1.2, 1.1, 'fabric'], millstone: [1.5, 1.05, 0.4, 'rock'], wheel: [3.8, 3.8, 1.1, 'timber'],
  vat: [2, 1.1, 2, 'woodDark', 'round'], drum: [2.2, 2.2, 1.6, 'woodDark'], press: [1.1, 2, 0.9, 'metal'], beam: [1.7, 1, 0.8, 'wood'], frame: [2, 2.1, 0.3, 'leather'], hides: [1.8, 1.05, 1.2, 'leather'],
  boat: [3.4, 0.8, 1.2, 'woodDark'], raft: [2.8, 0.75, 1.3, 'wood'], buttress: [1.2, 3, 1, 'fieldstone'], rake: [0.3, 1.9, 2.3, 'rust'], boulder: [1.4, 0.9, 1.1, 'rock'],
};
const make = Object.fromEntries(Object.keys(kinds).map((k) => [k, item('props', k)])), H = Math.PI / 2;
const { fountain, figure, linden, roundbench, stall, planter, wagon, column, van, car, cart, barrier, luggage, crate, bales, woodpile, barrel, bar, table, longtable, tabledown, stove, range, piano, dresser, sink, larder, prep, settle, sideboard, shavehorse, counter, bench, cutting, saddles, hoopfire, staves, stavetower, barrels, shed, trough, hutch, sacks, millstone, wheel, vat, drum, press, beam, frame, hides, boat, raft, buttress, rake, boulder } = make;
const LOFT = { y: 3.57 };

// Every place: who used it, what happened there, what it is for in play, its light, and its objects with their reason.
const places = [
  { name: 'Brunnenplatz', who: 'the whole quarter', was: 'Fetching water and the weekly market. The market was being packed up when the order came.', play: 'Centre. Open middle, cover around it; the fountain is seen from everywhere and safe from nowhere.', light: 'sun on the north and east side, the south side in the shadow of the houses', props: [
    [fountain(0.4, -1.4), 'dry basin, the reason for the name'], [figure(0.4, -1.4, 0, { y: 0.8 }), 'stout pillar with the four spouts and the tanner on top; nobody looks straight across the square'], [linden(6, 3.3), 'the old linden, landmark seen above the roofs'], [roundbench(6, 3.3, 0, { y: 0.01 }), 'bench around the tree'],
    [stall(3.3, -5.4, 0.04), 'market stall: bread and cheese'], [stall(9, -2.6, H), 'market stall of the tannery, against its wall'], [cart(-5.7, 3.7, 0.7), 'handcart, luggage of the family from the rented house'], [table(-7.3, -5.9, 0.1), 'terrace of the inn'], [tabledown(-6.6, 0.5, 1.35), 'terrace table, knocked over'], [wagon(-4.3, -5.1, 0.3), 'market wagon of the butcher, flap still open'], [column(4, -2.3), 'advertising column with the notices of the quarter'], [planter(-7.7, -7.9, 0), 'flowers of the bakery'], [crate(0.4, 5.2, 0.12), 'vegetable crates, not loaded any more'], [barrel(-0.7, 5.35), 'rain barrel under the downpipe'],
  ] },
  { name: 'Gerbergasse', who: 'shops and guests', was: 'Shopping street for leather and bread.', play: 'Long lane. Two forward houses, two vans and a car cut it into pieces of 15 to 25 m.', light: 'half shade, warm light on the upper floors of the north side', props: [
    [van(-19, -18.4, 0.05), 'removal van of the inn, tail lift down'], [bales(-24.6, -15.4, 0.1), 'laundry bags of the inn, put out for collection'], [cart(-5.8, -16.6, 0.03), 'delivery cart of the bakery'], [car(0.9, -18.2, 0.12), 'car that did not start'], [bales(8.9, -15.4, 0.04), 'leather for the saddler, delivered in the morning'],
    [van(17.2, -17.8, -0.04), 'van of the carrier, in front of his house'], [barrel(13.6, -15.85), 'dye barrels'], [barrel(14.45, -15.8), 'dye barrels'], [barrier(24.4, -17.2, 0.9), 'road block of the evacuation'], [planter(-12.4, -17.25, 0), 'flowers of the guild house'],
  ] },
  { name: 'Westgasse', who: 'residents', was: 'Way from the town gate to the ditch.', play: 'Cross way in the west, player side.', light: 'low sun from the south-west along the street', props: [
    [car(-26.8, -7.2, H + 0.04), 'parked car of the sexton'], [woodpile(-28.6, 0.4, H), 'firewood under the eaves'], [planter(-23.75, -2.2, H), 'flowers of the inn'], [luggage(-25, 2.9, 0.4), 'suitcases, left behind'], [cart(-26.9, 8.6, 1.5), 'cart of the smith'], [bales(-24.15, 12.6, 0.1), 'mattresses, tied up'], [barrier(-25.6, 16.8, 0.15), 'road block in front of the closed gate'], [crate(-28.5, 14.2, 0.1), 'boxes from the house behind'],
  ] },
  { name: 'Ostgasse', who: 'carriers and tanners', was: 'Delivery of raw hides and oak bark.', play: 'Cross way in the east. The outer stairs of the tannery lead up from here.', light: 'shade below, sun on the upper floors of the east side', props: [
    [van(26.6, 1.2, H + 0.05), 'van with hides, waits at the loading door'], [hides(24.1, -3.4, H), 'raw hides, just unloaded'], [woodpile(27.6, -9.4, H), 'wood of the candle maker'], [crate(24, -11.8, 0.1), 'boxes of the dyer'], [sacks(27.7, 7.4, H), 'bark sacks in front of the bark store'], [barrier(25.6, 17, -0.2), 'road block in front of the closed gate'], [cart(28.1, 13.6, 1.5), 'cart for the hides'],
  ] },
  { name: 'Küfergang', who: 'inn and cooper', was: 'Back alley: kitchen door of the inn, firewood, empties.', play: 'Quiet way from the west to the square.', light: 'shade, sun at the end', props: [[woodpile(-18.6, 5.45, 0), 'firewood of the rented house'], [crate(-16.3, 2.95, 0.1), 'empty bottles'], [barrel(-11.9, 2.7), 'beer barrels'], [barrel(-11, 2.75), 'beer barrels']] },
  { name: 'Lohgasse', who: 'tannery and dyer', was: 'Narrow alley between the two trades.', play: 'Way from the east to the square, windows of the tannery above.', light: 'shade', props: [[woodpile(15.6, -8.45, 0), 'firewood for the dye kettles'], [barrel(21.9, -8.4), 'dye barrels'], [sacks(12.4, -5.9, 0.03), 'bark sacks']] },
  { name: 'Bogengang', who: 'everybody', was: 'The arch through which market carts came.', play: 'Main door of the square, 4.6 m wide, dark under the house: whoever leaves it stands against the light.', light: 'dark, bright at both ends', props: [[crate(-1.95, -10.3, 0.06), 'bread crates of the bakery']] },
  { name: 'Gaststube', who: 'guests', was: 'Taproom with bar.', play: 'Entrance from street and Westgasse.', light: 'low sun through the west windows', props: [[bar(-17.85, -10.9, H), 'bar, kitchen door behind it'], [table(-21.95, -12.4, H), 'regulars\' table'], [tabledown(-20.6, -10.4, 0.25), 'table, knocked over in the rush']] },
  { name: 'Küche', who: 'cook', was: 'Kitchen between bar and dining hall.', play: 'Side way through the inn.', light: 'one lamp still on', props: [[range(-9.75, -11.4, H), 'iron range at the chimney wall'], [longtable(-12.8, -10.4, H), 'work table'], [dresser(-15.65, -12.6, H), 'crockery'], [sink(-11.75, -13.9, 0), 'stone sink with the pump, under the window'], [larder(-15.67, -10.45, H), 'larder shelf: flour, bread, jars'], [prep(-9.95, -7.02, Math.PI), 'side table for the dough']] },
  { name: 'Saal', who: 'guests, on Sundays with music', was: 'Dining hall with door to the terrace.', play: 'Connects west and square; the tile stove is the only tall cover.', light: 'sun patches from the south windows', props: [[stove(-16.9, -5.52), 'tile stove at the inner wall, heats both rooms'], [piano(-14.7, -5.75, 0), 'piano next to the stove'], [longtable(-20.4, -1.6, H), 'long table'], [longtable(-16.9, -1.4, H + 0.12), 'long table, pushed aside'], [tabledown(-12.1, -0.7, 0.35), 'table, knocked over'], [settle(-22.47, -2.95, H), 'bench at the window wall'], [sideboard(-19.3, 1.47, Math.PI), 'sideboard with the plates']] },
  { name: 'Sattlerei', who: 'saddler', was: 'Shop at the street, workshop at the light of the square.', play: 'Short way street to square, in a Z.', light: 'shop dark, workshop bright from the south', props: [[counter(4.7, -11.6, H), 'shop counter'], [dresser(2.56, -9.6, H), 'shelf with straps and tins'], [bench(9.3, -12.7, H), 'workbench under tools'], [cutting(7.3, -12.6, 0), 'cutting table at the north window'], [saddles(9.35, -10.2, H), 'saddles waiting for repair']] },
  { name: 'Böttcherei', who: 'cooper', was: 'Barrels for tannery and inn.', play: 'Way from the square to the yard, two doors, one room.', light: 'sun through the south door', props: [[bench(-14.3, 8.4, H), 'workbench'], [hoopfire(-11.9, 8.2), 'barrel over the fire basket, hoops half driven'], [barrel(-13.1, 10.2), 'finished barrel'], [barrel(-12.2, 10.3), 'finished barrel'], [staves(-6.7, 9.9, 0), 'dry staves'], [shavehorse(-10.6, 7.05, 0.06), 'shaving horse under the window']] },
  { name: 'Nasswerkstatt', who: 'tanners', was: 'Vats with oak bark, then the drum.', play: 'Ground floor of the tannery, three outer doors, stairs up.', light: 'lamps over the vats, sun through the west door', props: [[vat(12.5, -3.2), 'vat 1: soaking'], [vat(15.3, -3.2), 'vat 2: oak bark'], [vat(14.1, -0.5, 0, { size: 0.9 }), 'vat 3: oak bark'], [drum(21.4, -3.9, 0), 'drum that softens the hides'], [beam(20.6, 1.6, 0.1), 'beam for scraping'], [press(22.2, 1.0, -H), 'press that takes the water out']] },
  { name: 'Zurichterei', who: 'currier and clerk', was: 'Finishing, cutting, dispatch.', play: 'South half, door with ramp to the yard.', light: 'sun through the south windows', props: [[cutting(12.1, 6.4, H), 'finishing table'], [hides(17.4, 6.6, 0.08), 'finished leather, counted'], [dresser(22.4, 7.8, -H), 'shelf with grease and tools'], [table(20.6, 9.6, 0), 'desk of the clerk'], [bales(11.1, 9.9, 0), 'rolls ready for the saddler']] },
  { name: 'Trockenboden', who: 'tanners', was: 'Hides dried here in the draught; that is why every side has windows.', play: 'High point with a view of square and street end. Inner stairs, outer stairs and the hoist door lead to it, so nobody can hold it alone.', light: 'stripes of sun from the west', props: [[frame(13.4, -1.8, H, LOFT), 'hide in a frame'], [frame(16.6, -2.4, H + 0.1, LOFT), 'hide in a frame'], [hides(20.4, -2.9, 0, LOFT), 'dry hides, stacked'], [hides(12.6, 6.9, 0, LOFT), 'hides ready for the hoist'], [frame(16.9, 7, H, LOFT), 'hide in a frame'], [bales(20.8, 8.4, 0.05, LOFT), 'tied leather']] },
  { name: 'Waschhof', who: 'families of the rented house', was: 'Washing, drying, rabbits.', play: 'First yard from the west, washing lines overhead.', light: 'sun', props: [[shed(-19.2, 12.7, 0), 'wash house with kettle'], [trough(-16.9, 16.3, 0), 'washing trough'], [hutch(-14.7, 15.9, H), 'rabbit hutch, door open'], [barrel(-21.9, 11.9), 'rain barrel']] },
  { name: 'Küferhof', who: 'cooper', was: 'Staves dry for two years before they become barrels.', play: 'Middle yard, tall stave towers, ramp up into the workshop.', light: 'sun, long shadows of the towers', props: [[barrels(-12.4, 12.3, 0), 'finished barrels, stacked'], [stavetower(-11.6, 15.7), 'staves, drying'], [stavetower(-7.2, 16.2), 'staves, drying'], [cart(-6.95, 12.4, 0.08), 'cart of the cooper']] },
  { name: 'Mühlhof', who: 'miller', was: 'Oak bark comes in, ground bark goes to the tannery.', play: 'Where lane, water stairs and yards meet.', light: 'sun', props: [[cart(0.9, 13, 0.25), 'cart with bark'], [sacks(3.3, 16.2, H), 'ground bark'], [millstone(-0.7, 16.4, 0.3), 'worn millstone']] },
  { name: 'Gerberhof', who: 'tanners', was: 'Hides were rinsed in the ditch, then hung under the drying roof.', play: 'Yard at the outer stairs; frames hide, but do not stop bullets for long.', light: 'sun, shade below the roof', props: [[vat(12, 15.9), 'lime vat'], [frame(17.8, 14.6, H - 0.1), 'hide in a frame'], [frame(20.2, 13.4, 0.08), 'hide in a frame'], [hides(20.6, 15.8, 0), 'rinsed hides'], [barrel(11.3, 12), 'lime barrel'], [beam(15.7, 16.3, 0.05), 'beam for scraping']] },
  { name: 'Graben', who: 'mill and tannery', was: 'Drove the wheel of the bark mill, rinsed the hides.', play: 'Lowest way, safe from the houses, but only three ways out. Buttresses and the wheel cut it into pieces.', light: 'shade at the wall, sun on the north side', props: [[wheel(7.5, 18.3, 0), 'wheel of the bark mill, stands still'], [boat(-8.9, 19.7, 0.16), 'flat boat of the ditch keeper, aground'], [raft(14.7, 18.62, 0), 'washing raft of the tanners, aground'], [buttress(-13.6, 20.9, 0), 'holds the back wall'], [buttress(-1.6, 20.9, 0), 'holds the back wall'], [buttress(12, 20.9, 0), 'holds the back wall'], [rake(18.9, 20.2, 0), 'grating that kept wood off the wheel'], [boulder(2.6, 19.4, 0.5), 'stones of the broken weir board']] },
];
const props = places.flatMap((p) => p.props.map(([q, why]) => Object.assign(q, { place: p.name, why })));

// ---- Ground: areas do not overlap. steps: drawn as stairs, walked as a slope ----
const A = (x0, x1, z0, z1, y, mat, kind = 'land', more = {}) => ({ x0, x1, z0, z1, y, mat, kind, ...more }), down = (axis, y2) => ({ axis, y2 });
const areas = [
  A(-30, 30, -22, -14.5, 0, 'cobble', 'street'),
  ...[[-30, -23], [23, 30]].flatMap(([a, b]) => [A(a, b, -14.5, 6, 0, 'cobble', 'street'), A(a, b, 6, 11.25, 0, 'cobble', 'street', down('z', LOW)), A(a, b, 11.25, 22, LOW, 'cobble', 'street')]),
  A(-23, 23, -14.5, 6, 0, 'paving'), A(-23, -5.2, 6, 11.25, 0, 'paving'), A(-5.2, -1.6, 6, 11.25, 0, 'cobble', 'land', down('z', LOW)), A(-1.6, 23, 6, 11.25, 0, 'paving'),
  // Yards, with the barrel ramp of the cooper and the loading ramp of the tannery
  A(-23, -10.6, 11.25, 13.45, LOW, 'earth'), A(-10.6, -8.4, 11.25, 13.45, 0, 'cobble', 'land', down('z', LOW)), A(-8.4, 13, 11.25, 13.45, LOW, 'earth'), A(13, 15.2, 11.25, 13.45, 0, 'cobble', 'land', down('z', LOW)), A(15.2, 23, 11.25, 13.45, LOW, 'earth'),
  A(-23, 23, 13.45, 14.4, LOW, 'earth'), A(-23, -4.6, 14.4, 17.6, LOW, 'earth'), A(-4.6, -2, 14.4, 17.6, LOW, 'fieldstone', 'basin', { ...down('z', BED), steps: true, name: 'Wassertreppe' }), A(-2, 23, 14.4, 17.6, LOW, 'earth'),
  // The ditch: horse ramp (carts and horses were led into the water), bed, tanners' steps
  A(-23, -17.6, 17.6, 21.4, LOW, 'cobble', 'basin', { ...down('x', BED), name: 'Pferdeschwemme' }), A(-17.6, 19.8, 17.6, 21.4, BED, 'silt', 'basin'), A(19.8, 23, 17.6, 18.9, BED, 'fieldstone', 'basin', { ...down('x', LOW), steps: true, name: 'Gerbertreppe' }), A(19.8, 23, 18.9, 21.4, BED, 'silt', 'basin'), A(-23, 23, 21.4, 22, BED, 'silt'),
];

// Washing and cables between the houses. All of it hangs above 2.2 m: it moves in the wind, but never hides anybody.
const lines = [
  { kind: 'laundry', from: [-21.5, 5.2, 2.2], to: [-20.4, 5, 5.9], why: 'inn to rented house' }, { kind: 'laundry', from: [-12.4, 5.4, 2.2], to: [-13.2, 5.1, 5.9], why: 'inn to cooper' }, { kind: 'laundry', from: [-22.6, 2.7, 14.2], to: [-14.4, 2.7, 12.2], why: 'washing yard' }, { kind: 'laundry', from: [-22.6, 2.8, 17], to: [-14.4, 2.6, 15.2], why: 'washing yard' },
  { kind: 'laundry', from: [13.2, 5.6, -8.9], to: [13.6, 5.4, -5.2], why: 'dyer: cloth in blue and white' }, { kind: 'laundry', from: [16.6, 5.8, -8.9], to: [17, 5.5, -5.2], why: 'dyer: cloth in blue and white' }, { kind: 'laundry', from: [-16.6, 5.6, -19.7], to: [-16, 5.6, -14.7], why: 'pharmacy to inn' },
  { kind: 'pennants', from: [-8.8, 5.2, -4], to: [9.8, 5.4, -1], why: 'market day' }, { kind: 'pennants', from: [-4, 5.4, -8.3], to: [3.6, 5.2, 5.8], why: 'market day' },
];

export const layout = makeLayout({
  id: 'gerbergasse', name: 'GERBERGASSE', zone: 'Brunnenplatz', bounds, bottom: BED, top: 8, zones, perimeter, buildings: { gasthaus, gerberei, sattlerei, boettcherei, bogenhaus, trockendach }, blocks, kinds, places, props, lines,
  safe: [-26.5, 0.6, 18.4], play: { near: 14, ideal: 26, most: 10 }, ground: { areas },
  lamps: [
    { kind: 'post', x: -6.4, y: 4.2, z: -7.9 }, { kind: 'post', x: 9.45, y: 4.2, z: 5.7 }, { kind: 'wall', x: -15.6, y: 3.7, z: -14.9 }, { kind: 'wall', x: 11.4, y: 3.7, z: -15.6 }, { kind: 'wall', x: -23.4, y: 3.7, z: 3.2 }, { kind: 'wall', x: 23.4, y: 3.7, z: -6.2 },
    { kind: 'hanging', x: 0, y: 3, z: -11.6, intensity: 9, range: 9 }, // under the arch
    { kind: 'ceiling', x: -20, y: 2.9, z: -10.4, intensity: 12, range: 12 }, { kind: 'ceiling', x: -12.8, y: 2.9, z: -10.4, intensity: 11, range: 11 }, { kind: 'ceiling', x: -15.6, y: 2.9, z: -2.4, intensity: 12, range: 13 },
    { kind: 'ceiling', x: 4, y: 2.8, z: -11, intensity: 9, range: 9 }, { kind: 'ceiling', x: -10, y: 2.9, z: 8.6, intensity: 9, range: 10 }, { kind: 'ceiling', x: 14.4, y: 3, z: -2, intensity: 12, range: 12 }, { kind: 'ceiling', x: 16.6, y: 3, z: 7.4, intensity: 10, range: 12 },
  ],
  // Nobody climbs over the houses: [x, y, z, w, h, d] from the base centre, felt by bodies only.
  clips: [[7.5, 5.4, 15.8, 6.6, 8, 4], [19.3, 2.3, 14.4, 6.4, 8, 4.6], ...blocks.filter((b) => b.h < 6.6 || b.x1 - b.x0 < 2.2 || b.z1 - b.z0 < 2.6).map((b) => [(b.x0 + b.x1) / 2, b.h, (b.z0 + b.z1) / 2, b.x1 - b.x0, 8, b.z1 - b.z0])],
  lanes: {
    gasse: [[-27, -17], [-23.4, -16.8], [-15.6, -15.9], [-10.4, -15.9], [-9.1, -16.6], [-8.6, -18.4], [-3.6, -18.8], [-1.6, -16], [4.6, -16], [7, -16.8], [12.2, -17], [13.2, -19.9], [20.8, -20], [21.2, -17], [23.4, -15.8], [24.4, -14.9], [26.6, -14.4]],
    platz: [[-26, -3.4], [-24.8, -4.4], [-24.6, -8.8], [-21.9, -8.8], [-20.4, -7.6], [-20, -6], [-19.6, -5.4], [-18.6, -4], [-15, -3.4], [-10, -2.7], [-6, -2.6], [-3.6, 2], [2, 2.4], [4, 1], [11, 1.3], [16, 1.2], [19, 0], [22.4, -0.8], [24.6, -0.8]],
    hof: [[-26, 14], [-25, 15.8], [-21.4, 15.6], [-17, 14.6], [-15.4, 13.4], [-13.4, 13.5], [-10, 14], [-6, 13.7], [-1.2, 13.7], [-0.6, 14.6], [2, 14.8], [3.8, 12.6], [11, 13.2], [13.4, 14.1], [16.6, 14.4], [17.2, 16.2], [19, 16], [19.2, 14.8], [22, 14.6], [22.4, 15.9], [24.8, 15.8]],
    graben: [[-25, 19.4], [-18, 19.4], [-13, 18.4], [-6, 18.35], [0, 19], [1, 20.95], [4.6, 20.95], [10.6, 19.8], [14, 19.9], [17.6, 19.7], [18.4, 18.45], [20, 18.38], [24.6, 18.3]],
  },
  // Closed ways that tools/maps/gerbergasse/walk.mjs measures: the first goes around the centre and must take less than 15 s at a run.
  loops: {
    mitte: [[0, 3.6], [-4.6, -1.4], [0, -5], [6.6, -5], [6.8, 0.4]], markt: [[0, -7.4], [0, -16], [3.6, -15.6], [4, -9.6], [7.4, -9.6], [8.4, -6.8]],
    wasser: [[-3.4, 5], [-3.4, 13.4], [-9.5, 14], [-9.5, 8.6], [-7.2, 5]], wirtshaus: [[-7.6, 4], [-13.8, 4], [-13.8, 0.6], [-10.4, -2.7], [-7.4, -2.7]], gerber: [[8, 1.3], [17.4, 1], [19.2, -7], [11, -7.4], [7.6, -4]],
  },
  goals: { fountain: [-3.4, 0, -1.4], inn: [-20, 0, -10], kitchen: [-11, 0, -8.4], hall: [-15, 0, -3], saddler: [8, 0, -10.4], cooper: [-9.4, 0, 8.4], tannery: [17.4, 0, -1], loft: [12, 3.6, 0], loftSouth: [19, 3.6, 5.6], landing: [23.9, 3.6, 3.4], arch: [0, 0, -12], washyard: [-17, LOW, 14.4], tanyard: [13.6, LOW, 14.8], ditch: [-5, BED, 19.4], ditchEast: [16.6, BED, 20.4], east: [26.6, 0, -13] },
  surfaces: [['street', -26, 3, -18.4, 'concrete'], ['yard', -21, 2, 14.4, 'dirt'], ['inn floor', -14, 3, -3.6, 'wood'], ['loft', 12, 6, 0, 'wood'], ['fountain', 1.8, 3, -1.4, 'concrete'], ['van', -19, 5, -18.4, 'metal'], ['ditch', -5, 1, 19.6, 'dirt'], ['stall', 3.3, 3, -5.4, 'wood']],
  spawns: {
    player: [[-27, 19.2, -0.55], [27, -17.8, 2.2], [-27.2, -17.8, -1.7], [27.2, 19.4, 0.6]],
    // Doors, corners and backs of houses, in every lane and at every level.
    enemy: [
      [27.2, -11.6], [23.9, -8, 1.57], [21.2, -18.2, 1.6], [6.6, -17, 1.4], [-8.4, -19.4, 1.2], // street and east
      [20.2, -6.6, 1.57], [21.6, -0.6, 1.57], [21.4, 5.4, 0.8], [11.4, 1, 1.57, 3.6], [8.1, -10.8, 0.4], // alley, tannery, loft, saddler
      [-11.2, -13, 3.1], [-10.2, 1.2, 0.6], [-13.8, 4.2, -1.57], [-6.4, 7.6, 0], // kitchen, hall, alley, cooper
      [27.2, 10.4, 0.4], [21.4, 12, 1.6], [11.6, 13.4, 1.57], [2.4, 11.9, 1.57], [-8.7, 16.6, 0], [13.4, 20.8, -1.57], [-0.4, 20.8, -1.57], // east, yards, ditch
      [-22, -9.2, -1.57], [-19.1, -8.6, 0.8],
    ],
  },
  rules: { sight: 46, share: 0.01, cover: 6.5, meet: [3, 9] },
  views: {
    square: [[-8.2, 1.7, 4.9], [5, 1.8, -4.2]], squareEast: [[9.2, 1.7, -7.6], [-6, 1.4, 3]], street: [[-27.6, 1.7, -17.4], [-4, 2.2, -17.4]], streetEast: [[24.6, 1.7, -16], [2, 2, -17.6]], arch: [[0.2, 1.7, -17], [0.2, 1.6, 0]],
    westgasse: [[-25.6, 1.4, 16.4], [-26, 1.6, 0]], ostgasse: [[27.4, 1.7, -8], [25, 1.2, 12]], alley: [[-22.4, 1.7, 3.6], [-6, 1.6, 2.6]], tanalley: [[22.6, 1.7, -7.2], [4, 1.8, -5]],
    washyard: [[-22.4, 1.1, 15.8], [-12, 0.8, 13.4]], cooperyard: [[-13.4, 1.1, 14.6], [2, 0.6, 14.8]], tanyard: [[11.2, 1.1, 14.9], [23, 0.8, 14.4]], ditch: [[-16.8, -0.2, 18.6], [6, -0.3, 19.8]], ditchEast: [[18.2, -0.2, 20.7], [4, 0, 18.6]],
    taproom: [[-22, 1.7, -7.4], [-18, 1.2, -13]], hall: [[-10, 1.7, 1], [-20, 1.2, -5]], kitchen: [[-15.4, 1.7, -7.2], [-10, 1.1, -12.4]], saddler: [[9.4, 1.7, -8.8], [5.4, 1.2, -13]], cooper: [[-5.9, 1.7, 6.8], [-13.6, 1, 9.8]], tannery: [[22.2, 1.7, -0.4], [11, 1.2, -1.4]], loft: [[21.8, 5.2, 10], [9, 4.4, -2]], loftView: [[10.45, 5.3, -0.2], [-3, 0.6, -0.9]],
    over: [[0, 52, 34], [0, 0, 1]],
  },
});
