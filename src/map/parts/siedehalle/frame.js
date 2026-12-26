// Construction of the Siedehalle: laced columns, trusses with gusset plates, purlins, skylights, window band under the roof, catwalk and its stairs.
import { steel, rivets, row, windowOf, glazing, rough, plate } from './kit.js';
import { pane } from '../../salzwerk/shapes.js';
const PAINT = 'swGreen';

/** Column of two channels with lacing bars, riveted, on a concrete foot */
function column(b, x, z, top) {
  const q = { bevel: 0.003 }, X = 0.13, D = 0.24, foot = 0.35, f = b.at(x, 0, z); f.box('concrete', 0, 0, 0, 0.8, foot, 0.8, { bevel: 0.035 }); f.box(PAINT, 0, foot, 0, 0.56, 0.026, 0.5, q); const y0 = foot + 0.026;
  for (const s of [-1, 1]) { f.box(PAINT, s * X, y0, 0, 0.011, top - y0, D, q); for (const e of [-1, 1]) f.box(PAINT, s * (X - 0.043), y0, e * (D / 2 - 0.0065), 0.075, top - y0, 0.013, q); }
  if (b.plain) { for (const e of [-1, 1]) f.box(PAINT, 0, y0, e * (D / 2 - 0.02), 0.2, top - y0, 0.01); return; }
  const n = Math.round((top - y0 - 0.9) / 0.3), a0 = y0 + 0.42, st = (top - 0.45 - a0) / n, rows = [], plates = [[y0 + 0.002, 0.4], [top - 0.44, 0.42]];
  for (const e of [-1, 1]) {
    for (const [y, h] of plates) { f.box(PAINT, 0, y, e * (D / 2 + 0.006), 0.27, h, 0.012, q); for (const s of [-1, 1]) rows.push(...row([x + s * 0.1, y + 0.05, z + e * (D / 2 + 0.012)], [x + s * 0.1, y + h - 0.05, z + e * (D / 2 + 0.012)], 0.1).map((p) => [e, p])); }
    for (let i = 0; i < n; i++) { const s = (i % 2 ? 1 : -1) * e, l = Math.hypot(0.2, st), a = Math.atan2(st, 0.2) * s; f.box(PAINT, 0, a0 + (i + 0.5) * st - 0.026, e * (D / 2 + 0.0045 + (i % 2) * 0.0005), l + 0.03, 0.052, 0.009, { ...q, rotZ: a }); rows.push([e, [x - s * 0.1, a0 + i * st + 0.004, z + e * (D / 2 + 0.0095)]]); }
  }
  for (const e of [-1, 1]) rivets(b, PAINT, rows.filter((r) => r[0] === e).map((r) => r[1]), [0, 0, e], 0.012);
  // gusset plates on the foot, anchor bolts with their nuts, grout
  for (const s of [-1, 1]) { plate(f, PAINT, s > 0 ? [[0.1365, y0], [0.275, y0], [0.275, y0 + 0.03], [0.1365, y0 + 0.28]] : [[-0.1365, y0 + 0.28], [-0.275, y0 + 0.03], [-0.275, y0], [-0.1365, y0]], 0.012);
    for (const e of [-1, 1]) { f.bolt('swSteel', [s * 0.225, y0 + 0.001, e * 0.2], [0, 1, 0], { r: 0.021 }); f.cyl('swSteel', [s * 0.225, y0 + 0.02, e * 0.2], [s * 0.225, y0 + 0.055, e * 0.2], 0.0115, { seg: 8 }); } }
}

