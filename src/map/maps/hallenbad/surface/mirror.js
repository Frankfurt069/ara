// What glossy things in the Hallenbad reflect: the hall itself, taken once by tools/maps/hallenbad/probe.mjs (public/maps/hallenbad/probe.webp, square root of the light / RANGE).
// The shader bends the reflected ray to the walls of the hall, so windows and glass roof stand in the right place in wet tiles. No second picture is drawn in the game.
import * as THREE from 'three';
export const PROBE = [0, 1.6, 0], RANGE = 16;
export async function mirror(ctx) {
  const wide = { ultra: 2048, high: 2048 }[ctx.settings?.quality] ?? 1024, r = await fetch(`${import.meta.env.BASE_URL}maps/hallenbad/probe.webp`); if (!r.ok) throw new Error(`probe.webp ${r.status}`);
  const image = await createImageBitmap(await r.blob()), c = document.createElement('canvas'); c.width = wide; c.height = wide / 2; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(image, 0, 0, wide, wide / 2); image.close();
  const px = g.getImageData(0, 0, wide, wide / 2).data, half = new Uint16Array(px.length), table = Uint16Array.from({ length: 256 }, (_, i) => THREE.DataUtils.toHalfFloat((i / 255) ** 2 * RANGE)), one = THREE.DataUtils.toHalfFloat(1);
  for (let y = 0, h = wide / 2; y < h; y++) for (let x = 0; x < wide; x++) { const a = (y * wide + x) * 4, b = ((h - 1 - y) * wide + x) * 4; for (let k = 0; k < 3; k++) half[b + k] = table[px[a + k]]; half[b + 3] = one; }
  const t = new THREE.DataTexture(half, wide, wide / 2, THREE.RGBAFormat, THREE.HalfFloatType, THREE.EquirectangularReflectionMapping); t.colorSpace = THREE.LinearSRGBColorSpace; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
  const p = new THREE.PMREMGenerator(ctx.renderer), target = p.fromEquirectangular(t); p.dispose(); t.dispose(); c.width = c.height = 1; return target;
}
// Inside the hall: from the place of the pixel to the wall, then seen from the place of the probe. Elsewhere only the direction counts.
const BOX = /* glsl */`
float inHall(vec3 p){ return step(abs(p.x), 12.95) * step(abs(p.z + 1.9), 10.) ; }
vec3 toHall(vec3 d, vec3 p){
  vec3 lo = vec3(-12.9, -1.6, -11.9), hi = vec3(12.9, 8.1, 7.9), q = mix(vec3(1e-4), d, step(vec3(1e-4), abs(d))), s = clamp(p, lo + .01, hi - .01), a = max((hi - s) / q, (lo - s) / q);
  vec3 e = s + d * min(min(a.x, a.y), a.z) - vec3(${PROBE.map((v) => v.toFixed(2)).join(', ')}); return mix(d, e / max(length(e), 1e-4), inHall(p)); }`;
const FIND = 'reflectVec = transformDirectionByInverseViewMatrix( reflectVec, viewMatrix );';
export const reflecting = (shader) => shader.replace('#include <envmap_physical_pars_fragment>', () => `${BOX}\n${THREE.ShaderChunk.envmap_physical_pars_fragment.replace(FIND, `${FIND}\nreflectVec = toHall(reflectVec, cameraPosition - vViewPosition * mat3(viewMatrix));`)}`);
