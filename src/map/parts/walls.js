// Outside walls of the Salzwerk: quarry stone and brick around the works, the brick boiling hall, the rendered office, the pump house of stone with brick edges.
// What is solid stays in base/walls.js; everything that stands proud of a wall below 2.2 m is flatter than 20 cm. The inner faces are plain: rooms bring their own finish.
import { bench } from './steel/materials.js';
import { facing, shell, soldiers, sill, beam, anchor, vent, plate, writing } from './steel/facade.js';
const MAT = { brick: 'sfBrick', brickOld: 'sfStone', plaster: 'sfRender', plasterTeal: 'sfRenderTeal' };
// Window bars belong to the rooms (siedehalle, kontor, pumpenhaus). Until such a part exists, plain bars stand in.
const ROOMS = import.meta.glob(['./siedehalle.js', './kontor.js', './pumpenhaus.js']);

export async function build(ctx, L) {
  const b = bench(ctx, 'walls'), t = writing(ctx), { x0, x1, z0, z1 } = L.bounds, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  L.perimeter.forEach((w, i) => yardWall(b, t, w, i, w.axis === 'x' ? Math.sign(cz - w.at) : Math.sign(cx - w.at)));
  for (const [name, h] of Object.entries(L.buildings)) {
    const [fx0, fx1, fz0, fz1] = h.footprint; for (const w of h.walls) { const F = facing(b, w, w.axis === 'x' ? Math.sign(w.at - (fz0 + fz1) / 2) : Math.sign(w.at - (fx0 + fx1) / 2)); ({ siedehalle: hall, kontor: office, pumpenhaus: pumps })[name](F, t); if (!ROOMS[`./${name}.js`]) bars(F); }
    corners(b, name, h);
  }
  return b.done({ objects: [t.mesh('facades')] });
}
function bars(F) { for (const [a, c, lo, hi, kind] of F.openings) if (kind === 'window') { const n = Math.max(2, Math.round((c - a) / 0.65)), y = F.w.y; for (let i = 1; i < n; i++) { const s = a + ((c - a) * i) / n; F.put('steel', s - 0.018, s + 0.018, y + lo, y + hi, -0.225, -0.175); } for (const k of [1 / 3, 2 / 3]) F.put('steel', a, c, y + lo + (hi - lo) * k - 0.018, y + lo + (hi - lo) * k + 0.018, -0.22, -0.18); } }
// Places along a wall for piers: the middle of every solid stretch, more than one where it is long
function piers(F, step = 4.4, least = 0.75) { const { w } = F, out = []; let at = w.from + 0.3; const add = (a, c) => { const l = c - a; if (l < least) return; const n = Math.max(1, Math.round(l / step)); for (let i = 0; i < n; i++) out.push(a + (l * (i + 0.5)) / n); }; for (const [a, c] of F.openings) { add(at, a - 0.35); at = c + 0.35; } add(at, w.to - 0.3); return out; }

