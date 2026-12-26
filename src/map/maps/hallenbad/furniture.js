// Everything that stands in the Hallenbad. kinds: [length, height, depth, material, 'round'?]. The reason stands behind each kind.
import { item } from '../shared/data.js';
export const GALLERY = 3.4;
export const kinds = {
  // The bath as it was used
  startblock: [0.6, 0.75, 0.6, 'tileWhite'],        // four lanes, blocks at the deep end; the outer two were taken off for the ramps
  warmbench: [3, 0.48, 0.5, 'tileTeal'],            // tiled and heated, along the long walls
  planter: [1.5, 0.95, 1.5, 'tileTeal'],            // built in, dead palms
  reel: [2.6, 1.3, 1, 'paintWhite'],                // wagon with the lane ropes
  coverreel: [2.6, 1.25, 1, 'paintGrey'],           // bubble foil that kept the water warm, rolled up
  highchair: [1.3, 2.4, 1.3, 'paintWhite'],         // lifeguard, with a box for rescue gear below
  counter: [2.2, 1.15, 1.3, 'paintOchre'],          // tickets
  turnstile: [0.8, 1.05, 0.5, 'steel'],
  vending: [1, 1.9, 0.8, 'paintRed'],
  lockers: [2.4, 1.9, 0.5, 'paintTeal'],
  cabins: [3, 2.05, 1, 'paintWhite'],               // three single cabins
  dryers: [2.4, 1.1, 0.45, 'tileWhite'],            // shelf with mirrors and hair dryers
  bench: [2, 0.45, 0.4, 'wood'],
  desk: [1.8, 0.78, 0.7, 'wood'], couch: [1.9, 0.8, 0.7, 'plaster'], cabinet: [1.2, 1.9, 0.5, 'paintWhite'],
  booth: [2.4, 2.2, 2, 'plasterTeal'],               // time keeping
  chairs: [1.2, 1.1, 0.6, 'paintGrey'],                 // stacked folding chairs
  // Plant
  filter: [1.7, 2.4, 1.7, 'paintGrey', 'round'], pumps: [2, 1.1, 0.9, 'paintOchre'], exchanger: [1.5, 2.1, 1.5, 'paintGrey', 'round'], dosing: [1.1, 1.6, 1.1, 'paintWhite', 'round'],
  workbench: [2.4, 0.95, 0.7, 'wood'], shelf: [2, 1.9, 0.6, 'steel'],
  // The building site
  scaffold: [2.6, 3.4, 1.5, 'paintOchre'],               // rolling tower up to the leak in the roof; the lower two storeys are wrapped in sheeting
  tilepallet: [1.2, 1.1, 0.8, 'tileWhite'], cement: [1.2, 0.85, 0.8, 'concrete'], bigbag: [0.95, 1.05, 0.95, 'plaster'], // new tiles, mortar, broken tiles
  insulation: [1.2, 2, 1.2, 'plaster'],             // boards for the roof, still wrapped
  mixer: [1.3, 1.1, 0.8, 'rust'],
};
const m = Object.fromEntries(Object.keys(kinds).map((k) => [k, item('props', k)])), Q = Math.PI / 2;
const twin = (p) => [p, { ...p, x: -p.x, rot: -p.rot }], up = { y: GALLERY };
export const props = [
  // Basin: material went down the timber ramp in the north east and was stacked where the tilers had to start, in the shallow end. Rubble waits at the ramp.
  m.scaffold(0.2, 0, Q), m.tilepallet(-3.6, -2, 0.06), m.tilepallet(-3.4, 2.1, Q), m.cement(-0.9, 3.4, 0), m.bigbag(4.9, 1.75, 0.15), m.bigbag(4.8, -1.75, -0.1), m.bigbag(5.7, 0.2, 0.12), m.bigbag(6.75, 0.35, -0.08),
  m.startblock(8.85, -1), m.startblock(8.85, 1),
  // North deck, under the gallery. Benches on the wall between the doors.
  ...[-9.6, -2.6, 2.6, 9.6].flatMap((x) => [m.warmbench(x, -7.46), m.warmbench(x, 7.46)]),
  m.reel(-2.75, -5.75, 0), m.insulation(1.9, -5.85, 0), m.tilepallet(8.3, -5.4, Q), m.cement(9.9, -5.6, 0), m.mixer(5.9, -5.6, 0.3),
  // South deck
  m.highchair(-2.2, 5.9), m.coverreel(3.4, 5.75, 0), m.tilepallet(-8.6, 5.6, 0),
  // Ends of the hall
  m.planter(-10.7, -2.6), m.planter(-10.7, 1.6), m.planter(10.9, 2.7), m.planter(10.9, -1.5), m.planter(10.9, 6.1),
  // Entrance: the cashier sits between the turnstiles and the door to the hall and sees both
  m.counter(-14, 0.1, Q), m.turnstile(-15.75, -1.45), m.turnstile(-13.68, -1.45), m.vending(-13.68, 2.4, Q), m.planter(-15.4, 5.7), m.tilepallet(-15.6, -3.5, Q),
  // Changing rooms: lockers for classes in the west, cabins in the east
  m.lockers(-17.45, -10, Q), m.lockers(-12.4, -11.46), m.lockers(-7.3, -11.46), m.bench(-6.9, -10.6), m.lockers(-3.1, -8.53), m.bench(-12.2, -8.5), m.cabins(2.7, -8.78), m.cabins(7.4, -11.22), m.dryers(12.4, -11.49), m.bench(12.2, -8.5), m.lockers(17.45, -10, Q),
  // Supervisor and first aid
  m.desk(13.64, 2, Q), m.couch(15.7, 4.1), m.cabinet(14.6, 7.46),
  // Plant corridor. West: store and workshop. Middle: filters and pumps. East: heat and chlorine.
  m.shelf(-17.4, 10.7, Q), m.workbench(-12.8, 11.35), m.cement(-11.6, 8.7), ...[-3.6, -1.6, 0.4].map((x) => m.filter(x, 10.85)), m.pumps(3.7, 8.75), m.exchanger(12.1, 9.1), m.dosing(17.1, 11.1), m.tilepallet(14.1, 11.3, 0),
  // Gallery
  m.booth(0, -9.05, 0, up), ...twin(m.chairs(6.4, -8.45, 0, up)), ...twin(m.chairs(14.6, -8.7, 0, up)),
];