/** Flat truss of double angles between y lo and hi along z, with gusset plates and rivets */
function truss(b, x, za, zb, lo, hi, nodes) {
  const pair = (p, q, h, w, t = 0.008, gap = 0.006) => { for (const s of [-1, 1]) steel(b, PAINT, 'L', [p[0] + s * gap, p[1], p[2]], [q[0] + s * gap, q[1], q[2]], h, w, { t, side: -s, shadow: true }); };
  const chord = (y, flip) => { for (const s of [-1, 1]) { b.box(PAINT, x + s * 0.011, y - 0.05, (za + zb) / 2, 0.01, 0.1, zb - za, { shadow: true }); b.box(PAINT, x + s * 0.0535, flip ? y + 0.04 : y - 0.05, (za + zb) / 2, 0.075, 0.01, zb - za); } }; chord(lo, false); chord(hi, true); if (b.plain) { for (let i = 1; i < nodes.length; i++) b.cyl(PAINT, [x, i % 2 ? lo : hi, nodes[i - 1]], [x, i % 2 ? hi : lo, nodes[i]], 0.035); return; }
  const heads = [];
  for (let i = 0; i < nodes.length; i++) {
    const z = nodes[i], big = i === 0 || i === nodes.length - 1; pair([x, lo + 0.05, z], [x, hi - 0.05, z], 0.055, 0.05); if (i) { const p = nodes[i - 1], up = i % 2; pair([x, up ? lo + 0.06 : hi - 0.06, p + 0.07], [x, up ? hi - 0.06 : lo + 0.06, z - 0.07], 0.065, 0.055); }
    for (const top of [0, 1]) { const at = top ? hi : lo, wide = (i + top) % 2 ? 0.24 : big ? 0.4 : 0.56, high = 0.27; b.box(PAINT, x, top ? at - high + 0.03 : at - 0.03, z, 0.011, high, wide, { shadow: false }); for (const s of [-1, 1]) { for (const d of [-0.3, 0.3]) heads.push([s, [x + s * 0.0165, at, z + d * wide]]); heads.push([s, [x + s * 0.0145, top ? at - 0.14 : at + 0.14, z + 0.004]]); } }
  }
  for (const s of [-1, 1]) rivets(b, PAINT, heads.filter((h) => h[0] === s).map((h) => h[1]), [s, 0, 0], 0.014, 5);
}

export function build(ctx, L, b) {
  const h = L.buildings.siedehalle, { xs, columnZ, trussY: [lo, hi] } = h.frames, [x0, x1, z0, z1] = h.footprint, X0 = x0 + 0.2, X1 = x1 - 0.2, Z0 = z0 + 0.2, Z1 = z1 - 0.2, cz = (z0 + z1) / 2, rnd = b.random, roof = [], band = [], r = h.roof;
  const half = (Z1 - Z0) / 2, step = (columnZ[1] - columnZ[0]) / 8, nodes = [cz - half + 0.06]; for (let k = -7; k <= 7; k++) nodes.push(cz + k * step); nodes.push(cz + half - 0.06);
  for (const x of xs) { for (const z of columnZ) { column(b, x, z, lo - 0.052); } truss(b, x, Z0 - 0.05, Z1 + 0.05, lo, hi, nodes); }
  // beam along the rows of columns, knee braces in the plane of the row, cross rods between the trusses
  for (const z of columnZ) { steel(b, PAINT, 'U', [X0 - 0.05, lo - 0.72, z + 0.137], [X1 + 0.05, lo - 0.72, z + 0.137], 0.2, 0.075, { t: 0.009, side: 1, shadow: true }); if (!b.plain) for (const x of xs) for (const s of [-1, 1]) { const to = x + s * 0.9; if (to < X0 || to > X1) continue; steel(b, PAINT, 'L', [x + s * 0.14, lo - 1.6, z + 0.12], [to, lo - 0.8, z + 0.12], 0.065, 0.065, { side: -1, shadow: true }); } }
  if (!b.plain) for (let i = 1; i < xs.length; i++) if (i !== 2) for (const [a, c] of [[nodes[1], nodes[7]], [nodes[9], nodes[15]]]) { b.cyl('steel', [xs[i - 1] + 0.05, hi - 0.03, a], [xs[i] - 0.05, hi - 0.03, c], 0.009, { shadow: true }); b.cyl('steel', [xs[i - 1] + 0.05, hi - 0.055, c], [xs[i] - 0.05, hi - 0.055, a], 0.009, { shadow: true }); }
  // purlins on the trusses, where two strips of the roof meet
  const top = hi + 0.052, purlins = Array.from({ length: r.count + 1 }, (_, i) => Math.min(Z1 - 0.12, Math.max(Z0 + 0.1, r.z0 + i * r.strip))); for (const z of purlins) steel(b, PAINT, 'U', [X0 - 0.1, top + 0.057, z], [X1 + 0.1, top + 0.057, z], 0.114, 0.055, { t: 0.007, side: 1, shadow: true });
  if (!b.plain) for (const z of purlins) for (const x of xs) { b.box(PAINT, x - 0.05, top, z - 0.035, 0.008, 0.1, 0.07); b.bolt('swSteel', [x + 0.03, top + 0.007, z + 0.03], [0, 1, 0], { r: 0.01 }); }
  // skylights over the open strips: T bars, a cross bar, wired panes of which the storm took a third
  for (const i of r.open) {
    const a = r.z0 + i * r.strip + 0.03, c = a + r.strip - 0.06, y = 10.63, n = b.plain ? 12 : Math.round((r.x1 - r.x0 - 0.3) / 0.61), w = (r.x1 - r.x0 - 0.3) / n, m = (a + c) / 2;
    for (let k = 0; k <= n; k++) { const x = r.x0 + 0.15 + k * w; b.box(PAINT, x, y - 0.045, m, 0.008, 0.045, c - a, { shadow: true }); b.box(PAINT, x, y, m, 0.036, 0.006, c - a); } for (const z of [a, m, c]) b.box(PAINT, (r.x0 + r.x1) / 2, y - 0.01, z, r.x1 - r.x0 - 0.3, 0.008, 0.04, { shadow: true });
    for (let k = 0; k < n; k++) for (const [p, q] of [[a, m], [m, c]]) { const s = r.x0 + 0.15 + k * w, worn = rough(s * 0.22 + i * 5, p * 0.4), u = rnd(), state = u < worn * 0.75 ? 'gone' : u < worn * 0.75 + 0.2 ? 'shards' : u < worn * 0.75 + 0.36 ? 'broken' : 'whole'; if (state !== 'gone') pane(roof, (e, d) => [e, y + 0.0115 + (d - p) * 0.002, d], s + 0.004, s + w - 0.004, p + 0.02, q - 0.02, state, rnd); }
  }
  // the band of windows between the top of the walls and the roof
  const bays = [X0 - 0.12, ...xs, X1 + 0.12]; for (const at of [Z0 - 0.04, Z1 + 0.06]) {
    for (let i = 1; i < bays.length; i++) { const w = { axis: 'x', at, y: h.height }; windowOf(b, w, [bays[i - 1] + 0.05, bays[i] - 0.05, 0.003, 1.45], band, { mat: PAINT, gone: 0.06, shards: 0.08, broken: 0.1, putty: false }); }
    for (const x of xs) b.box(PAINT, x, h.height, at, 0.098, 1.45, 0.12); b.box(PAINT, (x0 + x1) / 2, h.height + 1.4505, at, x1 - x0 - 0.1, 0.1, 0.1, { shadow: true });
  }
  catwalk(b, h, X0, X1, Z0); stairs(b, h.stairs[0]);
  return [glazing(ctx, roof, 'salzwerk skylights', ctx.mobile ? 'swGlass' : 'swGlassWired'), glazing(ctx, band, 'salzwerk window band')];
}