// ---- the wall around the works: buttresses, coping stones, windows of older sheds that were bricked up, tie plates
function yardWall(b, t, w, i, out) {
  const long = w.to - w.from > 30, brick = w.mat === 'brick', mat = brick ? 'sfBrickWall' : MAT[w.mat], F = facing(b, w, out), n = Math.max(1, Math.round((w.to - w.from) / 5.2)), step = (w.to - w.from) / n, blind = [], g = brick ? -0.12 : 0;
  if (long) for (let k = 0; k < n; k++) if ((k * 7 + i * 3) % 4 === 1) { const c = w.from + (k + 0.5) * step; blind.push([c - 0.75, c + 0.75, 1.55, 3.7, 'blind']); }
  shell(F, mat, { blind, plinth: 0.42, fill: brick ? 'sfBrick' : 'sfBrickWall' });
  for (const [a, c, lo, hi] of blind) { soldiers(F, a, c, hi, { key: false }); sill(F, a, c, lo, { out: 0.07 }); }
  // Coping: stones of a metre, laid with a joint, each a little different
  const top = w.h, stones = Math.round((w.to - w.from) / (b.plain ? 11 : 1.1)), q = (w.to - w.from) / stones; for (let k = 0; k < stones; k++) { const s = w.from + (k + 0.5) * q, f = F.frame(s, top + b.random(-0.004, 0.004), -w.t / 2); f.box('sfTrim', 0, -0.02, 0, q - 0.012, 0.12, w.t + 0.2, { bevel: 0.02, rotX: b.random(-0.012, 0.012), rotY: b.random(-0.006, 0.006) }); if (!b.plain) f.box('sfTrim', 0, 0.09, 0, q - 0.02, 0.05, w.t * 0.62); }
  F.put(mat, w.from, w.to, top - 0.44, top - 0.3, -0.02, 0.05); if (!b.plain) for (let s = w.from + 0.15; s < w.to; s += 0.3) F.put('sfBrickOne', s - 0.055, s + 0.055, top - 0.3, top - 0.1, -0.02, 0.06, { shadow: false }); F.put(mat, w.from, w.to, top - 0.1, top - 0.03, -0.02, 0.075);
  if (!long) return;
  for (let k = 0; k <= n; k++) {
    const s = Math.min(w.to - 0.35, Math.max(w.from + 0.35, w.from + k * step)); F.put(mat, s - 0.27, s + 0.27, 0.3, top - 0.95, -0.02, 0.14); F.put('sfTrim', s - 0.33, s + 0.33, g - 0.11, 0.5, -0.02, 0.19, { bevel: 0.025 });
    const f = F.frame(s, top - 0.95, 0); f.box('sfTrim', 0, 0, 0.08, 0.64, 0.07, 0.24, { bevel: 0.014 }); f.box('sfTrim', 0, 0.055, 0.055, 0.56, 0.05, 0.24, { bevel: 0.01, rotX: 0.55 });
  }
  if (!b.plain) for (let k = 0; k < n; k++) { const c = w.from + (k + 0.5) * step, is = blind.some((o) => Math.abs(o[0] + 0.75 - c) < 0.1); if (!is && k % 3 === 0) anchor(F, c + 0.9, 3.4); if (!is && k % 5 === 2) vent(F, c - 0.9, 0.75, 0.42, 0.3, 'rust'); }
  // Writing of the works on its own wall
  if (brick) { t.put('RAUCHEN VERBOTEN', ...F.point(w.from + 3.5 * step, 2.6, 0), F.face, { height: 0.3, color: 0xd8d0b8, style: 'paint' }); plate(F, t, 'AUSFAHRT FREIHALTEN', w.from + 6.5 * step, 2.5, { height: 0.11, mat: 'swOchre', color: 0x17181a }); for (let k = 0; k < n; k += 4) t.put(`F${1 + k / 4}`, ...F.point(w.from + (k + 0.5) * step + 1.55, 1.7, 0), F.face, { height: 0.34, color: 0xcfc7ae }); }
}

