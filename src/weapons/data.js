// Weapon data. Pure data and small pure functions, no three.js: also imported by headless tests in node.
// Units: seconds, metres, degrees, damage against 100 health. Attachments: attachments/catalog.js. Rules for models: docs/ARSENAL.md.
//  falloff      [[distance, multiplier], ...] linear between points
//  spread       degrees (cone half angle): hip, ads, move (added at full walk), air, bloom (added per shot), bloomMax, recover (per second)
//  recoil       pitch/yaw degrees per shot, ads multiplier, pattern = [[yaw,pitch] multipliers] by shot index, last entries repeat
//  reload       tactical/empty seconds, commit = share of the time at which the ammo counts; or shells:{start,each,end,endEmpty}
//  cycle        pump or bolt time after a shot, 0 for self-loading; action 'pump' | 'bolt' names its phases; ejects false: cases stay inside
//  big          rounds in the large magazine
//  view         camera space: hip position and rotation (radians), fov (vertical, viewmodel), adsFov, zoom (world fov factor), zoomSens
//  nodes        fallback positions in model space for nodes and sockets (sock_*) the GLB does not have
//  fit          which size of a shared attachment fits: optic 'rail' | 'mini', muzzle 's' | 'm' | 'l', side and under 'rail' | 'mini'
//  irons        'rail' = open sights are the attachment "kimme" on the rail, 'own' = they belong to the weapon model
//  fitted       attachments on it until the player changes something; soldiers carry the same
//  start        the same for the player alone, where it differs: shows that sights and lamps can be switched
import { ATTACHMENTS, KINDS, ALIASES } from './attachments/catalog.js';
export { ATTACHMENTS, CATEGORIES, KINDS, FINISHES } from './attachments/catalog.js';
const AXIS = 0.038; // height of every line of sight above the top of the rail
const nodes = (o) => { // rail: height of the top rail
  const n = { muzzle: [0, 0.075, -0.6], ejection: [0.03, 0.08, -0.1], hand_r: [0, 0, 0], hand_l: [0, 0.03, -0.3], magazine: [0, 0.02, -0.12], bolt: [0, 0.08, -0.06], trigger: [0, 0.035, -0.045], butt: [0, 0.05, 0.3], rail: 0.1165, ...o }, y = n.rail, z = n.muzzle[2];
  return { aim: [0, y + AXIS, 0.1], sock_optic: [0, y, -0.06], sock_rear: [0, y, 0.055], sock_front: [0, y, z * 0.7], sock_canted: [0, y, -0.15], sock_muzzle: n.muzzle, sock_barrel: [0, n.muzzle[1], z * 0.4], sock_under: [0, 0.045, z * 0.5], sock_side: [0.026, n.muzzle[1], z * 0.6], sock_mag: n.magazine, sock_stock: [0, 0.075, 0.13], sock_grip: [0, 0, 0], ...n };
};
const view = (o) => ({ hip: [0.105, -0.155, -0.31], rot: [0, 0.03, 0], fov: 52, adsFov: 42, zoom: 0.8, zoomSens: 0.8, ...o });
const RIFLE = { optic: 'rail', muzzle: 'm', side: 'rail', under: 'rail' };

