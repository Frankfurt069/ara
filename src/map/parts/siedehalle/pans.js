// The two boiling pans: riveted steel on a brick firing chamber, crusted with salt, with burners, brine feed and flue. The salt was raked to one side and never lifted out.
import { rivets, row, runs, drips, mound, sheetOf, rough, noise, plate, axes, steel, hanger } from './kit.js';
import { valve, gauge, wheel } from '../../salzwerk/things.js';
const IRON = 'swPrimer', SALT = 'swSalt';

/** Height of the salt inside a pan above the floor, at (x, z) from its middle; never below what the collision knows (0.8) */
const level = (p, k) => (x, z) => {
  const ex = p.w / 2 - Math.abs(x), ez = p.d / 2 - Math.abs(z), edge = Math.exp(-Math.min(ex, ez) * 5) * 0.1, comb = 0.02 * Math.sin((x + 0.25 * noise(x * 0.9 + k, z)) * 21) * Math.min(1, ez * 2) * (noise(x * 0.5 + 3 * k, z * 0.3) > 0.42 ? 1 : 0.2);
  const side = k ? 1 : -1, heap = 0.4 * Math.exp(-(((z * side + p.d / 2 - 0.55) / 0.5) ** 2)) * Math.max(0, rough(x * 0.7 + 11 * k, 4) * 1.9 - 0.42) * Math.min(1, ex * 1.6);
  const pool = 0.075 * Math.max(0, Math.min(1, (0.44 - noise(x * 0.55 + 20 * k + 3, z * 0.8 + 7)) * 7)) * Math.min(1, ex) * Math.min(1, ez);
  const s = edge + comb * (1 - pool * 12) + heap + 0.05 * rough(x * 1.6 + k * 7, z * 1.6) - pool, brine = -0.024; return p.y + p.rim * 0.55 + (s < brine ? s - 0.022 : s + 0.006); // a crust stands around the hollows with brine
};
export const heapCollider = (p, k) => { const h = level(p, k), n = 24, m = 14; return sheetOf(n, m, (i, j) => { const x = -p.w / 2 + 0.06 + ((p.w - 0.12) * i) / n, z = p.d / 2 - 0.06 - ((p.d - 0.12) * j) / m; return [p.x + x, h(x, z), p.z + z]; }); };