// ---- boiling hall
function hall(F, t) {
  const { w, b } = F; shell(F, 'sfBrick', { plinth: 0.55 });
  for (const s of piers(F)) if (F.clear(s - 0.3, s + 0.3)) { F.put('sfBrick', s - 0.29, s + 0.29, 0.5, 8.12, -0.02, 0.12); F.put('sfTrim', s - 0.34, s + 0.34, -0.1, 0.72, -0.02, 0.16, { bevel: 0.025 }); F.put('sfTrim', s - 0.35, s + 0.35, 8.12, 8.24, -0.02, 0.17, { bevel: 0.02 }); }
  // Corbel table under the eaves
  F.put('sfBrick', w.from, w.to, 8.3, 8.42, -0.02, 0.05); if (!F.plain) for (let s = w.from + 0.14; s < w.to; s += 0.28) F.put('sfBrickOne', s - 0.058, s + 0.058, 8.42, 8.62, -0.02, 0.09); F.put('sfBrick', w.from, w.to, 8.62, 8.76, -0.02, 0.1); F.put('sfBrick', w.from, w.to, 8.76, 8.97, -0.02, 0.135); F.put('sfTrim', w.from - 0.1, w.to + 0.1, 8.97, 9.042, -0.42, 0.19, { bevel: 0.02 });
  for (const [a, c, lo, hi, kind] of F.openings) {
    if (kind === 'gate') { beam(F, a, c, hi); for (const [s, k] of [[a, -1], [c, 1]]) { F.put('steel', Math.min(s, s + k * 0.09), Math.max(s, s + k * 0.09), 0, 2.3, 0, 0.01); F.put('steel', Math.min(s - k * 0.01, s), Math.max(s - k * 0.01, s), 0, 2.3, -0.1, 0.01); if (!F.plain) for (const y of [0.4, 1.1, 1.8]) F.frame(s + k * 0.045, y, 0.01).bolt('steel', [0, 0, 0], [0, 0, 1], { r: 0.012 }); } continue; }
    soldiers(F, a, c, hi); sill(F, a, c, lo);
  }
  // A course that ties the sills together, broken by the piers
  const low = F.openings.find((o) => o[4] === 'window' && o[2] > 4); if (low) F.put('sfBrick', w.from, w.to, low[2] - 0.32, low[2] - 0.19, -0.02, 0.045);
  if (w.axis === 'x' && F.out > 0) {
    t.put('SIEDEHALLE', ...F.point(-27.1, 3.32, 0), F.face, { height: 0.52, color: 0xe6dfc8, style: 'paint' }); t.put('WERK I', ...F.point(-27.1, 2.62, 0), F.face, { height: 0.24, color: 0xe6dfc8, style: 'paint' });
    for (const [s, n] of [[-34.65, '1'], [-15.35, '2']]) plate(F, t, n, s, 2.75, { height: 0.34, w: 0.52, h: 0.56, mat: 'swBlue', color: 0xeeeadc }); plate(F, t, 'ZUTRITT NUR FÜR BETRIEBSANGEHÖRIGE', -21.97, 1.75, { height: 0.041, color: 0x7d1d16 });
  }
  if (w.axis === 'z' && F.out > 0) { plate(F, t, '3', -18.4, 2.75, { height: 0.34, w: 0.52, h: 0.56, mat: 'swBlue', color: 0xeeeadc }); vent(F, -26, 2.2, 0.9, 0.7); vent(F, -28.6, 2.2, 0.9, 0.7); }
}

