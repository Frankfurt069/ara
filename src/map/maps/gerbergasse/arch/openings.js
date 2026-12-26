// What sits in the holes of a wall: windows, shutters, doors, shop fronts. F is the frame of a front (shapes.js), u is the middle of the opening.

import { pose } from '../../../builder.js';
import { Mesher, PROFILE, rnd, vary } from './shapes.js';
// Oil paint that faded for decades. The names say what a house gets; layout.js decides which house has what.
export const PAINT = { white: [1, 1, 1], cream: [0.95, 0.82, 0.58], green: [0.13, 0.25, 0.15], teal: [0.12, 0.27, 0.28], red: [0.42, 0.1, 0.06], brown: [0.24, 0.13, 0.07], blue: [0.16, 0.24, 0.36], grey: [0.42, 0.44, 0.42], ochre: [0.72, 0.42, 0.14] };
const IRON = [0.9, 0.9, 0.9];

/** Glass with muntins in a frame of du x dv, its lower left corner at the origin of F. */
function casement(F, du, dv, color, { cols = 1, rows = 3, bar = 0.045, t = 0.042, glass = true, w = 0 } = {}) {
  const o = { tint: color, c: 0, k: 0.06, open: false }; F.put('paint', bar / 2, 0, w, bar, dv, t, o); F.put('paint', du - bar / 2, 0, w, bar, dv, t, o); F.put('paint', du / 2, 0, w, du - 2 * bar, bar * 1.25, t, o); F.put('paint', du / 2, dv - bar, w, du - 2 * bar, bar, t, o);
  const thin = { ...o, c: 0, shadow: false }; for (let i = 1; i < rows; i++) F.put('paint', du / 2, bar + (dv - 2 * bar) * i / rows - 0.011, w + 0.008, du - 2 * bar, 0.022, t - 0.014, thin); for (let i = 1; i < cols; i++) F.put('paint', du * i / cols, bar, w + 0.008, 0.022, dv - 2 * bar, t - 0.014, thin);
  if (glass) pane(F, bar, bar, du - bar, dv - bar, w + t / 2);
}
export function pane(F, u0, v0, u1, v1, w, mat = 'glazing') { const q = new Mesher(), k = () => rnd(-0.006, 0.006), n = [k(), k(), 1]; q.quad([u0, v0, w], [u1, v0, w], [u1, v1, w], [u0, v1, w], n, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]); F.add(mat, q.build(), { shadow: false }); }

/** What one sees behind the glass of a room nobody can enter: shade, curtains, a blind, sometimes a lamp that nobody switched off. */
function room(F, u, v, w, h, deep, mood) {
  const q = new Mesher(), z = deep - 0.3, a = u - w / 2, c = u + w / 2; q.quad([a, v, z], [c, v, z], [c, v + h, z], [a, v + h, z], [0, 0, 1], [[a, v], [c, v], [c, v + h], [a, v + h]]); F.add('limeWhite', q.build(), { tint: mood === 'lamp' ? [0.5, 0.32, 0.14] : [0.028, 0.03, 0.034], shadow: false });
  if (F.plain) return; const color = [[1, 0.97, 0.9], [0.82, 0.74, 0.6], [0.62, 0.66, 0.62], [0.72, 0.5, 0.42]][Math.floor(rnd(0, 4))], drape = (from, to, lo) => { const s = new Mesher(), n = Math.max(4, Math.round((to - from) / 0.05)), x = (i) => from + (to - from) * i / n, y = (i) => deep - 0.09 + 0.022 * Math.sin(i * 1.9 + from * 7), N = (i) => { const k = -0.9 * Math.cos(i * 1.9 + from * 7), L = Math.hypot(k, 1); return [k / L, 0, 1 / L]; }; for (let i = 0; i < n; i++) s.quad([x(i), lo, y(i)], [x(i + 1), lo, y(i + 1)], [x(i + 1), v + h, y(i + 1)], [x(i), v + h, y(i)], [N(i), N(i + 1), N(i + 1), N(i)], [[x(i), lo], [x(i + 1), lo], [x(i + 1), v + h], [x(i), v + h]]); F.add('cloth', s.build(), { tint: color.map((t) => t * 0.62), shadow: false }); };
  if (mood === 'shut') drape(a, c, v); else if (mood === 'half') { drape(a, a + w * rnd(0.2, 0.34), v); drape(c - w * rnd(0.16, 0.36), c, v); } else if (mood === 'one') drape(a, a + w * rnd(0.45, 0.7), v); else if (mood === 'short') drape(a, c, v + h * rnd(0.45, 0.6));
}

