// Small shader additions for the Salzwerk on top of MeshStandardMaterial (rules: docs/GPU-SAFETY.md, no loops, plain 2D pictures, nothing divided by zero). Everything varies by place in the world.
import * as THREE from 'three';
const NOISE = (f) => /* glsl */`float ${f}c(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float ${f}(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(${f}c(i), ${f}c(i + vec3(1.,0.,0.)), f.x), mix(${f}c(i + vec3(0.,1.,0.)), ${f}c(i + vec3(1.,1.,0.)), f.x), f.y), mix(mix(${f}c(i + vec3(0.,0.,1.)), ${f}c(i + vec3(1.,0.,1.)), f.x), mix(${f}c(i + vec3(0.,1.,1.)), ${f}c(i + vec3(1.,1.,1.)), f.x), f.y), f.z); }`;
function place(s, more) {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSP, vSN;').replace('#include <project_vertex>', `#include <project_vertex>
vec4 swPos = vec4(transformed, 1.); vec3 swN = objectNormal;
#ifdef USE_INSTANCING
swPos = instanceMatrix * swPos; swN = mat3(instanceMatrix) * swN;
#endif
vSP = (modelMatrix * swPos).xyz; vSN = mat3(modelMatrix) * swN;`);
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vSP, vSN; ${more}`);
}
/** Asphalt that was opened and closed again: rectangular patches of darker, finer tar with a sealed seam. Goes on top of buildSurface(). */
export function patched(m) {
  const before = m.onBeforeCompile; m.onBeforeCompile = (s, r) => {
    before(s, r); s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', /* glsl */`#include <map_fragment>
{ vec2 q = vWP.xz / 6.3 + .31, id = floor(q), at = (q - id - .5) * 6.3, ext = vec2(.45 + h3(vec3(id, 5.)) * 1.5, .35 + h3(vec3(id, 7.)) * .8), mid = (vec2(h3(vec3(id, 11.)), h3(vec3(id, 13.))) - .5) * (6.2 - 2. * ext), d = abs(at - mid) - ext;
float blur = max(length(fwidth(vWP.xz)), 1e-4), e = max(d.x, d.y) + (n3(vec3(vWP.xz * 8., 1.)) - .5) * .03, on = step(.52, h3(vec3(id, 3.))) * step(.8, vWN.y), body = (1. - smoothstep(-.004 - blur, .004 + blur, e)) * on, seam = (1. - smoothstep(.018, .03 + blur, abs(e))) * on * min(1., .05 / blur);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(.333))) * mix(.5, .72, h3(vec3(id, 17.))), body); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.012), seam * .85); }`);
  };
  m.customProgramCacheKey = () => 'salzwerk-asphalt'; return m;
}
/** Floor of the wet halls: the dried salt lies as fine dust with grains, not as soft blots. Goes on top of buildSurface(). */
export function dusty(m) {
  const before = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { before(s, r); s.fragmentShader = s.fragmentShader.replace('smoothstep(.36,.68,fine*.6+mid*.4)', '(.25 + .75 * smoothstep(.36, .8, fine * .2 + mid * .4 + mix(n3(vec3(vWP.xz * 27., 6.)), .5, smoothstep(.008, .03, blur)) * .4))'); };
  m.customProgramCacheKey = () => 'salzwerk-hall-floor'; return m;
}
/** Boards laid by b.board(): the whole number in the picture's cross direction is the number of the board, so that each one has its own tone. grey: years in the weather */
export function boards(m, grey) {
  m.onBeforeCompile = (s) => {
    s.uniforms.uGrey = { value: grey }; place(s, `uniform float uGrey; ${NOISE('bo')}`);
    s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', /* glsl */`#include <map_fragment>
