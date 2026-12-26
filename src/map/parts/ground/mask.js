// A picture of the whole ground, calculated from the plan: where dirt gathers, salt lies, water stands and wheels ran. The materials of surface.js read it and add the fine grain.
// red: near a wall or a heavy thing, green: salt, blue: water, alpha: tyre tracks. One texel is 10 cm.
import * as THREE from 'three';
import { wallBoxes } from './plan.js';
const STEP = 0.1, clamp = (v) => Math.min(1, Math.max(0, v)), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export function mask(L, P) {
  const X = L.bounds.x0 - 1, Z = L.bounds.z0 - 1, W = Math.round((L.bounds.x1 - L.bounds.x0 + 2) / STEP), H = Math.round((L.bounds.z1 - L.bounds.z0 + 2) / STEP), px = new Uint8Array(W * H * 4);
  const each = (x0, x1, z0, z1, f) => { for (let j = Math.max(0, Math.floor((z0 - Z) / STEP)); j <= Math.min(H - 1, Math.ceil((z1 - Z) / STEP)); j++) for (let i = Math.max(0, Math.floor((x0 - X) / STEP)); i <= Math.min(W - 1, Math.ceil((x1 - X) / STEP)); i++) f(X + (i + 0.5) * STEP, Z + (j + 0.5) * STEP, (j * W + i) * 4); };
  const most = (k, v) => { const b = Math.round(clamp(v) * 255); if (b > px[k]) px[k] = b; }, more = (k, v) => { px[k] = Math.min(255, px[k] + Math.round(clamp(v) * 255)); };
  for (const w of wallBoxes(L)) each(w.x0 - 1.4, w.x1 + 1.4, w.z0 - 1.4, w.z1 + 1.4, (x, z, k) => { const d = Math.hypot(Math.max(w.x0 - x, x - w.x1, 0), Math.max(w.z0 - z, z - w.z1, 0)); most(k, (1 - d / 1.4) ** 1.5); most(k + 1, 0.55 * (1 - d / 1.1)); });
  for (const [a, b, w, d, c, s, h] of P.things) { const R = Math.hypot(w, d) + 0.8, reach = h > 1 ? 0.75 : 0.45; each(a - R, a + R, b - R, b + R, (x, z, k) => { const dx = x - a, dz = z - b, q = Math.hypot(Math.max(Math.abs(dx * c - dz * s) - w, 0), Math.max(Math.abs(dx * s + dz * c) - d, 0)); most(k, 0.9 * (1 - q / reach) ** 1.3); most(k + 1, 0.38 * (1 - q / 0.6)); }); }
  // Salt: under and around the heaps, below the conveyor belt that let it fall, in front of the docks, blown to the west
  for (const h of L.heaps) { const R = h.r + 3.2; each(h.x - R - 1.5, h.x + R, h.z - R, h.z + R, (x, z, k) => { const dx = x - h.x, dz = z - h.z, d = Math.hypot(dx < 0 ? dx * 0.8 : dx, dz) - h.r; most(k + 1, d < -0.25 ? 1 : Math.max(0, 1 - (d + 0.25) / 3.2) ** 1.7 * 0.96); }); }
  const f = L.foerderbruecke; each(f.x0 - 6, f.x1 + 4, f.beltZ - 1.8, f.beltZ + 1.8, (x, z, k) => { const d = Math.abs(z - f.beltZ) / 1.7, e = x < f.x0 ? (f.x0 - x) / 6 : x > f.x1 ? (x - f.x1) / 4 : 0; most(k + 1, 0.62 * (1 - d) * (1 - e)); });
  for (const [x0, z0, r] of [[-32, -7, 2.2], [-18, -7, 2.6], [-11, -21.5, 2.4], [1.5, 28.6, 2.6], [40, 7, 2.6], [-22.6, 9.4, 1.6]]) each(x0 - r, x0 + r, z0 - r, z0 + r, (x, z, k) => most(k + 1, 0.6 * (1 - Math.hypot(x - x0, z - z0) / r)));
  // Water: the puddles of the layout, a thread along the drains, what stands in the holes
  for (const [x0, z0, r] of L.ground.puddles) each(x0 - r * 1.5, x0 + r * 1.5, z0 - r * 1.5, z0 + r * 1.5, (x, z, k) => { const a = Math.atan2(z - z0, x - x0), d = Math.hypot(x - x0, (z - z0) * 1.25) / (r * (1 + 0.16 * Math.sin(a * 2 + x0) + 0.1 * Math.sin(a * 5 + z0))); most(k + 2, 1 - smooth(0.25, 1.4, d)); });
  for (const d of P.drains) each(d.x0 - 0.5, d.x1 + 0.5, d.z0 - 0.5, d.z1 + 0.5, (x, z, k) => { const q = Math.max(d.x0 - x, x - d.x1, d.z0 - z, z - d.z1, 0); most(k + 2, 0.4 * (1 - q / 0.5)); most(k, 0.5 * (1 - q / 0.35)); });
  for (const h of P.holes) each(h.x - 1.2, h.x + 1.2, h.z - 1.2, h.z + 1.2, (x, z, k) => most(k + 2, 0.5 * (1 - Math.hypot(x - h.x, z - h.z) / 1.2)));
  // Tyre tracks: two bands along a smooth line; where many lines meet they add up
  for (const [pts, half, wide, strength] of P.tracks) {
    const c = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal'), n = Math.round(c.getLength() / 0.07), layer = new Map(), p = new THREE.Vector3(), t = new THREE.Vector3();
    for (let i = 0; i <= n; i++) { c.getPoint(i / n, p); c.getTangent(i / n, t); const fade = smooth(0, 0.04, i / n) * smooth(0, 0.08, 1 - i / n); for (const s of [-1, 1]) { const a = p.x - t.z * half * s, b = p.z + t.x * half * s; each(a - wide, a + wide, b - wide, b + wide, (x, z, k) => { const v = (1 - smooth(0.55, 1, Math.hypot(x - a, z - b) / (wide / 2 + 0.06))) * strength * fade; if (v > (layer.get(k) ?? 0)) layer.set(k, v); }); } }
    for (const [k, v] of layer) more(k + 3, v * 0.62);
  }
  const t = new THREE.DataTexture(px, W, H, THREE.RGBAFormat); t.name = 'salzwerk ground mask'; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return { texture: t, frame: new THREE.Vector4(X, Z, 1 / (W * STEP), 1 / (H * STEP)) };
}