/** Boards with ledges and strap hinges, or slats in a frame. Lies in the plane w = 0 .. 0.036, its hinge at u = 0, reaching to u = side * du. back: it stands open, so one sees the side at w = 0; only the side that shows gets its details. No two pieces share a plane: what crosses lies at least 4 mm apart. */
export function shutter(F, du, dv, side, color, slats, back = false, far = false) { // far: an upper floor, where nobody sees the lower edge of a slat
  const at = (x) => side * x, o = { tint: color, k: 0.08, c: 0, open: false }, P = (x, v, w, a, h, t, more = {}) => F.put('paint', at(x), v, back ? 0.036 - w - t : w, a, h, t, { ...o, ...more });
  if (F.plain) { P(du / 2, 0, 0, du, dv, 0.036); return; }
  if (slats) {
    const s = 0.065; P(s / 2, 0, 0, s, dv, 0.036); P(du - s / 2, 0, 0, s, dv, 0.036); for (const v of [0, dv * 0.48, dv - 0.08]) P(du / 2, v, 0.004, du - 2 * s, 0.08, 0.026); const n = Math.floor((dv - 0.24) / 0.058), q = new Mesher(), x0 = side > 0 ? s : s - du, x1 = side > 0 ? du - s : -s, off = rnd(0, 5), Z = (w) => (back ? 0.036 - w : w), N = back ? -1 : 1, face = (a, c, d, e, m, uv) => (back ? q.quad(c, a, e, d, m, [uv[1], uv[0], uv[3], uv[2]]) : q.quad(a, c, d, e, m, uv));
    for (let i = 0; i < n; i++) { const v = 0.09 + (dv - 0.2) * i / n; if (Math.abs(v + 0.01 - dv * 0.48 - 0.02) < 0.06 || rnd() < 0.025) continue; face([x0, v, Z(0.027)], [x1, v, Z(0.027)], [x1, v + 0.046, Z(0.012)], [x0, v + 0.046, Z(0.012)], [0, 0.31, 0.95 * N], [[v, off], [v, off + du], [v + 0.05, off + du], [v + 0.05, off]]); if (!far) face([x0, v - 0.008, Z(0.026)], [x1, v - 0.008, Z(0.026)], [x1, v, Z(0.027)], [x0, v, Z(0.027)], [0, 0, N], [[v, off], [v, off + du], [v + 0.01, off + du], [v + 0.01, off]]); }
    F.add('paint', q.build(), { tint: vary(color, 0.06), shadow: false }); P(du / 2, 0.03, 0.008, du - 2 * s, dv - 0.06, 0.002, { tint: color.map((t) => t * 0.45), shadow: false });
  } else {
    const n = Math.max(2, Math.round(du / 0.13)); for (let i = 0; i < n; i++) P((i + 0.5) * du / n, rnd(0, 0.006), 0, du / n - 0.005, dv - rnd(0, 0.01), 0.022, { k: 0.14 }); for (const v of [0.16, 0.76]) P(du / 2, dv * v, 0.022, du - 0.05, 0.085, 0.02); const L = Math.hypot(du - 0.12, dv * 0.6 - 0.085);
    P(du / 2, dv * 0.505 - L / 2, 0.022, 0.075, L, 0.014, { rz: side * -Math.atan2(du - 0.12, dv * 0.6 - 0.085) });
  }
  // Straps of the hinges lie on the lower and the upper rail.
  for (const v of slats ? [0.026, dv - 0.054] : [dv * 0.16 + 0.028, dv * 0.76 + 0.028]) { const w = slats ? 0.036 : 0.042; F.put('iron', at(du * (slats ? 0.16 : 0.3)), v, back ? 0.036 - w - 0.007 : w, du * (slats ? 0.34 : 0.62), 0.028, 0.007, { tint: IRON, c: 0, open: false, shadow: false }); }
}
/** A pair of shutters. turn: 0 shut, about 3 open flat against the wall. One in a dozen hangs a little lower on its last hinge. */
function shutters(F, u, v, w, h, color, slats, turn, kind) {
  const out = kind === 'band' ? 0.028 : 0.06; // how far the surround stands out: an open leaf rests in front of it, on pins as long as that takes
  for (const s of [-1, 1]) { const a = turn(s), hang = rnd() < 0.08 ? 0.05 * s : 0, at = pose(u + s * (w / 2 + 0.012), v + 0.008, (a > 1.5 ? out + 0.04 : 0.052) + (s > 0 ? 0.006 : 0), 0, s > 0 ? a : -a, hang); if (a > 1.5 && !F.plain) for (const y of [0.034, h - 0.062]) F.put('iron', u + s * (w / 2 + 0.03), v + y, out - 0.03, 0.022, 0.028, 0.045, { tint: IRON, c: 0, shadow: false }); shutter(F.sub(at), w / 2 - 0.006, h - 0.016, -s, color, slats, a > 1.5, v > 2.6); } // the right one a little further out, where it meets the left one of the next window
}