export const WEAPONS = {
  falk7: { name: 'Falk 7', class: 'Sturmgewehr', slot: 'primary', mode: 'auto', rpm: 760, damage: 27, head: 1.5, limb: 0.9, pellets: 1, falloff: [[0, 1], [28, 1], [48, 0.78], [90, 0.66]], penetration: 0.22,
    mag: 30, chamber: 1, reserve: 150, adsTime: 0.24, sprintOut: 0.2, raise: 0.5, lower: 0.28, mobility: 1, cycle: 0,
    spread: { hip: 2.2, ads: 0.05, move: 1.3, air: 3, bloom: 0.22, bloomMax: 1.8, recover: 7 }, recoil: { pitch: 0.42, yaw: 0.14, ads: 0.85, pattern: [[0, 1.2], [0.2, 1], [0.5, 1], [0.2, 0.9], [-0.5, 0.8], [-0.8, 0.7], [0.6, 0.7]] },
    reload: { tactical: 1.95, empty: 2.55, commit: 0.7 }, tracerEvery: 2, flash: 'rifle', view: view(), nodes: nodes(), shape: { barrel: 0.36, body: [0.05, 0.075, 0.34], stock: 0.24, mag: [0.026, 0.17, 0.062], guard: 0.28 },
    big: 40, fit: RIFLE, irons: 'rail', fitted: ['punkt'], start: ['punkt', 'lampe'],
    attachments: ['kimme', 'punkt', 'ring', 'prisma3', 'stufe6', 'schraeg', 'daempfer', 'bremse', 'kompensator', 'kurz', 'lang', 'griff_senkrecht', 'griff_schraeg', 'zweibein', 'laser', 'lampe', 'gross', 'schnell', 'leicht', 'schwer'] },
  wespe9: { name: 'Wespe 9', class: 'Maschinenpistole', slot: 'primary', mode: 'auto', rpm: 930, damage: 23, head: 1.4, limb: 0.9, pellets: 1, falloff: [[0, 1], [12, 1], [24, 0.74], [45, 0.55]], penetration: 0.1,
    mag: 32, chamber: 1, reserve: 192, adsTime: 0.19, sprintOut: 0.14, raise: 0.4, lower: 0.22, mobility: 1.06, cycle: 0,
    spread: { hip: 1.7, ads: 0.1, move: 0.8, air: 2.2, bloom: 0.14, bloomMax: 1.4, recover: 8 }, recoil: { pitch: 0.31, yaw: 0.17, ads: 0.9, pattern: [[0, 1.1], [-0.3, 1], [-0.6, 0.9], [0.4, 0.9], [0.8, 0.8]] },
    reload: { tactical: 1.7, empty: 2.2, commit: 0.68 }, tracerEvery: 3, flash: 'smg', view: view({ hip: [0.1, -0.15, -0.28], zoom: 0.84 }), nodes: nodes({ muzzle: [0, 0.07, -0.36], hand_l: [0, 0.03, -0.21], magazine: [0, 0.0, -0.14], butt: [0, 0.05, 0.24], rail: 0.11, sock_under: [0, 0.04, -0.23], sock_side: [0.024, 0.07, -0.24], sock_front: [0, 0.11, -0.28], sock_stock: [0, 0.072, 0.1] }), shape: { barrel: 0.14, body: [0.044, 0.07, 0.26], stock: 0.18, mag: [0.022, 0.19, 0.034], guard: 0.14 },
    big: 45, fit: { ...RIFLE, muzzle: 's' }, irons: 'own', fitted: ['kimme'],
    attachments: ['kimme', 'punkt', 'ring', 'prisma3', 'daempfer', 'kompensator', 'kurz', 'lang', 'griff_senkrecht', 'griff_schraeg', 'laser', 'lampe', 'gross', 'schnell', 'leicht', 'schwer'] },
  brecher12: { name: 'Brecher 12', class: 'Schrotflinte', slot: 'primary', mode: 'semi', rpm: 78, damage: 17, head: 1.2, limb: 0.9, pellets: 9, falloff: [[0, 1], [8, 1], [16, 0.55], [30, 0.2]], penetration: 0.05,
    mag: 7, chamber: 0, reserve: 35, adsTime: 0.24, sprintOut: 0.2, raise: 0.5, lower: 0.28, mobility: 0.98, cycle: 0.52, action: 'pump',
    spread: { hip: 3.4, ads: 2.3, move: 0.5, air: 1, bloom: 0, bloomMax: 0, recover: 5, choke: true }, recoil: { pitch: 2.6, yaw: 0.5, ads: 0.85, pattern: [[0.4, 1]] },
    reload: { shells: { start: 0.42, each: 0.5, end: 0.35, endEmpty: 0.72 }, commit: 0.6 }, tracerEvery: 0, flash: 'shotgun', view: view({ hip: [0.11, -0.165, -0.32] }), nodes: nodes({ muzzle: [0, 0.075, -0.68], hand_l: [0, 0.035, -0.38], aim: [0, 0.128, 0.12], butt: [0, 0.03, 0.36], sock_barrel: [0, 0.075, -0.16], sock_under: [0, 0.05, -0.38], sock_side: [0.028, 0.06, -0.26] }), shape: { barrel: 0.46, body: [0.046, 0.075, 0.26], stock: 0.28, mag: null, guard: 0.2 },
    big: 9, fit: { ...RIFLE, muzzle: 'l' }, irons: 'own', fitted: ['kimme'],
    attachments: ['kimme', 'punkt', 'ring', 'daempfer', 'bremse', 'kompensator', 'kurz', 'lang', 'griff_senkrecht', 'griff_schraeg', 'laser', 'lampe', 'gross', 'leicht', 'schwer'] },
  lanze338: { name: 'Lanze 338', class: 'Scharfschützengewehr', slot: 'primary', mode: 'semi', rpm: 50, damage: 110, head: 2, limb: 0.8, pellets: 1, falloff: [[0, 1], [80, 1], [150, 0.9]], penetration: 0.6,
    mag: 5, chamber: 1, reserve: 30, adsTime: 0.31, sprintOut: 0.28, raise: 0.75, lower: 0.4, mobility: 0.92, cycle: 0.95, action: 'bolt',
    spread: { hip: 5, ads: 0.02, move: 2, air: 6, bloom: 0, bloomMax: 0, recover: 5 }, recoil: { pitch: 3.2, yaw: 0.4, ads: 1, pattern: [[0.5, 1]] },
    reload: { tactical: 2.6, empty: 3.5, commit: 0.66 }, tracerEvery: 1, flash: 'sniper', view: view({ hip: [0.115, -0.17, -0.34] }), nodes: nodes({ muzzle: [0, 0.075, -0.88], hand_l: [0, 0.025, -0.34], butt: [0, 0.03, 0.4], sock_optic: [0, 0.1165, -0.05], sock_front: [0, 0.1165, -0.5], sock_barrel: [0, 0.075, -0.24], sock_under: [0, 0.045, -0.42], sock_side: [0.028, 0.07, -0.4] }), shape: { barrel: 0.62, body: [0.05, 0.075, 0.36], stock: 0.32, mag: [0.03, 0.08, 0.1], guard: 0.3 },
    big: 8, fit: { ...RIFLE, muzzle: 'l' }, irons: 'rail', fitted: ['fern8', 'zweibein'],
    attachments: ['kimme', 'prisma3', 'stufe6', 'fern8', 'schraeg', 'daempfer', 'bremse', 'kompensator', 'kurz', 'lang', 'zweibein', 'laser', 'gross', 'schnell', 'leicht', 'schwer'] },
  amboss6: { name: 'Amboss 6', class: 'Maschinengewehr', slot: 'primary', mode: 'auto', rpm: 660, damage: 31, head: 1.4, limb: 0.95, pellets: 1, falloff: [[0, 1], [40, 1], [80, 0.8]], penetration: 0.35,
    mag: 100, chamber: 0, reserve: 200, adsTime: 0.42, sprintOut: 0.32, raise: 0.85, lower: 0.45, mobility: 0.86, cycle: 0,
    spread: { hip: 3.2, ads: 0.08, move: 1.8, air: 4, bloom: 0.16, bloomMax: 2, recover: 5 }, recoil: { pitch: 0.4, yaw: 0.2, ads: 0.85, pattern: [[0, 1.3], [0.3, 1], [-0.4, 0.9], [0.6, 0.8], [-0.6, 0.8]] },
    reload: { tactical: 4.4, empty: 5.1, commit: 0.74 }, tracerEvery: 2, flash: 'lmg', view: view({ hip: [0.12, -0.18, -0.33] }), nodes: nodes({ muzzle: [0, 0.075, -0.74], hand_l: [0, 0.02, -0.33], magazine: [-0.05, 0, -0.14], butt: [0, 0.03, 0.4], rail: 0.1265, sock_barrel: [0, 0.075, -0.3], sock_under: [0, 0.035, -0.4], sock_side: [0.034, 0.075, -0.4] }), shape: { barrel: 0.48, body: [0.062, 0.095, 0.4], stock: 0.24, mag: [0.09, 0.12, 0.14], guard: 0.26 },
    big: 150, fit: RIFLE, irons: 'own', fitted: ['kimme', 'zweibein'],
    attachments: ['kimme', 'punkt', 'ring', 'prisma3', 'schraeg', 'daempfer', 'bremse', 'kompensator', 'kurz', 'lang', 'griff_senkrecht', 'griff_schraeg', 'zweibein', 'laser', 'lampe', 'gross', 'schnell', 'leicht', 'schwer'] },
  dorn45: { name: 'Dorn 45', class: 'Pistole', slot: 'secondary', mode: 'semi', rpm: 420, damage: 34, head: 1.6, limb: 0.9, pellets: 1, falloff: [[0, 1], [14, 1], [28, 0.72], [50, 0.5]], penetration: 0.08,
    mag: 12, chamber: 1, reserve: 60, adsTime: 0.16, sprintOut: 0.12, raise: 0.32, lower: 0.18, mobility: 1.08, cycle: 0,
    spread: { hip: 1.8, ads: 0.1, move: 0.7, air: 2, bloom: 0.35, bloomMax: 1.6, recover: 6 }, recoil: { pitch: 0.9, yaw: 0.25, ads: 0.9, pattern: [[0.3, 1], [-0.3, 1]] },
    reload: { tactical: 1.45, empty: 1.8, commit: 0.66 }, tracerEvery: 3, flash: 'pistol', view: view({ hip: [0.085, -0.14, -0.36], zoom: 0.87 }), nodes: nodes({ muzzle: [0, 0.062, -0.16], ejection: [0.014, 0.068, -0.05], hand_l: [-0.02, -0.02, -0.01], aim: [0, 0.088, 0.3], magazine: [0, -0.03, 0], bolt: [0, 0.062, -0.06], trigger: [0, 0.03, -0.04], butt: [0, 0, 0.05], rail: 0.079, sock_optic: [0, 0.079, 0.0], sock_side: [0, 0.032, -0.09], sock_barrel: [0, 0.062, -0.15], sock_under: [0, 0.032, -0.09] }), shape: { pistol: true, barrel: 0.02, body: [0.028, 0.034, 0.19], stock: 0, mag: [0.022, 0.1, 0.03], guard: 0 },
    big: 18, fit: { optic: 'mini', muzzle: 's', side: 'mini', under: 'mini' }, irons: 'own', fitted: ['kimme'],
    attachments: ['kimme', 'punkt', 'daempfer', 'kompensator', 'lang', 'laser', 'lampe', 'gross', 'schnell'] },
  // Hits harder than the Falk 7 and kills one shot sooner up close, but climbs more and is slower to raise.
  keiler762: { name: 'Keiler 762', class: 'Sturmgewehr', slot: 'primary', mode: 'auto', rpm: 580, damage: 34, head: 1.45, limb: 0.88, pellets: 1, falloff: [[0, 1], [26, 1], [46, 0.76], [85, 0.62]], penetration: 0.32,
    mag: 30, chamber: 1, reserve: 120, adsTime: 0.27, sprintOut: 0.23, raise: 0.55, lower: 0.3, mobility: 0.97, cycle: 0,
    spread: { hip: 2.7, ads: 0.09, move: 1.5, air: 3.4, bloom: 0.3, bloomMax: 2.2, recover: 6 }, recoil: { pitch: 0.64, yaw: 0.24, ads: 0.88, pattern: [[0.1, 1.3], [0.4, 1.1], [0.7, 1], [0.3, 0.9], [-0.4, 0.9], [-0.9, 0.8], [0.5, 0.8]] },
    reload: { tactical: 2.25, empty: 2.95, commit: 0.7 }, tracerEvery: 2, flash: 'rifle', view: view(), nodes: nodes({ rail: 0.12, muzzle: [0, 0.075, -0.58], hand_l: [0, 0.035, -0.3], sock_under: [0, 0.04, -0.36] }), shape: { barrel: 0.4, body: [0.046, 0.08, 0.32], stock: 0.24, mag: [0.027, 0.2, 0.07], guard: 0.24 },
    big: 40, fit: RIFLE, irons: 'own', fitted: ['kimme'], start: ['prisma3', 'schraeg', 'laser'],
    attachments: ['kimme', 'punkt', 'ring', 'prisma3', 'schraeg', 'daempfer', 'bremse', 'kompensator', 'kurz', 'lang', 'griff_senkrecht', 'griff_schraeg', 'zweibein', 'laser', 'lampe', 'gross', 'schnell', 'leicht', 'schwer'] },
  // Fast fire and 40 flat-shooting rounds; needs one hit more than the rifles and takes long to reload.
  natter57: { name: 'Natter 57', class: 'Kompaktwaffe', slot: 'primary', mode: 'auto', rpm: 880, damage: 21, head: 1.5, limb: 0.92, pellets: 1, falloff: [[0, 1], [20, 1], [38, 0.8], [65, 0.62]], penetration: 0.24,
    mag: 40, chamber: 1, reserve: 200, adsTime: 0.2, sprintOut: 0.15, raise: 0.42, lower: 0.24, mobility: 1.04, cycle: 0,
    spread: { hip: 1.8, ads: 0.09, move: 0.9, air: 2.3, bloom: 0.13, bloomMax: 1.5, recover: 8 }, recoil: { pitch: 0.27, yaw: 0.16, ads: 0.9, pattern: [[0, 1.1], [0.4, 1], [-0.5, 0.9], [0.6, 0.9], [-0.3, 0.8]] },
    reload: { tactical: 2.3, empty: 2.75, commit: 0.7 }, tracerEvery: 3, flash: 'smg', view: view({ hip: [0.12, -0.185, -0.36], zoom: 0.84 }), nodes: nodes({ muzzle: [0, 0.066, -0.22], ejection: [0, 0.0, 0.16], hand_l: [0, -0.005, -0.1], magazine: [0, 0.112, 0.03], bolt: [0, 0.075, -0.04], trigger: [0, 0.02, -0.05], butt: [0, 0.03, 0.27], rail: 0.145, sock_optic: [0, 0.145, -0.05], sock_front: [0, 0.145, -0.13], sock_rear: [0, 0.145, 0.01], sock_barrel: [0, 0.066, -0.16], sock_side: [0.028, 0.095, -0.12], sock_under: [0, 0.03, -0.17] }), shape: { barrel: 0.05, front: -0.18, body: [0.052, 0.085, 0.44], stock: 0, mag: [0.03, 0.026, 0.27], magFlat: true, guard: 0 },
    big: 50, fit: { ...RIFLE, muzzle: 's' }, irons: 'rail', fitted: ['ring'],
    attachments: ['kimme', 'punkt', 'ring', 'daempfer', 'kompensator', 'kurz', 'lang', 'laser', 'lampe', 'gross', 'schnell'] },
  // Two hits anywhere on the torso up to 70 m, one to the head. Every shot has to be placed.
  marder308: { name: 'Marder 308', class: 'Selbstladegewehr', slot: 'primary', mode: 'semi', rpm: 270, damage: 52, head: 2, limb: 0.9, pellets: 1, falloff: [[0, 1], [70, 0.965], [110, 0.85]], penetration: 0.42,
    mag: 20, chamber: 1, reserve: 100, adsTime: 0.29, sprintOut: 0.25, raise: 0.62, lower: 0.34, mobility: 0.94, cycle: 0,
    spread: { hip: 3.8, ads: 0.03, move: 1.9, air: 5, bloom: 0.7, bloomMax: 2.4, recover: 5 }, recoil: { pitch: 1.5, yaw: 0.3, ads: 0.92, pattern: [[0.3, 1], [-0.3, 1], [0.5, 0.95], [-0.2, 0.95]] },
    reload: { tactical: 2.3, empty: 3, commit: 0.7 }, tracerEvery: 2, flash: 'rifle', view: view({ hip: [0.11, -0.16, -0.33] }), nodes: nodes({ muzzle: [0, 0.075, -0.72], hand_l: [0, 0.03, -0.34], butt: [0, 0.04, 0.34], sock_front: [0, 0.1165, -0.5], sock_under: [0, 0.045, -0.4], sock_side: [0.028, 0.075, -0.42] }), shape: { barrel: 0.5, body: [0.05, 0.078, 0.36], stock: 0.28, mag: [0.028, 0.13, 0.08], guard: 0.36 },
    big: 30, fit: RIFLE, irons: 'rail', fitted: ['prisma3'], start: ['prisma3', 'schraeg', 'lampe'],
    attachments: ['kimme', 'punkt', 'ring', 'prisma3', 'stufe6', 'fern8', 'schraeg', 'daempfer', 'bremse', 'kompensator', 'kurz', 'lang', 'griff_senkrecht', 'griff_schraeg', 'zweibein', 'laser', 'lampe', 'gross', 'schnell', 'leicht', 'schwer'] },
  // Two hits, slow and loud; six rounds, then the cylinder has to be emptied and filled. No silencer: gas leaves at the cylinder.
  hammer44: { name: 'Hammer 44', class: 'Revolver', slot: 'secondary', mode: 'semi', rpm: 165, damage: 56, head: 1.8, limb: 0.9, pellets: 1, falloff: [[0, 1], [20, 1], [36, 0.74], [60, 0.55]], penetration: 0.2,
    mag: 6, chamber: 0, reserve: 36, adsTime: 0.2, sprintOut: 0.16, raise: 0.4, lower: 0.22, mobility: 1.05, cycle: 0, ejects: false,
    spread: { hip: 2.1, ads: 0.08, move: 0.9, air: 2.6, bloom: 0.9, bloomMax: 2.2, recover: 4.5 }, recoil: { pitch: 2.2, yaw: 0.4, ads: 0.9, pattern: [[0.3, 1], [-0.2, 1]] },
    reload: { tactical: 2.55, empty: 2.55, commit: 0.72 }, phases: { tactical: [['open', 0.12], ['eject', 0.28], ['magin', 0.62], ['close', 0.82]], empty: [['open', 0.12], ['eject', 0.28], ['magin', 0.62], ['close', 0.82]] },
    tracerEvery: 1, flash: 'pistol', view: view({ hip: [0.09, -0.14, -0.36], zoom: 0.85 }), nodes: nodes({ muzzle: [0, 0.078, -0.21], ejection: [-0.03, 0.05, -0.02], hand_l: [-0.02, -0.02, -0.01], aim: [0, 0.106, 0.3], magazine: [0, 0.062, -0.045], cylinder: [0, 0.062, -0.045], bolt: [0, 0.09, 0.01], trigger: [0, 0.032, -0.04], butt: [0, 0, 0.05], rail: 0.096, sock_optic: [0, 0.096, -0.03], sock_barrel: [0, 0.078, -0.07], sock_side: [0, 0.052, -0.12], sock_under: [0, 0.052, -0.12] }), shape: { pistol: true, revolver: true, barrel: 0.14, body: [0.03, 0.05, 0.1], stock: 0, mag: null, guard: 0 },
    big: 6, fit: { optic: 'mini', muzzle: 'l', side: 'mini', under: 'mini' }, irons: 'own', fitted: ['kimme'],
    attachments: ['kimme', 'punkt', 'bremse', 'kompensator', 'kurz', 'lang', 'laser', 'lampe'] },
};

