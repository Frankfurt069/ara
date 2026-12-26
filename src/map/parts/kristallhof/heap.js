// Shape of the salt heaps. One function for the picture and for the collision: poured cones at the angle of repose, a side the wheel loader bit into, slides that ran out over the ground, clods and crusts.
import * as THREE from 'three';
const fract = (v) => v - Math.floor(v), hash = (x, y) => fract(Math.sin(x * 127.1 + y * 311.7) * 43758.5453), smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (hash(i, j) * (1 - a) + hash(i + 1, j) * a) * (1 - b) + (hash(i, j + 1) * (1 - a) + hash(i + 1, j + 1) * a) * b; };
/** form(heap, index) -> { height(x, z), reach(angle) }, x and z from the middle of the heap */
export function form({ r, h }, k, bite) {
  const o = k * 17.3, reach = (a) => r * (0.875 + 0.075 * Math.sin(a * 3 + o) + 0.045 * Math.sin(a * 7 + o * 2) + 0.05 * noise(Math.cos(a) * 2.4 + o, Math.sin(a) * 2.4 + 5)), slope = (h / r) * 1.17;
  // Three pours a little beside each other make a ridge instead of one point
  const tops = [[0, 0, 1], [Math.cos(o) * r * 0.24, Math.sin(o) * r * 0.24, 0.86], [Math.cos(o + 2.6) * r * 0.3, Math.sin(o + 2.6) * r * 0.3, 0.7]], ca = Math.cos(bite), sa = Math.sin(bite);
  const height = (x, z, fine = true) => {
    const d = Math.hypot(x, z), a = Math.atan2(z, x), R = reach(a), f = d / R; if (f >= 1) return 0; let y = 0; for (const [tx, tz, s] of tops) { const q = Math.hypot(x - tx, z - tz), c = h * s - Math.max(0, Math.sqrt(q * q + 0.09) - 0.3) * slope; y = Math.max(y, c) + 0.12 * Math.exp(-Math.abs(y - c) * 7); }
    // The cone runs out flat towards its rim
    const rim = h * 0.62 * (1 - f) ** 0.82; y = y < rim ? y : rim + (y - rim) * smooth(0.02, 0.4, 1 - f); y = Math.min(y, h * 1.02 * (1 - f) ** 0.62);
    // Bite of the loader: a steep face, loose salt fallen down before it
    const u = x * ca + z * sa, v = -x * sa + z * ca, face = r * 0.42 + 0.5 * (noise(v * 1.1 + o, 3) - 0.5) + v * v * 0.055, cut = smooth(face - 0.16, face + 0.24, u) * smooth(r * 0.72, r * 0.5, Math.abs(v)); y = y * (1 - cut) + Math.min(y, 0.42 * Math.max(0, 1 - (u - face) / (r * 0.5)) + 0.1 * (1 - f)) * cut;
    // Slides: shallow gullies down the slope with a little fan at the end
    const g = noise(a * 5 + o, d * 0.35), run = smooth(0.52, 0.8, g) * smooth(0.12, 0.4, f) * smooth(1, 0.72, f); y -= 0.11 * run * (1 - cut); const lumps = (noise(x * 1.9 + o, z * 1.9) - 0.5) * 0.16 + (noise(x * 4.7, z * 4.7 + o) - 0.5) * 0.07; y += lumps * smooth(0, 0.35, 1 - f);
    if (fine) { const c = noise(x * 13 + o, z * 13), e = noise(x * 27, z * 27 + o); y += (Math.max(0, c - 0.62) * 0.11 + (e - 0.5) * 0.016) * smooth(0, 0.12, 1 - f); }
    return Math.max(0, y) + 0.004;
  };
  return { height, reach, bite };
}
/** Rings from the middle to the rim, closer together towards the foot. sink: how far the rim dips below the ground */
export function mesh(F, rings, sectors, { fine = true, sink = 0.03, skirt = 0.06 } = {}) {
  const pos = [], uv = [], idx = [], ring = (i) => { const t = i / rings; return t * (1.28 - 0.28 * t); }, at = (i, j) => { const a = (j / sectors) * Math.PI * 2, R = F.reach(a), d = R * ring(i), x = Math.cos(a) * d, z = Math.sin(a) * d; return i === rings ? [Math.cos(a) * (R + skirt), -sink, Math.sin(a) * (R + skirt)] : [x, F.height(x, z, fine), z]; };
  for (let i = 0; i <= rings; i++) for (let j = 0; j <= sectors; j++) { const p = at(i, j); pos.push(...p); uv.push(p[0] / 0.8, (p[2] + p[1] * 0.9) / 0.8); }
  for (let i = 0; i < rings; i++) for (let j = 0; j < sectors; j++) { const a = i * (sectors + 1) + j, b = a + sectors + 1; if (i) idx.push(a, a + 1, b + 1); idx.push(a, b + 1, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  // Slopes from the shape itself, so that the seam of the last sector does not show
  const nor = new Float32Array(pos.length), e = 0.045; for (let k = 0; k < pos.length; k += 3) { const x = pos[k], z = pos[k + 2], nx = F.height(x - e, z, fine) - F.height(x + e, z, fine), nz = F.height(x, z - e, fine) - F.height(x, z + e, fine), l = Math.hypot(nx, 2 * e, nz); nor[k] = nx / l; nor[k + 1] = (2 * e) / l; nor[k + 2] = nz / l; }
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); return g;
}