/** Surround of an opening. kind: stone, band (painted plaster), timber, brick */
export function surround(F, u, v, w, h, kind, { sill = true, tint, step = false } = {}) {
  const e = kind === 'timber' ? 0.13 : 0.16, a = u - w / 2, c = u + w / 2, mat = { stone: 'sandstone', band: 'limeWhite', timber: 'timber', brick: 'brick' }[kind], out = kind === 'band' ? 0.022 : 0.045;
  if (kind === 'brick') { // a flat arch of standing bricks
    const n = Math.round((w + 0.5) / 0.085); for (let i = 0; i < n; i++) { const x = (i + 0.5) / n - 0.5; F.put('brick', u + x * (w + 0.5), v + h - 0.012, -0.1, 0.074, 0.27, 0.13 + rnd(0, 0.012), { rz: -x * 0.62, c: 0.008, k: 0.3, tint: [1.15, 1, 0.95] }); }
  } else {
    if (kind === 'stone') for (const s of [-1, 1]) { const n = Math.max(2, Math.round(h / 0.36)); for (let i = 0; i < n; i++) { const wide = i % 2 ? e : e + 0.09; F.put('sandstone', u + s * (w / 2 + wide / 2 - 0.012), v + i * h / n, -0.12, wide + 0.024, h / n - 0.005, 0.12 + out + rnd(-0.004, 0.004), { c: 0.01, k: 0.12, tint }); } }
    else for (const s of [-1, 1]) F.put(mat, u + s * (w / 2 + e / 2 - 0.012), v, -0.12, e + 0.024, h, 0.12 + out, { c: 0.008, tint, k: 0.08 });
    if (kind === 'stone') { const k = 0.2; for (const s of [-1, 1]) F.put('sandstone', u + s * (w / 2 + e + k / 2) / 2, v + h - 0.012, -0.12, w / 2 + e - k / 2, 0.23, 0.12 + out + 0.012, { c: 0.012, tint }); F.put('sandstone', u, v + h - 0.025, -0.12, k, 0.29, 0.12 + out + 0.028, { c: 0.016, tint }); } else F.put(mat, u, v + h - 0.012, -0.12, w + 2 * e + (kind === 'timber' ? 0.1 : 0), e + 0.012, 0.13 + out, { c: 0.01, tint, k: 0.08 });
  }
  if (sill) { if (kind === 'timber') F.put('timber', u, v - 0.1, -0.12, w + 0.42, 0.115, 0.2, { c: 0.014, tint }); else F.moulding('sandstone', a - 0.17, c + 0.17, v - 0.118, PROFILE.sill, { tint: vary(tint, 0.08) }); }
  if (step) F.put('sandstone', u, step.v ?? v, -0.25, w + 0.34, step.h ?? 0.06, step.d ?? 0.55, { c: 0.018, tint: vary([0.86, 0.86, 0.88]) });
}

