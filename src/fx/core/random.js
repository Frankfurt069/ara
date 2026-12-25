// Fast random numbers and direction helpers that never allocate.
let s = 0x9e3779b9;
export function rnd() { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; }
export const seedRandom = (n) => { s = (n | 0) || 1; };
export const range = (r) => r[0] + (r[1] - r[0]) * rnd();
export const pick = (a) => a[(rnd() * a.length) | 0];

/** Writes two unit vectors perpendicular to the unit vector n into t and b. */
export function basis(n, t, b) {
  if (Math.abs(n.y) < 0.99) t.set(n.z, 0, -n.x); else t.set(1, 0, 0).addScaledVector(n, -n.x);
  t.normalize(); b.crossVectors(n, t); return t;
}
/** Random unit direction inside a cone of half-angle `angle` (radians) around axis; t and b come from basis(). */
export function inCone(axis, t, b, angle, out) {
  const c = 1 - rnd() * (1 - Math.cos(angle)), r = Math.sqrt(Math.max(0, 1 - c * c)), a = rnd() * 6.2831853, x = Math.cos(a) * r, y = Math.sin(a) * r;
  return out.set(axis.x * c + t.x * x + b.x * y, axis.y * c + t.y * x + b.y * y, axis.z * c + t.z * x + b.z * y);
}