export const GRENADES = { frag: { name: 'Splittergranate', count: 2, fuse: 3.6, radius: 7, damage: 145, speed: 17 }, smoke: { name: 'Rauchgranate', count: 1, fuse: 1.8, radius: 6, damage: 0, speed: 16 } };
export const MELEE = { time: 0.62, hitAt: 0.28, range: 2.1, damage: 100 };
export const INSPECT_TIME = 4.2;
export const DEFAULT_LOADOUT = ['falk7', 'dorn45'];

// Default phase marks [name, share of the action]; reload.js can replace them through phases(id, kind).
export const PHASES = {
  tactical: [['magout', 0.24], ['magin', 0.62]], empty: [['magout', 0.18], ['magin', 0.5], ['bolt', 0.78]],
  shellstart: [], shell: [['shell', 0.55]], shellend: [], shellendempty: [['pump', 0.35], ['forward', 0.6]],
  pump: [['pump', 0.25], ['eject', 0.4], ['forward', 0.62]], bolt: [['bolt', 0.22], ['eject', 0.42], ['forward', 0.62]],
};

const copy = (v) => (Array.isArray(v) ? v.map(copy) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, copy(x)])) : v);
function change(o, path, fn) { const keys = path.split('.'), last = keys.pop(); for (const k of keys) { o = o?.[k]; } if (o && typeof o[last] === 'number') o[last] = fn(o[last]); }
// Numbers a weapon folder adds to the table above (src/weapons/arms/<id>/index.js: view, nodes), filled by attachments/registry.js.
export const TUNING = {};
/** Field of view factor for a magnification; settings.fov counts as 90 degrees. */
export const zoomFor = (mag) => Math.atan(1 / mag) / (Math.PI / 4);
/** Every way to aim, in the order of the wheel: the steps of the main sight, then the canted one. */
function sightsOf(s) {
  const out = []; for (const a of s.equipped) { const g = ATTACHMENTS[a].sight; if (g) g.steps.forEach((mag, i) => out.push({ id: a, step: i, mag, tilt: !!g.tilt, zoom: mag > 1 ? zoomFor(mag) : s.view.zoom, zoomSens: g.sens?.[i] ?? s.view.zoomSens, adsFov: g.fov ?? s.view.adsFov })); } return out;
}
/** Switches the aiming numbers of resolved stats to sight number i. */
export function useSight(s, i) { const n = s.sights.length, g = s.sights[((i % n) + n) % n]; s.sight = s.sights.indexOf(g); s.view.zoom = g.zoom; s.view.zoomSens = g.zoomSens; s.view.adsFov = g.adsFov; return g; }
/** Final numbers of a weapon with its attachments (one per kind, only those the weapon lists). Without an optic it has its open sights. */
export function resolveStats(id, attachments = []) {
  const s = copy(WEAPONS[id]), byKind = {}; s.id = id; s.suppressed = false; Object.assign(s.view, TUNING[id]?.view); let range = 1;
  for (const raw of attachments ?? []) { const a = ALIASES[raw] ?? raw, d = ATTACHMENTS[a]; if (d && s.attachments.includes(a)) byKind[d.kind] ??= a; }
  if (!byKind.optic && s.attachments.includes('kimme')) byKind.optic = 'kimme'; s.equipped = KINDS.map((k) => byKind[k]).filter(Boolean);
  for (const a of s.equipped) {
    const d = ATTACHMENTS[a]; for (const k in d.mul) { if (k === 'range') range *= d.mul.range; else change(s, k, (v) => v * d.mul[k]); }
    for (const k in d.add) change(s, k, (v) => v + d.add[k]); if (d.big) s.mag = s.big; Object.assign(s, d.set);
  }
  s.mag = Math.round(s.mag); s.reserve = Math.round(s.reserve); s.falloff = s.falloff.map(([d, m]) => [d * range, m]); s.interval = 60 / s.rpm; s.sights = sightsOf(s); useSight(s, 0); return s;
}
