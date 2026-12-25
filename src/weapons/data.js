// Weapon data. Pure data and small pure functions, no three.js: also imported by headless tests in node.
// Units: seconds, metres, degrees, damage against 100 health.
//  falloff      [[distance, multiplier], ...] linear between points
//  spread       degrees (cone half angle): hip, ads, move (added at full walk), air, bloom (added per shot), bloomMax, recover (per second)
//  recoil       pitch/yaw degrees per shot, ads multiplier, pattern = [[yaw,pitch] multipliers] by shot index, last entries repeat
//  reload       tactical/empty seconds, commit = share of the time at which the ammo counts; or shells:{start,each,end,endEmpty}
//  cycle        pump or bolt time after a shot, 0 for self-loading; action 'pump' | 'bolt' names its phases
//  view         camera space: hip position and rotation (radians), fov (vertical, viewmodel), adsFov, zoom (world fov factor), zoomSens
//  nodes        fallback node positions in model space when the GLB does not have them
const nodes = (o) => ({ muzzle: [0, 0.075, -0.6], ejection: [0.03, 0.08, -0.1], hand_r: [0, 0, 0], hand_l: [0, 0.03, -0.3], aim: [0, 0.145, 0.1], magazine: [0, 0.02, -0.12], bolt: [0, 0.08, -0.06], trigger: [0, 0.035, -0.045], ...o });
const view = (o) => ({ hip: [0.105, -0.155, -0.31], rot: [0, 0.03, 0], fov: 52, adsFov: 42, zoom: 0.8, zoomSens: 0.8, ...o });