function body(b, p, k) {
  const f = b.at(p.x, 0, p.z), W = p.w / 2, D = p.d / 2, y0 = p.y, y1 = p.y + p.rim, t = 0.01, thin = { shadow: false };
  // brick under the pan, set back, with cast iron cleaning doors on the long sides
  f.box('brick', 0, 0, 0, p.w - 0.44, y0 - 0.004, p.d - 0.44); f.box('concrete', 0, 0, 0, p.w - 0.3, 0.085, p.d - 0.3, { bevel: 0.015 });
  if (!b.plain) for (const s of [-1, 1]) for (const x of [-2.6, 0, 2.6]) { const g = f.at(x, 0.09, s * (D - 0.22), s > 0 ? 0 : Math.PI); g.box('swBlack', 0, 0, 0.01, 0.5, 0.235, 0.02, { bevel: 0.003 }); g.box('swBlack', 0.02, 0.025, 0.029, 0.4, 0.185, 0.018, { bevel: 0.005 }); for (const y of [0.05, 0.17]) g.cyl('swBlack', [-0.215, y, 0.035], [-0.215, y + 0.035, 0.035], 0.011, thin); g.pipe('swSteel', [[0.13, 0.11, 0.036], [0.13, 0.11, 0.066], [0.21, 0.11, 0.066], [0.21, 0.11, 0.036]], 0.007, { bend: 0.012 }); }
  // plates
  f.box(IRON, 0, y0, 0, p.w + 0.03, 0.014, p.d + 0.03); for (const s of [-1, 1]) { f.box(IRON, 0, y0 + 0.014, s * D, p.w, p.rim - 0.014, t); f.box(IRON, s * W, y0 + 0.014, 0, t, p.rim - 0.014, p.d - t); }
  // side: a frame whose x runs along the pan, z = 0 on the outer face, looking outwards
  const sides = [[f.at(0, 0, D + t / 2), p.w, 0], [f.at(0, 0, -D - t / 2, Math.PI), p.w, 1], [f.at(W + t / 2, 0, 0, Math.PI / 2), p.d, 2], [f.at(-W - t / 2, 0, 0, -Math.PI / 2), p.d, 3]];
  for (const [g, l, no] of sides) {
    const e = l / 2; g.box(IRON, 0, y1 - 0.07, 0.0045, l + 0.02, 0.07, 0.009); g.box(IRON, 0, y1 - 0.0095, 0.043, l + 0.17, 0.0135, 0.086, { shadow: true }); g.box(IRON, 0, y0 + 0.0145, 0.005, l + 0.02, 0.085, 0.01); g.box(IRON, 0, y0 - 0.002, 0.046, l + 0.17, 0.0165, 0.082, { shadow: true }); if (b.plain) continue;
    const heads = [...row([-e + 0.05, y1 - 0.043, 0.009], [e - 0.05, y1 - 0.043, 0.009], 0.095), ...row([-e + 0.05, y0 + 0.062, 0.01], [e - 0.05, y0 + 0.062, 0.01], 0.075)], n = l > 6 ? 4 : 2, ribs = l > 6 ? 8 : 4;
    for (let i = 1; i < n; i++) { const x = -e + (l * i) / n; g.box(IRON, x, y0 + 0.1, 0.004, 0.13, p.rim - 0.172, 0.008); for (const d of [-0.042, 0.042]) heads.push(...row([x + d, y0 + 0.135, 0.008], [x + d, y1 - 0.11, 0.008], 0.068)); }
    for (const s of [-1, 1]) { g.box(IRON, s * (e - 0.032), y0 + 0.1, 0.004, 0.064, p.rim - 0.172, 0.008); heads.push(...row([s * (e - 0.032), y0 + 0.135, 0.008], [s * (e - 0.032), y1 - 0.11, 0.008], 0.075)); }
    rivets(g, IRON, heads, [0, 0, 1], 0.0125);
    for (let i = 0; i < ribs; i++) { const x = -e + (l * (i + 0.5)) / ribs; const M = axes(g, [x, 0, 0.001], [0, 0, 1], [0, 1, 0]); plate(M, IRON, [[0, y0 + 0.015], [0.082, y0 + 0.015], [0.082, y0 + 0.05], [0.05, y0 + 0.22], [0.05, y1 - 0.2], [0.082, y1 - 0.05], [0.082, y1 - 0.0105], [0, y1 - 0.0105]], 0.012, { shadow: true }); }
    // salt: over the rim, down the plates, icicles below
    const at = (s, h, o) => [s, h, 0.0895 + o], low = (s, h, o) => [s, h, 0.009 + o]; let s = -e; const all = [];
    while (s < e - 0.3) { const len = b.random(0.5, 1.9), to = Math.min(e, s + len); if (noise(s * 0.8 + no * 9 + k * 31) > 0.34) { runs(g, SALT, low, s, to, y1 - 0.074, { seed: s + no * 5 + k * 17, hi: 0.62, lo: 0.03, thick: 0.02, from: 0.25 }); runs(g, SALT, at, s + 0.03, to - 0.04, y1 + 0.006, { seed: s * 2 + no + k, hi: 0.11, lo: 0.015, thick: 0.012, from: 0.2 }); for (let q = s + 0.05; q < to; q += b.random(0.1, 0.4)) all.push([q, y1 - 0.011, b.random(0.05, 0.08)]); } if (noise(s * 0.9 + no * 4 + 50 + k * 13) > 0.45) for (let q = s; q < to; q += b.random(0.05, 0.22)) all.push([q, y0 - 0.001, b.random(0.03, 0.08)]); s = to + b.random(0, 0.5); }
    drips(g, SALT, all, { min: 0.02, max: 0.13, r: 0.009 });
  }
  // salt in the pan and on the inside of the plates
  const h = level(p, k), n = b.plain ? 20 : 116, m = b.plain ? 12 : 64, X = W - 0.004, Z = D - 0.004; b.add(SALT, sheetOf(n, m, (i, j) => { const x = -X + (2 * X * i) / n, z = Z - (2 * Z * j) / m; return [p.x + x, h(x, z), p.z + z]; }), { shadow: false });
  for (const [g, l] of [[f.at(0, 0, -D + t / 2), p.w], [f.at(0, 0, D - t / 2, Math.PI), p.w], [f.at(W - t / 2, 0, 0, -Math.PI / 2), p.d], [f.at(-W + t / 2, 0, 0, Math.PI / 2), p.d]]) { runs(g, SALT, (s, y, o) => [s, y, o], -l / 2 + 0.01, l / 2 - 0.01, y0 + 0.62, { lo: 0.18, hi: 0.32, thick: 0.03, seed: l + k * 3, from: 0.1, step: 0.07 }); }
  if (!b.plain) b.box('swGlass', p.x, p.y + p.rim * 0.55 - 0.036, p.z, p.w - 0.3, 0.012, p.d - 0.3, { shadow: false }); // brine left in the hollows
  // lumps lying on the rim
  if (!b.plain) for (let i = 0; i < 16; i++) { const [g, l] = sides[i % 4], x = b.random(-l / 2, l / 2); const m4 = g.matrix.elements, z = 0.04, c = [m4[0] * x + m4[8] * z + m4[12], y1 + 0.004, m4[2] * x + m4[10] * z + m4[14]], along = Math.abs(m4[0]) > 0.5; mound(b, SALT, c[0], c[1], c[2], along ? b.random(0.1, 0.35) : 0.035, along ? 0.035 : b.random(0.1, 0.35), b.random(0.015, 0.05), { seg: 18, rings: 4, seed: i * 3.1 + k * 40, crumbs: 0 }); }
}

