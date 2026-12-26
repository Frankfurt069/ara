// What stands in the puddles: for every puddle of the layout one strip of the picture maps/salzwerk/textures/puddles.webp, seen from its own middle, all around and from the horizon to 60 degrees up
// (square root of the light / RANGE). Taken by tools/maps/salzwerk/puddles.mjs; no second picture is drawn in the game. Higher up the sky of the map takes over.
import * as THREE from 'three';
export const RANGE = 16, HIGH = Math.PI / 3, ROW = 256, WIDE = 1536;
const FILES = (kit) => ({ 'maps/salzwerk/textures/puddles': [['maps/salzwerk/textures/puddles.webp', 1024], ['maps/salzwerk/textures/puddles.big.webp', 2048]] }), f = (v) => { const s = String(Math.round(v * 1000) / 1000); return s.includes('.') ? s : `${s}.`; };
/** { uniforms, declare, code } for the ground of a layout; code goes behind lights_fragment_end */
export function puddles(assets, L) {
  const list = L.ground.puddles, n = list.length; if (assets.library?.manifest) Object.assign(assets.library.manifest.files, FILES()); const t = assets.texture('maps/salzwerk/textures/puddles.webp'); t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping; t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.LinearFilter; t.anisotropy = 1;
  // Nearest puddle, written out one after the other: no loop, no index
  const pick = list.map(([x, z, r], i) => `pt = vec3(${f(x)}, ${f(z)}, ${f(r)}); pd = length(vP.xz - pt.xy) / pt.z; pk = step(pd, pb.x); pb = mix(pb, vec2(pd, ${f(i)}), pk); pc = mix(pc, pt.xy, pk);`).join('\n');
  return { uniforms: { tPuddle: t }, declare: 'uniform sampler2D tPuddle;', code: /* glsl */`
{ vec3 pt; float pd, pk; vec2 pb = vec2(9., 0.), pc = vec2(0.);
${pick}
vec3 pv = normalize(cameraPosition - vP), pn = normalize((vec4(normal, 0.) * viewMatrix).xyz), pr = reflect(-pv, pn); pr.y = max(pr.y, .002); pr = pr * 13. + vec3(vP.x - pc.x, 0., vP.z - pc.y); pr /= max(length(pr), 1e-4);
float pu = atan(pr.z, abs(pr.x) < 1e-4 ? 1e-4 : pr.x) / 6.2831853 + .5, pe = asin(clamp(pr.y, 0., 1.)) / ${f(HIGH)}, pw = gPool * (1. - smoothstep(1.7, 2.3, pb.x)) * (1. - smoothstep(.8, .97, pe));
vec3 pl = texture2D(tPuddle, vec2(pu, 1. - (pb.y + 1. - clamp(pe, .004, .996)) / ${f(n)})).rgb; pl *= pl * ${f(RANGE)}; float pf = .035 + .965 * pow(1. - clamp(dot(pv, pn), 0., 1.), 5.);
reflectedLight.indirectSpecular = mix(reflectedLight.indirectSpecular, pl * pf, pw); }` };
}