export const WEAPONS = {
  falk7: { name: 'Falk 7', class: 'Sturmgewehr', slot: 'primary', mode: 'auto', rpm: 760, damage: 27, head: 1.5, limb: 0.9, pellets: 1, falloff: [[0, 1], [28, 1], [48, 0.78], [90, 0.66]], penetration: 0.22,
    mag: 30, chamber: 1, reserve: 150, adsTime: 0.24, sprintOut: 0.2, raise: 0.5, lower: 0.28, mobility: 1, cycle: 0,
    spread: { hip: 2.2, ads: 0.05, move: 1.3, air: 3, bloom: 0.22, bloomMax: 1.8, recover: 7 }, recoil: { pitch: 0.42, yaw: 0.14, ads: 0.85, pattern: [[0, 1.2], [0.2, 1], [0.5, 1], [0.2, 0.9], [-0.5, 0.8], [-0.8, 0.7], [0.6, 0.7]] },
    reload: { tactical: 1.95, empty: 2.55, commit: 0.7 }, tracerEvery: 2, flash: 'rifle', view: view(), nodes: nodes(), shape: { barrel: 0.36, body: [0.05, 0.075, 0.34], stock: 0.24, mag: [0.026, 0.17, 0.062], guard: 0.28 },
    attachments: ['kompensator', 'schalldaempfer', 'langlauf', 'vordergriff', 'schnellmagazin'] },
  wespe9: { name: 'Wespe 9', class: 'Maschinenpistole', slot: 'primary', mode: 'auto', rpm: 930, damage: 23, head: 1.4, limb: 0.9, pellets: 1, falloff: [[0, 1], [12, 1], [24, 0.74], [45, 0.55]], penetration: 0.1,
    mag: 32, chamber: 1, reserve: 192, adsTime: 0.19, sprintOut: 0.14, raise: 0.4, lower: 0.22, mobility: 1.06, cycle: 0,
    spread: { hip: 1.7, ads: 0.1, move: 0.8, air: 2.2, bloom: 0.14, bloomMax: 1.4, recover: 8 }, recoil: { pitch: 0.31, yaw: 0.17, ads: 0.9, pattern: [[0, 1.1], [-0.3, 1], [-0.6, 0.9], [0.4, 0.9], [0.8, 0.8]] },
    reload: { tactical: 1.7, empty: 2.2, commit: 0.68 }, tracerEvery: 3, flash: 'smg', view: view({ hip: [0.1, -0.15, -0.28], zoom: 0.84 }), nodes: nodes({ muzzle: [0, 0.07, -0.36], hand_l: [0, 0.03, -0.21], aim: [0, 0.135, 0.09], magazine: [0, 0.0, -0.14] }), shape: { barrel: 0.14, body: [0.044, 0.07, 0.26], stock: 0.18, mag: [0.022, 0.19, 0.034], guard: 0.14 },
    attachments: ['kompensator', 'schalldaempfer', 'kurzlauf', 'laser', 'grossmagazin'] },
  brecher12: { name: 'Brecher 12', class: 'Schrotflinte', slot: 'primary', mode: 'semi', rpm: 78, damage: 17, head: 1.2, limb: 0.9, pellets: 9, falloff: [[0, 1], [8, 1], [16, 0.55], [30, 0.2]], penetration: 0.05,
    mag: 7, chamber: 0, reserve: 35, adsTime: 0.24, sprintOut: 0.2, raise: 0.5, lower: 0.28, mobility: 0.98, cycle: 0.52, action: 'pump',
    spread: { hip: 3.4, ads: 2.3, move: 0.5, air: 1, bloom: 0, bloomMax: 0, recover: 5, choke: true }, recoil: { pitch: 2.6, yaw: 0.5, ads: 0.85, pattern: [[0.4, 1]] },
    reload: { shells: { start: 0.42, each: 0.5, end: 0.35, endEmpty: 0.72 }, commit: 0.6 }, tracerEvery: 0, flash: 'shotgun', view: view({ hip: [0.11, -0.165, -0.32] }), nodes: nodes({ muzzle: [0, 0.075, -0.68], hand_l: [0, 0.035, -0.38], aim: [0, 0.125, 0.12] }), shape: { barrel: 0.46, body: [0.046, 0.075, 0.26], stock: 0.28, mag: null, guard: 0.2 },
    attachments: ['choke', 'schalldaempfer', 'kurzlauf', 'laser', 'roehre'] },
  lanze338: { name: 'Lanze 338', class: 'Scharfschützengewehr', slot: 'primary', mode: 'semi', rpm: 50, damage: 110, head: 2, limb: 0.8, pellets: 1, falloff: [[0, 1], [80, 1], [150, 0.9]], penetration: 0.6,
    mag: 5, chamber: 1, reserve: 30, adsTime: 0.38, sprintOut: 0.28, raise: 0.75, lower: 0.4, mobility: 0.92, cycle: 0.95, action: 'bolt',
    spread: { hip: 5, ads: 0, move: 2, air: 6, bloom: 0, bloomMax: 0, recover: 5 }, recoil: { pitch: 3.2, yaw: 0.4, ads: 1, pattern: [[0.5, 1]] },
    reload: { tactical: 2.6, empty: 3.5, commit: 0.66 }, tracerEvery: 1, flash: 'sniper', view: view({ hip: [0.115, -0.17, -0.34], zoom: 0.24, zoomSens: 0.3, adsFov: 30 }), nodes: nodes({ muzzle: [0, 0.075, -0.88], hand_l: [0, 0.025, -0.34], aim: [0, 0.16, 0.13] }), shape: { barrel: 0.62, body: [0.05, 0.075, 0.36], stock: 0.32, mag: [0.03, 0.08, 0.1], guard: 0.3, scope: true },
    attachments: ['muendungsbremse', 'schalldaempfer', 'langlauf', 'zweibein', 'schnellmagazin'] },
  amboss6: { name: 'Amboss 6', class: 'Maschinengewehr', slot: 'primary', mode: 'auto', rpm: 660, damage: 31, head: 1.4, limb: 0.95, pellets: 1, falloff: [[0, 1], [40, 1], [80, 0.8]], penetration: 0.35,
    mag: 100, chamber: 0, reserve: 200, adsTime: 0.42, sprintOut: 0.32, raise: 0.85, lower: 0.45, mobility: 0.86, cycle: 0,
    spread: { hip: 3.2, ads: 0.08, move: 1.8, air: 4, bloom: 0.16, bloomMax: 2, recover: 5 }, recoil: { pitch: 0.4, yaw: 0.2, ads: 0.85, pattern: [[0, 1.3], [0.3, 1], [-0.4, 0.9], [0.6, 0.8], [-0.6, 0.8]] },
    reload: { tactical: 4.4, empty: 5.1, commit: 0.74 }, tracerEvery: 2, flash: 'lmg', view: view({ hip: [0.12, -0.18, -0.33] }), nodes: nodes({ muzzle: [0, 0.075, -0.74], hand_l: [0, 0.02, -0.33], aim: [0, 0.165, 0.11], magazine: [-0.05, 0, -0.14] }), shape: { barrel: 0.48, body: [0.062, 0.095, 0.4], stock: 0.24, mag: [0.09, 0.12, 0.14], guard: 0.26 },
    attachments: ['muendungsbremse', 'langlauf', 'zweibein', 'vordergriff', 'schnellmagazin'] },
  dorn45: { name: 'Dorn 45', class: 'Pistole', slot: 'secondary', mode: 'semi', rpm: 420, damage: 34, head: 1.6, limb: 0.9, pellets: 1, falloff: [[0, 1], [14, 1], [28, 0.72], [50, 0.5]], penetration: 0.08,
    mag: 12, chamber: 1, reserve: 60, adsTime: 0.16, sprintOut: 0.12, raise: 0.32, lower: 0.18, mobility: 1.08, cycle: 0,
    spread: { hip: 1.8, ads: 0.1, move: 0.7, air: 2, bloom: 0.35, bloomMax: 1.6, recover: 6 }, recoil: { pitch: 0.9, yaw: 0.25, ads: 0.9, pattern: [[0.3, 1], [-0.3, 1]] },
    reload: { tactical: 1.45, empty: 1.8, commit: 0.66 }, tracerEvery: 3, flash: 'pistol', view: view({ hip: [0.085, -0.14, -0.36], zoom: 0.87 }), nodes: nodes({ muzzle: [0, 0.062, -0.16], ejection: [0.014, 0.068, -0.05], hand_l: [-0.02, -0.02, -0.01], aim: [0, 0.088, 0.3], magazine: [0, -0.03, 0], bolt: [0, 0.062, -0.06], trigger: [0, 0.03, -0.04] }), shape: { pistol: true, barrel: 0.02, body: [0.028, 0.034, 0.19], stock: 0, mag: [0.022, 0.1, 0.03], guard: 0 },
    attachments: ['kompensator', 'schalldaempfer', 'laser', 'leichtabzug', 'grossmagazin'] },
};