/** Brick front with two gas burners, in a frame whose z looks at the stoker. 0.55 m deep behind z = 0. */
function burners(b, f, no) {
  const w = 2.5, h = 1.0, d = 0.5; f.box('brick', 0, 0, -d / 2, w, h, d); f.box('concrete', 0, h, -d / 2, w + 0.04, 0.05, d + 0.03, { bevel: 0.01 }); for (const s of [-1, 1]) { steel(f, 'swBlack', 'L', [s * (w / 2 + 0.006), 0.02, 0.006], [s * (w / 2 + 0.006), h, 0.006], 0.07, 0.07, { up: [s, 0, 0], side: -s, shadow: true }); f.cyl('swSteel', [s * (w / 2 + 0.04), 0.55, 0.02], [s * (w / 2 + 0.04), 0.55, -d], 0.009, { shadow: false }); }
  for (const x of [-0.58, 0.58]) {
    const g = f.at(x, 0.52, 0); g.box('swBlack', 0, -0.36, 0.011, 0.82, 0.76, 0.022, { bevel: 0.004 }); if (!b.plain) for (const s of [-1, 1]) for (const y of [-0.3, 0.02, 0.34]) g.bolt('swSteel', [s * 0.37, y, 0.022], [0, 0, 1], { r: 0.012 });
    g.lathe('swBlack', 0, 0, 0.022, [[0.31, 0], [0.31, 0.03], [0.285, 0.045], [0.27, 0.045], [0.262, 0.02], [0.2, 0.02], [0.17, 0.13], [0.115, 0.15], [0.115, 0.32], [0, 0.32]], { rotX: Math.PI / 2, seg: 40 }); if (!b.plain) for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, M = axes(g, [Math.cos(a) * 0.228, Math.sin(a) * 0.228, 0.06], [-Math.sin(a), Math.cos(a), 0], [Math.cos(a) * 0.8, Math.sin(a) * 0.8, 0.6]); M.box('swSteel', 0, -0.03, 0, 0.05, 0.062, 0.003, { shadow: false }); }
    g.cyl('swSteel', [0, 0, 0.345], [0, 0, 0.375], 0.05, { seg: 18 }); g.box('swGrey', 0.104, 0.075, 0.26, 0.1, 0.13, 0.1, { bevel: 0.006 }); g.cyl('swRubber', [0.1, 0.2, 0.26], [0.1, 0.34, 0.2], 0.007); g.cyl('swBrass', [-0.12, 0.085, 0.13], [-0.16, 0.15, 0.2], 0.018, { seg: 12 }); g.cyl('swLampOff', [-0.16, 0.15, 0.2], [-0.163, 0.155, 0.205], 0.014, { seg: 12, shadow: false });
    // ignition door below, gas cock above
    g.box('swBlack', 0, -0.34, 0.03, 0.2, 0.1, 0.02, { bevel: 0.004 }); g.hinge('swSteel', [-0.1, -0.29, 0.04], { h: 0.06, side: -1 }); g.cyl('swSteel', [0.075, -0.29, 0.04], [0.075, -0.29, 0.075], 0.008);
    g.pipe('swOchre', [[0, 0.115, 0.29], [0, 0.72, 0.29]], 0.021); g.flange('swOchre', [0, 0.2, 0.29], [0, 1, 0], 0.021); g.cyl('swBrass', [0, 0.36, 0.29], [0, 0.44, 0.29], 0.032, { seg: 6 }); g.box('swRed', 0.055, 0.392, 0.325, 0.15, 0.014, 0.022, { bevel: 0.003, rotZ: x > 0 ? 0 : 1.3 }); g.cyl('swSteel', [0, 0.4, 0.29], [0, 0.4, 0.33], 0.009);
  }
  f.cyl('swOchre', [-0.9, 1.24, 0.29], [0.62, 1.24, 0.29], 0.034, { shadow: true, seg: 16 }); f.cyl('swOchre', [0.62, 1.24, 0.29], [0.66, 1.24, 0.29], 0.044, { seg: 12 }); f.cyl('swBrass', [0.2, 1.27, 0.29], [0.2, 1.33, 0.29], 0.008); gauge(f.at(0.2, 1.42, 0.275), 0.05, { at: 0, stem: 0.03 });
  // fan on the floor beside, sheet metal duct into the front
  const v = f.at(1.62, 0, -0.06); if (!b.plain) { v.box('swBlack', 0, 0, 0, 0.42, 0.05, 0.5, { bevel: 0.006 }); v.lathe('swGrey', 0, 0.36, -0.1, [[0, 0], [0.26, 0], [0.275, 0.012], [0.275, 0.18], [0.26, 0.192], [0.1, 0.192], [0.1, 0.24], [0, 0.24]], { rotX: Math.PI / 2, seg: 36 }); v.box('swGrey', -0.15, 0.36, -0.004, 0.26, 0.27, 0.19, { bevel: 0.004 }); v.pipe('galvanised', [[-0.12, 0.6, 0], [-0.12, 0.83, 0], [-0.34, 0.83, 0]], 0.085, { bend: 0.12, seg: 20, shadow: true }); v.cyl('swBlue', [0, 0.36, -0.14], [0, 0.36, -0.36], 0.1, { seg: 22, shadow: true }); for (const s of [-1, 1]) v.box('swBlack', s * 0.13, 0.05, 0, 0.03, 0.12, 0.22); }
}

