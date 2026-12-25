// Pure geometry, no DOM: everything in device pixels around the aim point, y down. Returns SVG path data.
const f = (n) => Math.round(n * 1000) / 1000, poly = (p) => 'M' + p.map(([x, y]) => `${f(x)} ${f(y)}`).join('L') + 'Z';
const turn = (p, quarter) => { for (let i = 0; i < quarter; i++) p = p.map(([x, y]) => [-y, x]); return p; }; // clockwise on screen
const shift = (p, x, y) => p.map(([a, b]) => [a + x, b + y]);

/** Whole number of device pixels with the parity of the screen, so a bar can sit exactly on the centre line. */
export const evenTo = (size, odd) => { const n = Math.max(odd ? 1 : 2, Math.round(size)); return n % 2 === (odd ? 1 : 0) ? n : size > n ? n + 1 : Math.max(odd ? 1 : 2, n - 1); };

/** Bar that starts at the origin and points up (0), right (1), down (2) or left (3). The outer end is cut at 45 degrees. */
export function bar(dir, length, thick, ox, oy) {
  const t = thick / 2, l = Math.round(length); return poly(shift(turn([[-t, 0], [t, 0], [t, -Math.max(1, l - thick)], [-t, -l]], dir), ox, oy));
}
/** Corner of a square, inner vertex at the origin: up-right (0), down-right (1), down-left (2), up-left (3). */
export function corner(dir, length, thick, ox, oy) {
  const l = Math.round(length), t = thick;
  return poly(shift(turn([[-l, -t], [0, -t], [t, 0], [t, l], [0, l], [0, 0], [-l, 0]], dir), ox, oy));
}
export const square = (size, ox, oy) => poly(shift([[-size / 2, -size / 2], [size / 2, -size / 2], [size / 2, size / 2], [-size / 2, size / 2]], ox, oy));

const D = Math.SQRT1_2, along = (list) => list.map(([a, b]) => [a * D - b * D, -a * D - b * D]); // a = outwards along the diagonal, b = across
/** Splinter on a diagonal, narrow towards the aim point. dir as in corner(). */
export const shard = (dir, length, thick) => poly(turn(along([[0, -thick * 0.2], [length * 0.72, -thick / 2], [length, -thick / 2], [length - thick * 0.5, thick / 2], [length * 0.72, thick / 2], [0, thick * 0.2]]), dir));
/** Small grain of salt behind the splinter: marks a headshot by shape, not only by colour. */
export const grain = (dir, at, size) => poly(turn(along([[at, -size / 2], [at + size, -size / 2], [at + size, size / 2], [at, size / 2]]), dir));

/** Piece of a ring above the origin between two angles; the thickness follows profile(angle). */
export function band(radius, from, to, profile) {
  const p = [], N = 28, at = (i) => from + ((to - from) * i) / N, put = (a, r) => p.push([Math.sin(a) * r, -Math.cos(a) * r]);
  for (let i = 0; i <= N; i++) put(at(i), radius + profile(at(i))); for (let i = N; i >= 0; i--) put(at(i), radius); return poly(p);
}
/** Arrow head above the origin, standing on the given radius. */
export const pointer = (radius, width, height) => poly([[-width / 2, -radius], [0, -radius - height * 0.12], [width / 2, -radius], [0, -radius - height]]);