const MOOD = ['half', 'half', 'one', 'short', 'shut', 'half', 'none', 'short', 'half', 'lamp', 'one'];
/** A window of a room nobody enters: surround, recessed frame with two casements and a light above, glass, curtains, shutters. */
export function closedWindow(F, u, v, w, h, { kind = 'band', frame = 'white', shutter: sc = 'green', slats = true, deep = 0.17, open = true, tint, up = true } = {}) {
  surround(F, u, v, w, h, kind, { tint }); if (v > 2.6) F = F.square(); const color = PAINT[frame], z = -deep, S = F.sub(pose(u - w / 2, v, z));
  if (open || rnd() < 0.35) { room(F, u, v, w, h, z, MOOD[Math.floor(rnd(0, MOOD.length))]); }
  if (F.plain) { pane(F, u - w / 2, v, u + w / 2, v + h, z); for (const [x, y, a, c] of [[u, v, 0.07, h], [u - w / 2 + 0.03, v, 0.06, h], [u + w / 2 - 0.03, v, 0.06, h], [u, v + h * 0.66, w, 0.05], [u, v, w, 0.07], [u, v + h - 0.06, w, 0.06]]) F.put('paint', x, y, z, a, c, 0.03, { tint: color, c: 0, shadow: false }); }
  else {
    const f = 0.05, light = up && h > 1.15 ? h * 0.27 : 0, low = h - light, o = { tint: color, c: 0.008, k: 0.05, open: false }; for (const s of [-1, 1]) F.put('paint', u + s * (w / 2 - f / 2), v, z - 0.02, f, h, 0.055, o); F.put('paint', u, v + h - f, z - 0.02, w - 2 * f, f, 0.055, o); F.put('paint', u, v, z - 0.02, w - 2 * f, f * 0.8, 0.07, o);
    if (light) { F.put('paint', u, v + low - 0.03, z - 0.02, w - 2 * f, 0.055, 0.075, { ...o, c: 0.012 }); casement(S.sub(pose(f, low + 0.025, 0)), w - 2 * f, light - f - 0.025, color, { cols: 2, rows: 1 }); }
    const du = w / 2 - f, dv = low - f * 0.8 - 0.03, ajar = open && rnd() < 0.09 ? rnd(0.25, 0.6) : 0; casement(S.sub(pose(f, f * 0.8, 0, 0, ajar, 0)), du, dv, color, { rows: h > 1.2 ? 2 : 3 }); casement(S.sub(pose(w / 2, f * 0.8, 0)), du, dv, color, { rows: h > 1.2 ? 2 : 3 }); F.put('paint', u, v + f, z + 0.036, 0.04, dv, 0.014, { ...o, shadow: false }); F.put('iron', u + 0.012, v + dv * 0.45, z + 0.05, 0.014, 0.09, 0.02, { c: 0.003, shadow: false });
  }
  if (sc) { const slack = rnd(0, 1); shutters(F, u, v, w, h, PAINT[sc], slats, (s) => (open ? Math.PI - (slack < 0.18 && s > 0 ? rnd(0.5, 1.3) : rnd(0.03, 0.14)) : slack < 0.3 && s < 0 ? rnd(0.1, 0.35) : 0), kind); }
}