/** Steel flue from the chamber up and out through the north wall */
function flue(b, x, z, y1, wall, r = 0.23) {
  const m = 'galvanisedOld'; b.box('brick', x, 0, z, 0.74, 0.62, 0.74); b.box('concrete', x, 0.62, z, 0.8, 0.06, 0.8, { bevel: 0.012 }); b.pipe(m, [[x, 0.68, z], [x, y1, z], [x, y1, wall]], r, { bend: 0.42, seg: 28, shadow: true }); if (b.plain) return;
  b.lathe('swBlack', x, 0.68, z, [[r + 0.1, 0], [r + 0.1, 0.014], [r + 0.012, 0.016], [r + 0.012, 0.09]], { seg: 32 }); const ring = (p, d) => b.cyl(m, p.map((v, i) => v - d[i] * 0.02), p.map((v, i) => v + d[i] * 0.02), r + 0.022, { seg: 32 }); for (let y = 1.5; y < y1 - 0.6; y += 1.22) ring([x, y, z], [0, 1, 0]); for (let q = z - 0.9; q > wall + 0.4; q -= 1.3) { ring([x, y1, q], [0, 0, 1]); }
  for (const q of [z - 2.2, z - 6.1]) for (const s of [-1, 1]) b.cyl('swSteel', [x + s * (r + 0.012), y1, q], [x + s * (r + 0.012), 10.44, q], 0.006, { shadow: false }); b.box('swBlack', x, y1 - 0.36, wall + 0.012, 0.72, 0.72, 0.012, { bevel: 0.002 }); for (const s of [-1, 1]) for (const e of [-1, 1]) b.bolt('swSteel', [x + s * 0.31, y1 + e * 0.31, wall + 0.018], [0, 0, 1], { r: 0.013 });
  // soot door and damper
  const g = b.at(x, 1.06, z + r - 0.004); g.box('swBlack', 0, 0, 0, 0.2, 0.26, 0.03, { bevel: 0.004 }); g.cyl('swSteel', [0.07, 0.13, 0.01], [0.07, 0.13, 0.04], 0.01); b.cyl('swSteel', [x - r - 0.1, 1.95, z], [x + r + 0.02, 1.95, z], 0.01); b.box('swRed', x - r - 0.1, 1.86, z, 0.012, 0.2, 0.03, { bevel: 0.003 });
}

