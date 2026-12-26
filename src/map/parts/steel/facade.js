// Pieces of outside walls: a wall seen from its outer face, its core with real reveals, and what a mason or a locksmith put on it.
import { writing } from '../../salzwerk/shapes.js';
/** A wall with its outer side: s runs along the wall, y up from the ground, d out of its face (negative = into the wall). out: 1 or -1 on the other axis */
export function facing(b, w, out) {
  const x = w.axis === 'x', skin = w.at + out * w.t / 2;
  return { w, out, b, plain: b.plain, y0: w.y, y1: w.y + w.h, openings: w.openings ?? [],
    put: (mat, s0, s1, y0, y1, d0, d1, o) => b.along(w.axis, mat, s0, s1, y0, y1, skin + out * d0, skin + out * d1, o),
    point: (s, y, d) => (x ? [s, y, skin + out * d] : [skin + out * d, y, s]),
    /** a frame that stands on the face: its z looks outwards */
    frame: (s, y, d = 0) => (x ? b.at(s, y, skin + out * d, out > 0 ? 0 : Math.PI) : b.at(skin + out * d, y, s, out > 0 ? Math.PI / 2 : -Math.PI / 2)), face: x ? (out > 0 ? 'south' : 'north') : out > 0 ? 'east' : 'west',
    clear: (s0, s1, lo = 0, hi = 99) => (w.openings ?? []).every(([a, e, l, h]) => s1 < a - 0.2 || s0 > e + 0.2 || hi < w.y + l - 0.2 || lo > w.y + h + 0.35) };
}
const M = 0.06, E = 0.12, DEEP = 0.12;
/** Core with its openings. Inside everything lies where the stand-in had it (frames 6 cm proud), outside the masonry runs 12 cm deep into the reveal. */
export function shell(F, mat, { plinth = 0.5, foot = 'sfTrim', blind = [], fill = 'sfBrickWall' } = {}) {
  const { w, put } = F, t = w.t, h = w.h, y = w.y, all = [...F.openings, ...blind].sort((a, c) => a[0] - c[0]); let cur = w.from, at = w.from;
  const base = (a, c) => { if (y || c - a < 0.05) return; put(foot, a + 0.006, c - 0.006, -0.057, plinth, -t / 2, 0.061, { bevel: 0.02 }); put('concreteDark', a + 0.014, c - 0.014, -0.09, 0.45, -t - 0.05, -t / 2); }, seg = (a, c, lo, hi) => c - a > 0.01 && hi - lo > 0.01 && put(mat, a, c, y + (lo || y ? lo : -0.02), y + hi, -t, 0);
  for (const [a, c, lo, hi, kind] of all) {
    seg(cur, a - M, 0, h); seg(a - M, c + M, 0, lo > 0.1 ? lo - 0.05 : lo); seg(a - M, c + M, hi + 0.09, h); if (lo < 0.5) { base(at, a - E); at = c + E; }
    const low = y + lo - (lo > 0.1 ? 0.05 : 0), blindly = kind === 'blind'; put(mat, a - M, a, low, y + hi + 0.09, blindly ? -t : -DEEP, 0); put(mat, c, c + M, low, y + hi + 0.09, blindly ? -t : -DEEP, 0); cur = c + M;
    if (blindly) { put(fill, a, c, y + lo, y + hi + 0.09, -t, -0.1); continue; }
    const T = w.trim ?? 'concrete', q = { bevel: 0.008 }, Y = y + lo - (lo ? 0 : 0.018); put(T, a - E, a, Y, y + hi, -t - 0.06, -DEEP, q); put(T, c, c + E, Y, y + hi, -t - 0.06, -DEEP, q); put(T, a - E, c + E, y + hi, y + hi + 0.18, -t - 0.08, -DEEP, q); if (lo > 0.1) put(T, a - E, c + E, y + lo - 0.1, y + lo, -t - 0.11, -DEEP, q);
  }
  seg(cur, w.to, 0, h); base(at, w.to);
}
/** Flat arch of standing bricks over an opening, with a keystone */
export function soldiers(F, a, c, y, { h = 0.25, out = 0.014, key = true, mat = 'sfBrickOne' } = {}) {
  const x0 = a - 0.12, x1 = c + 0.12, n = Math.round((x1 - x0) / 0.083), step = (x1 - x0) / n, mid = Math.floor(n / 2), { b } = F; if (F.plain) { F.put(mat, x0, x1, y, y + h, -DEEP, out); return; }
  F.put('sfTrim', x0, x1, y + 0.009, y + h - 0.009, -DEEP, 0.005, { shadow: false });
  for (let i = 0; i < n; i++) { if (key && Math.abs(i - mid) < 1.5) continue; const s = x0 + (i + 0.5) * step, lean = ((s - (a + c) / 2) / (x1 - x0)) * 0.42, f = F.frame(s, y, 0), dir = F.w.axis === 'x' ? F.out : -F.out; f.box(mat, 0, b.random(-0.004, 0.002), out / 2 - 0.0175 + b.random(-0.003, 0.003), step - 0.011, h, 0.05, { rotZ: -lean * dir, shadow: false }); }
  if (key) { const s = x0 + (mid + 0.5) * step; F.put('sfTrim', s - step * 1.45, s + step * 1.45, y - 0.012, y + h + 0.05, -DEEP, out + 0.03, { bevel: 0.012 }); }
}
/** Sloping sill with a nose, on two small consoles */
export function sill(F, a, c, y, { mat = 'sfTrim', out = 0.1, zinc = false } = {}) {
  const f = F.frame((a + c) / 2, y, 0), l = c - a + 0.24; f.box(mat, 0, -0.105, (out - DEEP) / 2, l, 0.09, out + DEEP, { bevel: 0.012 });
  if (zinc) { f.box('galvanisedOld', 0, -0.015, (out - DEEP) / 2 + 0.012, l - 0.02, 0.008, out + DEEP + 0.03, { rotX: 0.09, shadow: false }); f.box('galvanisedOld', 0, -0.05, out + 0.022, l - 0.02, 0.034, 0.006, { shadow: false }); }
  if (!F.plain) for (const s of [-1, 1]) f.box(mat, s * (l / 2 - 0.16), -0.2, out * 0.4 - 0.02, 0.1, 0.1, out * 0.8, { bevel: 0.012 });
}
/** Bolted steel beam over a gate */
export function beam(F, a, c, y, { mat = 'steel', h = 0.24 } = {}) {
  const x0 = a - 0.3, x1 = c + 0.3; F.put(mat, x0, x1, y, y + 0.016, -DEEP, 0.075, { bevel: 0.003 }); F.put(mat, x0, x1, y + h - 0.016, y + h, -DEEP, 0.075, { bevel: 0.003 }); F.put(mat, x0 + 0.004, x1 - 0.004, y + 0.016, y + h - 0.016, -DEEP, 0.012);
  if (!F.plain) for (let s = x0 + 0.12, k = 0; s < x1; s += 0.42, k++) { F.frame(s, y + h / 2, 0.012).bolt(mat, [0, 0, 0], [0, 0, 1], { r: 0.014 }); if (k % 3 === 0) F.put(mat, s + 0.12, s + 0.132, y + 0.016, y + h - 0.016, 0.012, 0.07, { shadow: false }); }
}
/** Tie plate of a wall anchor: two crossed flat irons and a nut */
export function anchor(F, s, y, r = 0.32) { const f = F.frame(s, y, 0.004); for (const [k, turn] of [[0, 0.78], [1, -0.78]]) f.box('rust', 0, -0.0325, 0.006 + k * 0.012, r * 2, 0.065, 0.012, { rotZ: turn, shadow: false }); f.bolt('rust', [0, 0, 0.024], [0, 0, 1], { r: 0.026 }); }
/** Louvred vent with a frame */
export function vent(F, s, y, w = 0.5, h = 0.4, mat = 'galvanisedOld') {
  const f = F.frame(s, y, 0); f.box('sfDark', 0, 0.02, 0.004, w - 0.04, h - 0.04, 0.008, { shadow: false }); for (const k of [-1, 1]) f.box(mat, k * (w / 2 - 0.015), 0, 0.025, 0.03, h, 0.05, { bevel: 0.003 }); for (const k of [0, h - 0.03]) f.box(mat, 0, k, 0.025, w - 0.06, 0.03, 0.05, { bevel: 0.003 });
  const n = Math.max(3, Math.round(h / 0.062)); for (let i = 0; i < n; i++) f.box(mat, 0, 0.04 + (i * (h - 0.09)) / n, 0.03, w - 0.06, 0.004, 0.05, { rotX: 0.7, shadow: false });
}
/** Rain pipe with clamps, a cast iron foot and a shoe; the top swings `reach` metres out to the gutter */
export function rainPipe(F, s, top, { d = 0.16, reach = 0, r = 0.05, foot = 0, mat = 'galvanisedOld', low = 'sfWire' } = {}) {
  const { b } = F, P = (y, q = d) => F.point(s, y, q); b.pipe(mat, [P(1.55), P(top - (reach ? 0.75 : 0)), ...(reach ? [P(top - 0.32, d + reach), P(top, d + reach)] : [])], r, { seg: 12, bend: 0.12 }); b.pipe(low, [P(1.62), P(foot + 0.22), P(foot + 0.09, d + 0.14)], r * 1.12, { seg: 12, bend: 0.08 });
  b.lathe(low, ...P(1.5), [[r * 1.12, 0], [r * 1.42, 0.02], [r * 1.42, 0.12], [r * 1.12, 0.14]], { seg: 14 }); if (F.plain) return;
  for (let y = foot + 0.75; y < top - 0.7; y += 1.75) { b.lathe(mat, ...P(y), [[r * 1.02, 0], [r * 1.2, 0.002], [r * 1.2, 0.034], [r * 1.02, 0.036]], { seg: 14, shadow: false }); F.put(mat, s - 0.012, s + 0.012, y + 0.004, y + 0.032, 0, d - r, { shadow: false }); }
}
/** Enamel plate with writing. t = writing(ctx) */
export function plate(F, t, text, s, y, { height = 0.12, mat = 'swWhite', color = 0x20262a, d = 0, style = 'paint', w, h } = {}) {
  w ??= t.width(text, height, style) + height * 1.3; h ??= height * 2.1; F.frame(s, y, d).box(mat, 0, -h / 2, 0.008, w, h, 0.012, { bevel: 0.004 }); if (!F.plain) for (const i of [-1, 1]) for (const k of [-1, 1]) F.frame(s, y, d).bolt('swSteel', [i * (w / 2 - 0.03), k * (h / 2 - 0.03), 0.014], [0, 0, 1], { r: 0.007, washer: false }); t.put(text, ...F.point(s, y, d + 0.0145), F.face, { height, color, style });
}
export { writing };