/** A house door that stays shut: stone surround, panelled or boarded leaf, light above, iron. v: the ground in front of it. */
export function closedDoor(F, u, v, w = 1.08, h = 2.5, { color = 'green', kind = 'stone', boards = false, light = true, tint, deep = 0.22 } = {}) {
  surround(F, u, v, w, h, kind, { sill: false, step: { v: v - 0.04, h: 0.16, d: 0.62 }, tint }); const P = PAINT[color], z = -deep, up = light ? 0.4 : 0, H = h - up - 0.1, base = v + 0.1, o = { tint: P, k: 0.08, open: false };
  if (F.plain) { F.put('paint', u, base, z, w, H, 0.05, o); if (up) pane(F, u - w / 2, base + H, u + w / 2, v + h, z + 0.03); return; }
  F.put('paint', u, v + 0.06, z - 0.02, w, 0.05, 0.1, { ...o, tint: [0.3, 0.26, 0.22] }); for (const s of [-1, 1]) F.put('paint', u + s * (w / 2 - 0.03), base, z - 0.02, 0.06, h - 0.1, 0.085, o);
  if (up) { F.put('paint', u, base + H - 0.02, z - 0.02, w - 0.12, 0.07, 0.1, { ...o, c: 0.014 }); room(F, u, base + H + 0.05, w - 0.12, up - 0.05, z - 0.02, 'none'); casement(F.sub(pose(u - w / 2 + 0.06, base + H + 0.05, z)), w - 0.12, up - 0.06, P, { cols: 3, rows: 1 }); }
  const W = w - 0.13; if (boards) { const n = Math.round(W / 0.15); for (let i = 0; i < n; i++) F.put('paint', u + ((i + 0.5) / n - 0.5) * W, base, z, W / n - 0.005, H - 0.04, 0.045, { ...o, k: 0.16, c: 0.007 }); for (const y of [0.16, 0.8]) F.put('iron', u - W * 0.12, base + H * y, z + 0.046, W * 0.74, 0.045, 0.008, { c: 0.002 }); }
  else {
    F.put('paint', u, base, z, W, H - 0.03, 0.03, o); const s = 0.12, st = { ...o, c: 0.009 }; for (const x of [-1, 0, 1]) F.put('paint', u + x * (W / 2 - s / 2), base, z + 0.03, s, H - 0.03, 0.022, st); for (const y of [0, H * 0.4, H * 0.74, H - 0.15]) F.put('paint', u, base + y, z + 0.03, W, y ? 0.13 : 0.2, 0.016, st);
    for (const x of [-1, 1]) for (const [y0, y1] of [[0.2, H * 0.4], [H * 0.4 + 0.13, H * 0.74], [H * 0.74 + 0.13, H - 0.15]]) F.put('paint', u + x * W / 4, base + y0 + 0.04, z + 0.028, W / 2 - s * 1.5 - 0.06, y1 - y0 - 0.08, 0.018, { ...o, c: 0.016 });
    F.put('iron', u, base + H * 0.42, z + 0.05, 0.26, 0.05, 0.008, { c: 0.002 });
  }
  F.put('iron', u + W / 2 - 0.07, base + H * 0.43, z + 0.05, 0.045, 0.2, 0.008, { c: 0.002 }); F.put('iron', u + W / 2 - 0.12, base + H * 0.5, z + 0.095, 0.14, 0.02, 0.018, { c: 0.005 }); F.put('iron', u + W / 2 - 0.07, base + H * 0.5, z + 0.055, 0.018, 0.018, 0.05, { c: 0 });
}