export function build(ctx, L, b, text) {
  const h = L.buildings.siedehalle, Z0 = h.footprint[2] + 0.2, main = { y: 2.72, z: Z0 + 0.36, r: 0.085 }, teal = 'swTeal';
  h.pans.forEach((p, k) => {
    body(b, p, k); const end = b.at(p.x - p.w / 2 - 0.6, 0, p.z, -Math.PI / 2); burners(b, end, k);
    const sign = p.z + p.d / 2 + 0.102; b.box('swWhite', p.x - 1.5, p.y + 0.3, sign - 0.006, 0.72, 0.24, 0.004, { shadow: false }); text.put(`PFANNE ${k + 1}`, p.x - 1.5, p.y + 0.42, sign - 0.0045, 'south', { height: 0.085, color: 0x1f2a2c, style: 'paint' });
    // gas: from the main above the columns down to the burners
    const gx = p.x - p.w / 2 - 0.89, gz = p.z - 0.9; b.pipe('swOchre', [[gx, 4.4, h.frames.columnZ[0] + 0.21], [gx, 4.4, gz], [gx, 1.24, gz]], 0.034, { bend: 0.1, shadow: true }); valve(axes(b, [gx, 1.86, gz], [0, 1, 0], [-1, 0, 0]), 0.04, { mat: 'swOchre' }); hanger(b, gx, 4.4, gz - 1.6, 0.034, 8.8, 'z');
    // brine: from the main under the catwalk along a column down into the pan
    const col = h.frames.xs[k ? 3 : 1], x = col - 0.27, z = p.z - p.d / 2 - 0.42, y = main.y, r = 0.055; b.pipe(teal, [[x, y, main.z + 0.03], [x, y, z], [x, 1.52, z], [x, 1.52, z + 0.72], [x, 1.2, z + 0.72]], r, { bend: 0.13, seg: 18, shadow: true }); b.flange(teal, [x, y, main.z + 0.36], [0, 0, 1], r); b.flange(teal, [x, y - 0.25, z], [0, 1, 0], r);
    valve(axes(b, [x, 2.06, z], [0, 1, 0], [0, 0, -1]), r); b.box('swSteel', x + 0.05, y - 0.02, h.frames.columnZ[0], 0.13, 0.04, 0.1); b.cyl('swSteel', [x, y, h.frames.columnZ[0] - 0.02], [x, y, h.frames.columnZ[0] + 0.02], r + 0.006, { seg: 18 }); runs(b, SALT, (s, q, o) => [x + s, q, z + 0.72 + r + 0.002 + o], -0.05, 0.05, 1.3, { lo: 0.05, hi: 0.18, from: 0, seed: k }); drips(b, SALT, [[x, 1.2, z + 0.74], [x + 0.02, 1.2, z + 0.7]], { min: 0.05, max: 0.12, r: 0.02 });
    flue(b, p.x + (k ? -1.3 : 1.9), p.z - p.d / 2 - 0.47, 6.2, Z0);
    // spills around the pan: where the rakes pulled it over the rim, and in the corners nobody swept
    for (const [dx, dz, a, c, t] of [[-1.2, p.d / 2 + 0.35, 1.5, 0.42, 0.05], [2.3, p.d / 2 + 0.28, 0.9, 0.3, 0.035], [p.w / 2 + 0.3, 1.1, 0.35, 1, 0.05], [-2.8, -p.d / 2 - 0.3, 1, 0.34, 0.06], [3.1, -p.d / 2 - 0.35, 0.8, 0.4, 0.09]]) mound(b, SALT, p.x + dx, h.floorY + 0.008, p.z + dz, a, c, t, { seed: dx + k * 9, seg: 52, rings: 8, rag: 0.5, seg: 96, rings: 6 });
  });
  // mains: brine under the catwalk, gas along the north row of columns
  const [x0, x1] = h.footprint, a = x0 + 0.1, c = h.pans[1].x + 3; b.cyl(teal, [a, main.y, main.z], [c, main.y, main.z], main.r, { seg: 24, shadow: true }); b.flange(teal, [c + 0.015, main.y, main.z], [1, 0, 0], main.r); for (let x = a + 2.1; x < c - 1; x += 4.4) b.flange(teal, [x, main.y, main.z], [1, 0, 0], main.r); for (let x = a + 1; x < c; x += 2.2) hanger(b, x, main.y, main.z, main.r, 3.2); valve(axes(b, [-34.6, main.y, main.z], [1, 0, 0], [0, 0, 1]), main.r);
  const gz = h.frames.columnZ[0] + 0.21, ge = h.pans[1].x - h.pans[1].w / 2 - 0.86; b.cyl('swOchre', [a, 4.4, gz], [ge, 4.4, gz], 0.045, { seg: 16, shadow: true }); for (const x of h.frames.xs) if (x < ge) { b.box('swSteel', x, 4.33, gz - 0.045, 0.08, 0.022, 0.18); b.cyl('swSteel', [x - 0.02, 4.4, gz], [x + 0.02, 4.4, gz], 0.051, { seg: 16 }); }
}
