// Pure shot maths; no scene access, so the balance simulation can use the same code as the game.
import { Vector3 } from 'three';
const right = new Vector3(), up = new Vector3(), RAD = Math.PI / 180;
export function falloff(curve, d) {
  if (d <= curve[0][0]) return curve[0][1];
  for (let i = 1; i < curve.length; i++) if (d < curve[i][0]) { const [d0, m0] = curve[i - 1], [d1, m1] = curve[i]; return m0 + ((m1 - m0) * (d - d0)) / (d1 - d0); }
  return curve[curve.length - 1][1];
}
export const damageAt = (s, distance, part = 'torso') => s.damage * falloff(s.falloff, distance) * (part === 'head' ? s.head : part === 'limb' ? s.limb : 1);
/** Cone half angle in radians. m = { ads 0..1, move 0..1, air bool, low bool, bloom degrees }. */
export function spreadAngle(s, m) {
  const p = s.spread, hip = (p.hip + p.move * m.move + (m.air ? p.air : 0)) * (m.low ? 0.75 : 1), ads = p.ads + (m.air ? p.air * 0.5 : 0);
  return (hip + (ads - hip) * m.ads + m.bloom * (1 - m.ads * 0.85)) * RAD;
}
/** Writes a direction inside the cone into out. Uniform over the area; pellet i of n is stratified so shotgun patterns are even. */
export function spreadDir(out, dir, angle, i = 0, n = 1, rnd = Math.random) {
  out.copy(dir); if (angle <= 0) return out;
  right.set(-dir.z, 0, dir.x); if (right.lengthSq() < 1e-8) right.set(1, 0, 0); right.normalize(); up.crossVectors(right, dir);
  const r = Math.tan(angle) * Math.sqrt((i + rnd()) / n), a = n > 1 ? i * 2.39996 + rnd() * 0.9 : rnd() * Math.PI * 2;
  return out.addScaledVector(right, Math.cos(a) * r).addScaledVector(up, Math.sin(a) * r).normalize();
}
