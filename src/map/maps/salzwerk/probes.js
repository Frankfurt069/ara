// What glossy things in the Salzwerk reflect: five pictures of the surroundings, taken once by tools/maps/salzwerk/probes.mjs, one below the other in public/maps/salzwerk/probes.2k.ktx2 (probes.webp for weaker cards).
// `box` is the room the picture stands in: the reflected ray is bent to its walls, so windows stand at the right place. `range` is the brightest light the picture can hold. The first one is the open air.
import * as THREE from 'three';
export const PROBES = [
  { name: 'yard', at: [-2.6, 2.2, 8.4], range: 6, box: [[-44, -0.1, -34], [44, 70, 34]] },
  { name: 'hall', at: [-26, 2.2, -14.6], range: 6, box: [[-39.8, 0.03, -31.8], [-12.2, 9.6, -8.2]] },
  { name: 'office', at: [20.4, 1.7, -21.6], range: 3, box: [[14.2, 0.02, -25.5], [28, 3.25, -14.2]] },
  { name: 'upstairs', at: [19, 5, -26.4], range: 3, box: [[14.2, 3.41, -31.8], [24, 6.4, -22]] },
  { name: 'pumps', at: [-31, 1.8, 23.4], range: 4, box: [[-39.8, 0, 16.2], [-24.2, 4.2, 29.8]] },
];
// Where a picture counts: x0, x1, z0, z1, y0, y1
const HOME = [null, [-40, -12, -32, -8, -1, 10.6], [14, 38, -32, -14, -1, 3.33], [14, 38, -32, -14, 3.33, 7.1], [-40, -24, 16, 30, -1, 4.4]];
export async function loadProbes(ctx) {
  const url = `${import.meta.env.BASE_URL}maps/salzwerk/probes`; let t = null;
  if (/high|ultra/.test(ctx.settings?.quality)) try { t = await ctx.assets.library.ktx2.loadAsync(`${url}.2k.ktx2`); } catch (e) { console.warn('[salzwerk probes]', e?.message ?? e); }
  if (t) t.minFilter = THREE.LinearMipmapLinearFilter; else { t = await new THREE.TextureLoader().loadAsync(`${url}.webp`); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; }
  t.name = 'salzwerk probes'; t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.LinearFilter; t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping; t.needsUpdate = true; return t;
}
const f = (v) => { const s = String(Math.round(v * 1e4) / 1e4); return s.includes('.') ? s : `${s}.`; }, v3 = (a) => `vec3(${a.map(f).join(', ')})`;
/** GLSL: vec3 swMirror(world position, reflected ray, roughness, brightness of the place). No loop, no index: one place after the other. `size` is the width of one picture. */
export const mirrorCode = (light) => /* glsl */`
uniform sampler2D tProbe;
vec3 swMirror(vec3 p, vec3 d, float rough, float here){
  float n = 0., top = ${f(PROBES[0].range)}, usual = ${f(light[0])}, k; vec3 at = ${v3(PROBES[0].at)}, lo = ${v3(PROBES[0].box[0])}, hi = ${v3(PROBES[0].box[1])};
${HOME.map((h, i) => (h ? `  k = step(${f(h[0])}, p.x) * step(p.x, ${f(h[1])}) * step(${f(h[2])}, p.z) * step(p.z, ${f(h[3])}) * step(${f(h[4])}, p.y) * step(p.y, ${f(h[5])}); n = mix(n, ${f(i)}, k); top = mix(top, ${f(PROBES[i].range)}, k); usual = mix(usual, ${f(light[i])}, k); at = mix(at, ${v3(PROBES[i].at)}, k); lo = mix(lo, ${v3(PROBES[i].box[0])}, k); hi = mix(hi, ${v3(PROBES[i].box[1])}, k);\n` : '')).join('')}
  vec3 q = mix(vec3(1e-4), d, step(vec3(1e-4), abs(d))), s = clamp(p, lo + .02, hi - .02), a = max((hi - s) / q, (lo - s) / q), e = s + d * min(min(a.x, a.y), a.z) - at; e /= max(length(e), 1e-4);
  /* Outside of the box, on the sea and at the houses behind the wall, there is no wall to bend to: only the direction counts, a little above the skyline of the yard. */
  vec3 far = vec3(d.x, max(d.y, .1), d.z); e = mix(e, far, smoothstep(.6, 2.5, length(p - s))); e /= max(length(e), 1e-4);
  vec3 dx = dFdx(d), dy = dFdy(d); float lod = clamp(.5 * log2(max(max(dot(dx, dx), dot(dy, dy)), pow(rough, 4.) * 1.7) * 106000. + 1.), 0., 8.), rim = .5 * exp2(lod) / 1024.;
  float v = clamp(asin(clamp(e.y, -1., 1.)) / 3.14159265 + .5, rim, 1. - rim); vec3 c = textureLod(tProbe, vec2(atan(e.z, abs(e.x) < 1e-4 ? 1e-4 : e.x) / 6.2831853 + .5, (${PROBES.length - 1}. - n + v) / ${PROBES.length}.), lod).rgb * top;
  return c * clamp(here / usual, .06, 1.7);
}`;