// mul/add address stats by path. Every attachment must cost something. A GLB node "att_<id>" is shown while equipped.
export const ATTACHMENTS = {
  kompensator: { name: 'Kompensator', kind: 'muzzle', mul: { 'recoil.pitch': 0.84, adsTime: 1.05 } },
  muendungsbremse: { name: 'Mündungsbremse', kind: 'muzzle', mul: { 'recoil.pitch': 0.8, 'recoil.yaw': 0.85, adsTime: 1.08 } },
  schalldaempfer: { name: 'Schalldämpfer', kind: 'muzzle', mul: { range: 0.88, adsTime: 1.06 }, set: { suppressed: true } },
  choke: { name: 'Choke', kind: 'muzzle', mul: { 'spread.hip': 0.8, 'spread.ads': 0.78, sprintOut: 1.12 } },
  langlauf: { name: 'Langlauf', kind: 'barrel', mul: { range: 1.2, adsTime: 1.08, mobility: 0.98 } },
  kurzlauf: { name: 'Kurzlauf', kind: 'barrel', mul: { range: 0.82, adsTime: 0.9, mobility: 1.02 } },
  vordergriff: { name: 'Vordergriff', kind: 'under', mul: { 'recoil.yaw': 0.75, sprintOut: 1.08 } },
  zweibein: { name: 'Zweibein', kind: 'under', mul: { 'recoil.pitch': 0.82, mobility: 0.96 } },
  laser: { name: 'Laser', kind: 'under', mul: { 'spread.hip': 0.75, 'recoil.pitch': 1.06 } },
  schnellmagazin: { name: 'Schnellmagazin', kind: 'magazine', mul: { 'reload.tactical': 0.82, 'reload.empty': 0.82, reserve: 0.8 } },
  grossmagazin: { name: 'Großmagazin', kind: 'magazine', mul: { mag: 1.4, 'reload.tactical': 1.12, 'reload.empty': 1.12, mobility: 0.98 } },
  roehre: { name: 'Lange Röhre', kind: 'magazine', add: { mag: 2 }, mul: { adsTime: 1.08 } },
  leichtabzug: { name: 'Leichtabzug', kind: 'trigger', mul: { rpm: 1.15, 'recoil.pitch': 1.1 } },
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
/** Final numbers of a weapon with its attachments (one per kind, only those the weapon lists). */
export function resolveStats(id, attachments = []) {
  const s = copy(WEAPONS[id]); s.id = id; s.suppressed = false; s.equipped = []; const kinds = new Set(); let range = 1;
  for (const a of attachments) {
    const d = ATTACHMENTS[a]; if (!d || !s.attachments.includes(a) || kinds.has(d.kind)) continue; kinds.add(d.kind); s.equipped.push(a);
    for (const k in d.mul) { if (k === 'range') range *= d.mul.range; else change(s, k, (v) => v * d.mul[k]); }
    for (const k in d.add) change(s, k, (v) => v + d.add[k]); Object.assign(s, d.set);
  }
  s.mag = Math.round(s.mag); s.reserve = Math.round(s.reserve); s.falloff = s.falloff.map(([d, m]) => [d * range, m]); s.interval = 60 / s.rpm; return s;
}
