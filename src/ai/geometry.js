// Small ray helpers without allocation.
import * as THREE from 'three';
const ab = new THREE.Vector3(), ao = new THREE.Vector3(), centre = new THREE.Vector3();

/** Distance along the ray to a capsule from a to b, or -1. dir must be a unit vector. */
export function rayCapsule(origin, dir, a, b, radius) {
  ab.subVectors(b, a); ao.subVectors(origin, a);
  const len2 = ab.lengthSq(), dDotAb = dir.dot(ab), oDotAb = ao.dot(ab);
  const A = len2 - dDotAb * dDotAb, B = len2 * ao.dot(dir) - oDotAb * dDotAb, C = len2 * ao.lengthSq() - oDotAb * oDotAb - radius * radius * len2;
  if (A > 1e-9) {
    const h = B * B - A * C;
    if (h < 0) return -1;
    const t = (-B - Math.sqrt(h)) / A, along = oDotAb + t * dDotAb;
    if (along > 0 && along < len2) return t >= 0 ? t : -1;
    return raySphere(origin, dir, along <= 0 ? a : b, radius);
  }
  const ta = raySphere(origin, dir, a, radius), tb = raySphere(origin, dir, b, radius);
  return ta < 0 ? tb : tb < 0 ? ta : Math.min(ta, tb);
}

export function raySphere(origin, dir, c, radius) {
  centre.subVectors(origin, c);
  const b = centre.dot(dir), h = b * b - (centre.lengthSq() - radius * radius);
  if (h < 0) return -1;
  const t = -b - Math.sqrt(h);
  return t >= 0 ? t : -1;
}

/** Shortest distance from a point to a ray. */
export function rayPointDistance(origin, dir, p, maxDist = Infinity) {
  const t = Math.min(maxDist, Math.max(0, (p.x - origin.x) * dir.x + (p.y - origin.y) * dir.y + (p.z - origin.z) * dir.z));
  return Math.hypot(origin.x + dir.x * t - p.x, origin.y + dir.y * t - p.y, origin.z + dir.z * t - p.z);
}

export const flatDistance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
/** Yaw 0 looks along -Z, like the player. */
export const yawTo = (from, to) => Math.atan2(from.x - to.x, from.z - to.z);
export const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