vec2 bi = floor(vMapUv * .125 + 1e-3); float ba = boc(vec3(bi, 2.7)), bb = boc(vec3(bi.yx, 9.1)), broad = bo(vSP * 1.7), fine = bo(vSP * 9.) * .6 + bo(vSP * 37.) * .4, foot = 1. - smoothstep(0., .35, vSP.y), up = step(.7, vSN.y);
diffuseColor.rgb *= mix(.56, 1.2, ba); diffuseColor.rgb *= mix(vec3(1.05, .97, .86), vec3(.96, 1., 1.05), bb); float lum = dot(diffuseColor.rgb, vec3(.3, .5, .2)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(lum) * vec3(1., .97, .9), clamp(uGrey * (.45 + broad * .8), 0., 1.));
float dirt = clamp(smoothstep(.5, .85, broad * .6 + fine * .4) * .6 + foot * .35 * fine + up * smoothstep(.4, .7, fine) * .25, 0., 1.); diffuseColor.rgb *= mix(vec3(1.), vec3(.5, .42, .32), dirt * mix(.55, .9, uGrey));`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(texture2D(roughnessMap, vMapUv).g * mix(.8, 1.15, uGrey) + dirt * .2, .2, 1.);');
  };
  m.customProgramCacheKey = () => 'salzwerk-boards'; return m;
}
/** Clear window glass that has not been cleaned since the works closed: haze, runs, more salt dust in the corners below. */
export function dirtyGlass(phone) {
  const m = new THREE.MeshStandardMaterial({ color: 0xc4ccc6, roughness: 0.12, metalness: 0, transparent: true, opacity: phone ? 0.3 : 1, side: THREE.DoubleSide, depthWrite: false }); if (phone) return m;
  m.onBeforeCompile = (s) => {
    place(s, NOISE('gg')); s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', /* glsl */`float haze = gg(vSP * 1.3) * .5 + gg(vSP * 5.) * .3 + gg(vSP * 23.) * .2, run = gg(vec3(vSP.x * 26., vSP.y * 1.1, vSP.z * 26.)), film = clamp(.1 + smoothstep(.3, .95, haze) * .34 + smoothstep(.5, .95, run) * .2, 0., 1.);
diffuseColor.rgb *= mix(vec3(.3, .36, .33), vec3(1.05, 1.02, .94), film); diffuseColor.a = .1 + film * .55;`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(.05, .75, film);');
  };
  m.customProgramCacheKey = () => 'salzwerk-glass'; return m;
}
/** Salt that dried on: white crystals, yellow brown where iron water ran, wet and grey below. For heaps, crusts at pans and pipes, sacks that burst. */
export function crusted(m) {
  m.onBeforeCompile = (s) => {
    place(s, NOISE('cr')); s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', /* glsl */`float grain = dot(texture2D(map, vMapUv).rgb, vec3(.333)), clump = cr(vSP * 7.) * .5 + cr(vSP * 19.) * .3 + cr(vSP * 61.) * .2, wide = cr(vSP * .9) * .6 + cr(vSP * 2.7) * .4, iron = smoothstep(.6, .82, wide * .65 + cr(vec3(vSP.x * 5., vSP.y * .9, vSP.z * 5.)) * .35), damp = (1. - smoothstep(0., .28, vSP.y + (clump - .5) * .2)) * .6;
float px = max(length(dFdx(vSP)), length(dFdy(vSP))), spark = step(.93, crc(floor(vSP * 420.))) * (1. - smoothstep(.0012, .004, px)); diffuseColor.rgb = vec3(.80, .79, .76) * mix(.72, 1.1, clump) * mix(.86, 1.1, clamp(grain * 2.2, 0., 1.)); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.86, .66, .42), iron * .6); diffuseColor.rgb *= mix(1., .62, damp);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(mix(.92, .45, damp), .25, spark);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{ vec3 sg = vec3(cr(vSP * 19. + 3.), cr(vSP * 19. + 17.), cr(vSP * 19. + 31.)) - .5; normal += (viewMatrix * vec4(sg, 0.)).xyz * .55 * (1. - smoothstep(.01, .05, px)); normal /= max(length(normal), 1e-6); }');
  };
  m.customProgramCacheKey = () => 'salzwerk-salt'; return m;
}
/** Lettering from the distance field of letters.webp: sharp at every size, scratched and faded with the wall. Colour per letter. */
export function lettering(map, { size, range }) {
  const m = new THREE.MeshStandardMaterial({ map, roughness: 0.62, metalness: 0, transparent: true, depthWrite: false, vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); m.name = 'salzwerk letters';
  m.onBeforeCompile = (s) => {
    place(s, NOISE('le')); s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', /* glsl */`float field = (texture2D(map, vMapUv).r - .5) * ${range.toFixed(1)}, step1 = max(length(fwidth(vMapUv)) * ${(size * 0.7).toFixed(1)}, 1e-3), wear = le(vSP * 6.) * .45 + le(vSP * 31.) * .35 + le(vSP * 120.) * .2;
diffuseColor.a = clamp(field / step1 + .5, 0., 1.) * (1. - smoothstep(.56, .68, wear) * .8) * .94; if (diffuseColor.a < .01) discard;`);
  };
  m.customProgramCacheKey = () => `salzwerk-letters-${size}`; return m;
}