const RAIL = 'swOchre';
/** Tubular rail along x at z from a to c above y: posts with foot plates, knee rail, kick plate */
export function rail(b, a, c, z, y, { side = 1, high = 1.05, step = 1.5, kick = true } = {}) {
  const n = Math.max(1, Math.round((c - a) / step)), dead = 0.02; for (let i = 0; i <= n; i++) { const x = a + dead + ((c - a - 2 * dead) * i) / n; b.cyl(RAIL, [x, y, z], [x, y + high - 0.015, z], 0.019, { shadow: true, seg: 10 }); if (!b.plain) { b.box(RAIL, x, y, z, 0.09, 0.008, 0.065, { shadow: false }); for (const s of [-1, 1]) b.bolt('swSteel', [x + s * 0.032, y + 0.008, z], [0, 1, 0], { r: 0.007 }); } }
  b.cyl(RAIL, [a, y + high, z], [c, y + high, z], 0.0215, { shadow: true, seg: 14 }); b.cyl(RAIL, [a, y + high * 0.52, z], [c, y + high * 0.52, z], 0.015, { shadow: true, seg: 10 }); if (kick) b.box(RAIL, (a + c) / 2, y + 0.012, z - side * 0.028, c - a, 0.1, 0.006, { shadow: false });
}
function catwalk(b, h, X0, X1, Z0) {
  const c = h.catwalks[0], S = 'swGreen', y = c.y, len = c.x1 - c.x0, cx = (c.x0 + c.x1) / 2, n = Math.round(len / 1), w = len / n, d = c.z1 - c.z0 - 0.03, mid = (c.z0 + c.z1) / 2; for (let i = 0; i < n; i++) b.grating('galvanisedOld', c.x0 + (i + 0.5) * w, y, mid, w - 0.008, d, { bar: 0.042, shadow: true });
  for (const [z, s] of [[c.z1 - 0.02, -1], [c.z0 + 0.12, 1]]) steel(b, S, 'U', [c.x0, y - 0.115, z], [c.x1, y - 0.115, z], 0.165, 0.065, { side: s, shadow: true, t: 0.008 }); const m = Math.round(len / 1.5); for (let i = 0; i <= m; i++) { const x = c.x0 + 0.04 + ((len - 0.08) * i) / m; steel(b, S, 'I', [x, y - 0.09, c.z0 + 0.13], [x, y - 0.09, c.z1 - 0.03], 0.11, 0.064, { t: 0.006, shadow: true }); }
  // brackets out of the wall under the rear beam, posts in front under every truss
  for (let i = 0; i <= 9; i++) { const x = c.x0 + 0.35 + ((len - 0.7) * i) / 9; b.box(S, x, y - 0.62, Z0 + 0.034, 0.12, 0.42, 0.012); steel(b, S, 'L', [x, y - 0.235, Z0 + 0.03], [x, y - 0.235, Z0 + 0.46], 0.07, 0.07, { flip: true }); if (!b.plain) { steel(b, S, 'L', [x, y - 0.58, Z0 + 0.04], [x, y - 0.27, Z0 + 0.42], 0.05, 0.05); rivets(b, S, [[x - 0.035, y - 0.55, Z0 + 0.04], [x + 0.035, y - 0.55, Z0 + 0.04], [x - 0.035, y - 0.3, Z0 + 0.04], [x + 0.035, y - 0.3, Z0 + 0.04]], [0, 0, 1], 0.013); } }
  for (const x of h.frames.xs) { const z = c.z1 - 0.15; steel(b, S, 'I', [x, h.floorY + 0.02, z], [x, y - 0.198, z], 0.12, 0.12, { t: 0.0075, up: [0, 0, 1], shadow: true }); b.box(S, x, h.floorY + 0.004, z, 0.24, 0.016, 0.24, { bevel: 0.003 }); b.box(S, x, y - 0.212, z, 0.2, 0.014, 0.2); for (const s of [-1, 1]) for (const e of [-1, 1]) b.bolt('swSteel', [x + s * 0.09, h.floorY + 0.02, z + e * 0.09], [0, 1, 0], { r: 0.012 }); }
  const [, at, from] = c.rails[0], st = h.stairs[0], L0 = st.x - st.width / 2, R0 = st.x + st.width / 2; rail(b, from, L0 - 0.03, at, y); rail(b, R0 + 0.03, c.x1, at, y);
}
function stairs(b, { x, z, width, height, run }) {
  const S = 'swGreen', n = Math.round(height / 0.18), rise = height / n, go = run / n, zt = z - run, half = width / 2, lift = (s) => (s / run) * height; // it climbs towards -z
  for (const s of [-1, 1]) {
    const X = x + s * half; steel(b, S, 'U', [X, 0.02, z + 0.02], [X, height - 0.06, zt + 0.02], 0.22, 0.07, { t: 0.009, side: s > 0 ? 1 : -1, shadow: true }); b.box(S, X + s * 0.03, 0.034, z - 0.05, 0.14, 0.014, 0.3, { bevel: 0.002 }); for (const e of [-0.1, 0.1]) b.bolt('swSteel', [X + s * 0.06, 0.048, z - 0.05 + e], [0, 1, 0], { r: 0.012 });
    const T = X + s * 0.035, post = (d, up) => [T, lift(d) + up, z - d]; for (let k = 0; k <= 4; k++) { const d = 0.12 + ((run - 0.3) * k) / 4; b.cyl(RAIL, post(d, 0.02), post(d, 1.0), 0.019, { shadow: true, seg: 10 }); }
    const a = post(0.12, 1.02), c = post(run - 0.18, 1.02); b.pipe(RAIL, [[T, 0.62, z + 0.12], [T, 1.03, z + 0.1], a, c, [T, height + 1.05, zt - 0.05], [T, height + 1.05, zt - 0.2]], 0.0215, { bend: 0.09, shadow: true }); b.cyl(RAIL, post(0.12, 0.53), post(run - 0.18, 0.53), 0.015, { shadow: true, seg: 10 });
    if (!b.plain) for (let i = 0; i < n; i++) { const Y = (i + 1) * rise, Zc = z - (i + 0.5) * go; b.box(S, X - s * 0.022, Y - 0.052, Zc, 0.04, 0.02, 0.2, { shadow: false }); for (const e of [-0.07, 0.07]) b.bolt('swSteel', [X + s * 0.0095, Y - 0.04, Zc + e], [s, 0, 0], { r: 0.007 }); }
  }
  for (let i = 0; i < n; i++) { const Y = (i + 1) * rise, Zc = z - (i + 0.5) * go; b.grating('galvanisedOld', x, Y, Zc - 0.014, width - 0.03, go + 0.002, { bar: 0.042, shadow: true }); b.box('swChecker', x, Y - 0.028, z - i * go + 0.012, width - 0.03, 0.032, 0.036, { bevel: 0.003 }); }
}