/** Shop front of painted timber: display windows on both sides of a door, a board for the name above. Returns the middle of the board. */
export function shopFront(F, u, ground, W, { color = 'green', shut = 'blind', h = 2.95, deep = 0.32, side = 0 } = {}) {
  const P = PAINT[color], o = { tint: P, k: 0.07, c: 0.012, open: false }, z = -deep + 0.1, door = 1.05, wide = (W - door - 0.72) / 2, x0 = u - W / 2, v = ground, top = v + h - 0.5, put = (x, y, w, du, dv, dw, more) => F.put('paint', x, y, w, du, dv, dw, { ...o, ...more });
  for (const x of [x0 + 0.09, u - door / 2 - 0.09, u + door / 2 + 0.09, x0 + W - 0.09]) { put(x, v, -deep, 0.18, h - 0.5, deep + 0.05); put(x, v, 0.05, 0.22, 0.3, 0.02); put(x, top - 0.12, 0.05, 0.22, 0.12, 0.025); if (!F.plain) for (const s of [-0.035, 0.035]) put(x + s, v + 0.4, 0.05, 0.02, h - 1.1, 0.01, { c: 0.004 }); }
  for (const s of [-1, 1]) {
    const c = u + s * (door / 2 + 0.18 + wide / 2), low = v + 0.62; put(c, v + 0.02, z - 0.02, wide, 0.6, 0.06); if (!F.plain) for (const k of [-1, 1]) put(c + k * wide / 4, v + 0.16, z + 0.03, wide / 2 - 0.14, 0.34, 0.02, { c: 0.016 }); put(c, low - 0.04, z - 0.05, wide + 0.04, 0.07, 0.2, { c: 0.02 });
    room(F, c, low, wide, top - low, z - 0.35, 'none'); F.put('planks', c, low, z - 0.62, wide, 0.03, 0.6, { c: 0, tint: [0.5, 0.45, 0.4] });
    for (const k of F.plain ? [0] : [-1, 0, 1]) put(c + k * wide / 3.2, low, z - 0.01, 0.045, top - low, 0.05, { c: 0.01 }); put(c, top - 0.42, z - 0.01, wide, 0.045, 0.044); pane(F, c - wide / 2, low, c + wide / 2, top, z + 0.012);
    if (shut === 'blind' || (shut === 'boards' && s < 0)) { const drop = (top - low) * rnd(0.3, 0.85), n = F.plain ? 1 : Math.round(drop / 0.11); for (let i = 0; i < n; i++) F.put('cloth', c, top - (i + 1) * drop / n, z - 0.07, wide - 0.06, drop / n, 0.012, { tint: [0.55, 0.5, 0.4], c: 0, k: 0.05, open: false }); }
    if (shut === 'boards' && s > 0) for (let i = 0; i < 5; i++) F.put('planks', c + rnd(-0.05, 0.05), low + 0.05 + i * (top - low) / 5.4, z + 0.09 + (i % 2) * 0.02, wide + rnd(-0.1, 0.16), 0.17, 0.024, { rz: rnd(-0.05, 0.05), c: 0.004, k: 0.3, open: false });
  }
  const D = F.sub(pose(u, v, z - 0.12)); D.put('paint', 0, 0.05, 0, door - 0.02, 0.85, 0.045, o); D.put('paint', 0, 0.2, 0.045, door - 0.34, 0.55, 0.016, { ...o, c: 0.014 }); room(F, u, v + 0.9, door - 0.1, top - v - 0.9, z - 0.3, 'none'); casement(D.sub(pose(-door / 2 + 0.01, 0.9, 0)), door - 0.02, 1.25, P, { cols: 2, rows: 1, bar: 0.09 }); casement(D.sub(pose(-door / 2 + 0.01, 2.17, 0)), door - 0.02, top - v - 2.17, P, { cols: 2, rows: 1 });
  D.put('iron', door / 2 - 0.09, 1.0, 0.05, 0.03, 0.26, 0.03, { c: 0.01, open: false }); F.put('sandstone', u, v - 0.06, -deep, door + 0.3, 0.13, deep + 0.32, { c: 0.02 });
  put(u, top, -deep, W, 0.1, deep + 0.07); put(u, top + 0.1, -0.05, W, 0.4, 0.1); F.moulding('paint', x0 - 0.04, x0 + W + 0.04, top + 0.5, PROFILE.hood, { tint: P }); return { v: top + 0.31, w: 0.056, wide: W - 0.3, tall: 0.34 };
}

/** Gate of planks in a stone frame: the closed ends of the quarter and coach houses. */
export function gateLeaves(F, u, v, w, h, { color = null, deep = 0.3 } = {}) {
  const mat = color ? 'paint' : 'planks', tint = color ? PAINT[color] : [0.82, 0.78, 0.74], z = -deep, n = F.plain ? 6 : Math.round(w / 0.19); for (let i = 0; i < n; i++) F.put(mat, u + ((i + 0.5) / n - 0.5) * w, v + rnd(0.02, 0.05), z, w / n - 0.008, h - 0.04, 0.05, { c: 0.008, k: 0.22, tint, open: false });
  for (const s of [-1, 1]) for (const y of [0.12, 0.5, 0.86]) { F.put('timber', u + s * w / 4, v + h * y, z + 0.05, w / 2 - 0.08, 0.17, 0.05, { c: 0.012, open: false }); F.put('iron', u + s * (w / 4 + 0.06), v + h * y + 0.05, z + 0.1, w / 2 - 0.16, 0.06, 0.01, { c: 0.002 }); if (!F.plain) for (let i = 0; i < 5; i++) F.put('iron', u + s * (0.24 + i * (w / 2 - 0.4) / 4), v + h * y + 0.065, z + 0.108, 0.03, 0.03, 0.012, { c: 0.008, shadow: false }); }
  F.put('timber', u, v + h * 0.42, z + 0.1, w * 0.5, 0.18, 0.12, { c: 0.02, open: false }); for (const s of [-1, 1]) F.put('iron', u + s * w * 0.16, v + h * 0.42 - 0.03, z + 0.09, 0.07, 0.24, 0.15, { c: 0.01 }); F.put('iron', u, v + 0.1, z + 0.05, 0.1, h - 0.3, 0.02, { c: 0.004 });
}
export { casement, room, shutters };