// ---- office: base, belt course, window frames of cut stone, brackets under the roof
function office(F, t) {
  const { w } = F, upper = w.y > 1, y = w.y; shell(F, upper ? 'sfRenderTeal' : 'sfRender', { plinth: 0.56 });
  if (upper) {
    F.put('sfTrim', w.from - 0.2, w.to + 0.2, 6.62, 6.7, -0.02, 0.035, { bevel: 0.01 }); if (!F.plain) for (let s = w.from + 0.36; s < w.to; s += 0.82) { const f = F.frame(s, 6.9, 0); f.box('sfTrim', 0, 0.06, 0.11, 0.13, 0.235, 0.24, { bevel: 0.015 }); f.box('sfTrim', 0, 0, 0.05, 0.13, 0.07, 0.12, { bevel: 0.02 }); }
  } else { F.put('sfTrim', w.from - 0.2, w.to + 0.2, 3.28, 3.35, -0.02, 0.045, { bevel: 0.012 }); F.put('sfTrim', w.from - 0.2, w.to + 0.2, 3.35, 3.47, -0.02, 0.085, { bevel: 0.02 }); }
  for (const [a, c, lo, hi, kind] of F.openings) {
    const A = a - 0.16, C = c + 0.16, Y = y + lo - (lo ? 0 : 0.01), T = y + hi, q = { bevel: 0.01 }, main = kind === 'door' && w.axis === 'x' && !upper, wide = main ? 0.3 : 0.16;
    F.put('sfTrim', a - wide, a + 0.007, Y, T, -0.115, 0.036, q); F.put('sfTrim', c - 0.007, c + wide, Y, T, -0.115, 0.036, q); F.put('sfTrim', a - wide, c + wide, T, T + 0.17, -0.115, 0.036, q);
    if (kind === 'window') { sill(F, a, c, Y, { zinc: true, out: 0.09 }); if (!upper) { F.put('sfTrim', A - 0.03, C + 0.03, T + 0.17, T + 0.225, -0.02, 0.07, q); F.put('sfTrim', A - 0.08, C + 0.08, T + 0.225, T + 0.285, -0.02, 0.125, { bevel: 0.016 }); } else if (!F.plain) F.put('sfTrim', a + 0.1, c - 0.1, Y - 0.42, Y - 0.2, -0.02, 0.018, q); continue; }
    if (upper) continue;
    F.put('sfTrim', a - wide - 0.03, c + wide + 0.03, T + 0.17, T + 0.25, -0.02, 0.09, { bevel: 0.016 });
    if (main) canopy(F, t, a, c, 2.92);
  }
  if (!upper && w.axis === 'x' && F.out > 0) { plate(F, t, 'KONTOR', 27.65, 1.95, { height: 0.15, mat: 'swBlue', color: 0xf0ecdf }); plate(F, t, 'Lohnbüro 1. Stock', 27.65, 1.62, { height: 0.062 }); plate(F, t, '4', 27.65, 2.42, { height: 0.16, w: 0.3, h: 0.3, mat: 'swBlue', color: 0xf0ecdf }); }
  if (!upper && w.axis === 'z' && F.out > 0) plate(F, t, 'PFORTE', -21.1, 1.95, { height: 0.13, mat: 'swBlue', color: 0xf0ecdf }); if (!upper && w.axis === 'z' && F.out < 0) plate(F, t, 'LABOR', -26.2, 1.95, { height: 0.12, mat: 'swBlue', color: 0xf0ecdf });
  if (!upper && !F.plain) for (const s of piers(F, 4, 1.2)) if (F.clear(s - 0.2, s + 0.2)) vent(F, s, 0.72, 0.24, 0.2, 'swWhite');
}
// Steel and wired glass over the main door, hung from two rods
function canopy(F, t, a, c, y) {
  const m = (a + c) / 2, w = c - a + 1, f = F.frame(m, y, 0), d = 1.15; for (const s of [-1, 1]) { f.box('swBlack', s * (w / 2 - 0.02), 0, d / 2, 0.04, 0.12, d, { bevel: 0.004 }); f.cyl('swBlack', [s * (w / 2 - 0.02), 0.1, d - 0.12], [s * (w / 2 - 0.02), 0.62, 0.02], 0.011); f.box('swBlack', s * (w / 2 - 0.02), 0.54, 0.006, 0.09, 0.16, 0.012); }
  f.box('swBlack', 0, 0, d + 0.02, w, 0.14, 0.04, { bevel: 0.004 }); f.box('swBlack', 0, 0, 0.02, w - 0.08, 0.09, 0.04); const n = 5; for (let i = 1; i < n; i++) f.box('swBlack', -w / 2 + (w * i) / n, 0.055, d / 2 + 0.01, 0.03, 0.04, d - 0.08); f.box('swGlassWired', 0, 0.098, d / 2 + 0.02, w - 0.02, 0.007, d + 0.03, { shadow: false }); f.box('galvanisedOld', 0, 0.118, d + 0.045, w + 0.02, 0.03, 0.03, { shadow: false });
  t.put('VERWALTUNG', ...F.point(m, y + 0.07, d + 0.04), F.face, { height: 0.085, color: 0xe2ddcc, style: 'paint' });
}

// ---- pump house: quarry stone, openings and corners edged with brick
function pumps(F, t) {
  const { w } = F; shell(F, 'sfStone', { plinth: 0.4 });
  for (const [a, c, lo, hi] of F.openings) {
    const Y = Math.max(lo - 0.008, 0.02), n = Math.round((hi - Y) / 0.25), k = (hi - Y) / n; if (!F.plain) for (let i = 0; i < n; i++) for (const [s, e] of [[a, -1], [c, 1]]) { const l = i % 2 ? 0.25 : 0.38; F.put('sfBrickWall', Math.min(s - e * 0.007, s + e * l), Math.max(s - e * 0.007, s + e * l), Y + i * k, Y + (i + 1) * k, -0.02, 0.022); }
    soldiers(F, a - 0.13, c + 0.13, hi, { h: 0.27, out: 0.03 }); if (lo > 0.1) sill(F, a, c, lo, { out: 0.08 }); }
  F.put('sfBrickWall', w.from, w.to, w.h - 0.42, w.h - 0.24, -0.02, 0.04); F.put('sfBrickWall', w.from, w.to, w.h - 0.24, w.h, -0.02, 0.085); if (!F.plain) for (const s of piers(F, 4.6, 2)) if (F.clear(s - 0.4, s + 0.4)) anchor(F, s, 3.35, 0.26);
  if (w.axis === 'x' && F.out < 0) { t.put('PUMPENHAUS', ...F.point(-36.9, 3.05, 0.002), F.face, { height: 0.34, color: 0xe6dfc8, style: 'paint' }); plate(F, t, 'Sole 26 % - Augen schützen', -36.6, 1.75, { height: 0.07, mat: 'swOchre', color: 0x17181a }); }
  if (w.axis === 'z' && F.out > 0) { plate(F, t, 'PUMPEN 1 + 2', 25.75, 1.9, { height: 0.1, mat: 'swBlue', color: 0xf0ecdf }); vent(F, 20, 2.6, 0.8, 0.6, 'rust'); }
}

// Corners: the walls of the plan end in the middle of each other, a pier closes the gap and carries the eye up
function corners(b, name, h) {
  const [x0, x1, z0, z1] = h.footprint; for (const [x, i] of [[x0, -1], [x1, 1]]) for (const [z, k] of [[z0, -1], [z1, 1]]) {
    const pier = (mat, size, out, y0, y1, o) => b.span(mat, x + i * (0.2 + out), x + i * (0.2 + out - size), y0, y1, z + k * (0.2 + out), z + k * (0.2 + out - size), o);
    if (name === 'siedehalle') { pier('sfBrick', 0.72, 0.13, 0.5, 8.12); pier('sfTrim', 0.8, 0.17, -0.12, 0.74, { bevel: 0.025 }); pier('sfTrim', 0.78, 0.18, 8.12, 8.25, { bevel: 0.02 }); pier('sfBrick', 0.7, 0.115, 8.25, 8.97); }
    if (name === 'kontor') { const n = b.plain ? 1 : 15, y0 = 0.57, s = (6.6 - y0) / n; for (let j = 0; j < n; j++) { if (Math.abs(y0 + (j + 0.5) * s - 3.37) < 0.2 && !b.plain) continue; const big = j % 2 ? 0.58 : 0.44, less = j % 2 ? 0.44 : 0.58; b.span('sfTrim', x + i * 0.245, x + i * (0.245 - big), y0 + j * s + 0.006, y0 + (j + 1) * s - 0.006, z + k * 0.245, z + k * (0.245 - less), { bevel: 0.014 }); } pier('sfTrim', 0.5, 0.075, -0.12, 0.53, { bevel: 0.02 }); pier('sfRender', 0.39, 0, 0.5, 3.4); pier('sfRenderTeal', 0.39, 0, 3.4, 7.2); pier('sfTrim', 0.4, 0.095, 3.27, 3.475, { bevel: 0.02 }); }
    if (name === 'pumpenhaus') { const n = b.plain ? 1 : 14, y0 = 0.4, s = (h.height - 0.42 - y0) / n; for (let j = 0; j < n; j++) { const big = j % 2 ? 0.66 : 0.5, less = j % 2 ? 0.5 : 0.66; b.span('sfBrickWall', x + i * 0.235, x + i * (0.235 - big), y0 + j * s, y0 + (j + 1) * s, z + k * 0.235, z + k * (0.235 - less)); } pier('sfTrim', 0.52, 0.075, -0.12, 0.42, { bevel: 0.02 }); pier('sfBrickWall', 0.42, 0.095, h.height - 0.42, h.height); }
  }
}
