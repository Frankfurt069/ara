// Shaders of the Hallenbad: two families on top of MeshStandardMaterial. Everything varies by place in the world, so no wall shows a repeating picture.
//   tiled    an exact grid of tiles. Every tile takes a random tile of the picture, broken ones where the building is worn; some are gone and show the mortar bed.
//   layered  paint or plaster that has come off in places and shows a second set below; optional oil-paint dado and painted line.
// Rules (docs/GPU-SAFETY.md): fixed loops without exits, no component picked by a variable, texture() and textureGrad() only on plain 2D pictures.
import * as THREE from 'three';
const COMMON = /* glsl */`
varying vec3 vWP; varying vec3 vWN; uniform vec4 uLeaks[12]; uniform vec3 uDirt;
float gRough = 1., gAo = 1., gWet = 0.; vec3 gN = vec3(0., 0., 1.);
float h1(vec2 p){ vec3 q = fract(vec3(p.x, p.y, p.x) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec3 h3(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
float c3(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float n2(vec2 x){ vec2 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(h1(i), h1(i + vec2(1., 0.)), f.x), mix(h1(i + vec2(0., 1.)), h1(i + vec2(1., 1.)), f.x), f.y); }
float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
  return mix(mix(mix(c3(i), c3(i + vec3(1.,0.,0.)), f.x), mix(c3(i + vec3(0.,1.,0.)), c3(i + vec3(1.,1.,0.)), f.x), f.y), mix(mix(c3(i + vec3(0.,0.,1.)), c3(i + vec3(1.,0.,1.)), f.x), mix(c3(i + vec3(0.,1.,1.)), c3(i + vec3(1.,1.,1.)), f.x), f.y), f.z); }
/* Height above the floor one stands on: basin, ground, gallery. */
float above(float y){ return mix(mix(y + 1.8, y, step(-.03, y)), y - 3.4, step(3.39, y)); }
/* Wet floor around the leaks of the plan. */
float inWet(vec3 p){ return max(step(abs(p.x), 13.) * step(abs(p.z), 8.), step(13., p.x) * step(p.x, 16.1) * step(p.z, .4) * step(-8., p.z)) * step(p.y, 1.); }
float wetness(vec3 p, float up, float n){ float w = 0.; for (int i = 0; i < 12; i++) { vec4 k = uLeaks[i]; float d = length(p.xz - k.xy) / k.z; w = max(w, (1. - smoothstep(.5, 1., d + (n - .5) * .9)) * step(abs(p.y - k.w), .4)); } return w * up; }`;
const TILED = /* glsl */`
uniform vec3 uTint; uniform float uJoint; uniform vec4 uGrid, uWear; uniform sampler2D tBed;
float gone(vec2 c, float s, float blur){ return step(1. - uWear.x, n2(c * uGrid.y + s * 9.1) * .74 + mix(h1(c + s), .5, blur) * .26); }`;
const TILED_MAP = /* glsl */`
vec3 wn = vWN / max(length(vWN), 1e-4); float up = step(.75, wn.y), side = 1. - step(.5, abs(wn.y)), seed = dot(floor(wn + .5), vec3(3., 7., 13.)) + 21.;
vec2 cell = vMapUv * uGrid.x, id = floor(cell), f = cell - id; vec3 r = h3(vec3(id, seed)), q = h3(vec3(id.yx + 17., seed + 5.));
/* Where a tile gets as small as a pixel its own chance values would dance with every step: they fade to the mean, and the picture is read over several tiles. */
float sx = length(dFdx(cell)), sy = length(dFdy(cell)), blur = smoothstep(.22, .7, max(sx, sy)), px = max(length(dFdx(vWP)), length(dFdy(vWP))); r = mix(r, vec3(.5), blur);
float broad = n3(vWP * .55) * .62 + n3(vWP * 2.1) * .38, tall = above(vWP.y), low = 1. - smoothstep(0., 1.1, tall);
float worn = smoothstep(uWear.y, uWear.y + .22, n2(id * uGrid.y * .8 + seed * 3.) * .7 + r.z * .3 + low * .05), pick = step(r.y * .97 + .02, worn);
float row = floor(mix(q.x * .62, .625 + q.x * .374, pick) * uGrid.x); vec2 from = (vec2(floor(q.y * uGrid.x), uGrid.x - 1. - row) + f) / uGrid.x;
vec2 gx = dFdx(vMapUv) * (1. + 5. * smoothstep(.25, 1., sx)), gy = dFdy(vMapUv) * (1. + 5. * smoothstep(.25, 1., sy)); vec4 tc = textureGrad(map, from, gx, gy), to = textureGrad(roughnessMap, from, gx, gy); vec3 tn = textureGrad(normalMap, from, gx, gy).xyz * 2. - 1.;
float glaze = to.b; tn.xy += (r.xy - .5) * .03 * glaze + vec2(n3(vWP * 11.) - .5, n3(vWP * 11. + 7.) - .5) * .022 * glaze * (1. - smoothstep(.03, .09, px));
vec3 tint = uTint * mix(.93, 1.05, r.x) * mix(vec3(1.), vec3(.965, 1.01, 1.02), (q.z - .5) * 1.4);
vec3 c = tc.rgb * mix(vec3(mix(uJoint, 1., pick)), tint, glaze); float ro = to.g, ao = to.r;
/* A tile that has fallen off: mortar with the marks of the comb, dark along the neighbours that still hang. */
float hole = gone(id, seed, blur); vec2 near = mix(vec2(9.), f, vec2(1. - gone(id - vec2(1., 0.), seed, blur), 1. - gone(id - vec2(0., 1.), seed, blur))), far = mix(vec2(9.), 1. - f, vec2(1. - gone(id + vec2(1., 0.), seed, blur), 1. - gone(id + vec2(0., 1.), seed, blur)));
float rim = min(min(near.x, near.y), min(far.x, far.y)) * uGrid.z; vec2 bedUv = vMapUv * uGrid.w; vec3 bed = texture2D(tBed, bedUv).rgb; float turn = step(.5, h1(floor(id * .34) + seed)), comb = mix(vMapUv.x, vMapUv.y, turn) * uGrid.w * 1000., calm = 1. - smoothstep(.12, .5, fwidth(comb) * .16);
float wave = sin(comb), left = step(.36, n2(id * 1.7 + f * 1.3 + 40.)); bed *= mix(vec3(.86, .84, .8), vec3(1.25, 1.22, 1.16), n2(cell * .9)) * (1. + .16 * wave * calm * left);
c = mix(c, bed, hole); ro = mix(ro, .94, hole); ao = mix(ao, mix(.45, 1., smoothstep(0., 14., rim)), hole); c *= mix(1., mix(mix(.4, 1., smoothstep(0., 7., rim)), .88, blur), hole);
tn = mix(tn, normalize(vec3(mix(vec2(cos(comb), 0.), vec2(0., cos(comb)), turn) * .5 * calm * left, 1.)), hole); glaze *= 1. - hole;
/* Dirt: into the joints first, along the foot of walls, in runs below ledges, building dust on every floor. */
float fine = mix(n3(vWP * 7.3), .5, smoothstep(.05, .15, px)), runs = mix(n3(vec3(vWP.x * 8., vWP.y * .5, vWP.z * 8.)), .5, smoothstep(.05, .14, px)) * .55 + mix(n3(vec3(vWP.x * 31., vWP.y * .8, vWP.z * 31.)), .5, smoothstep(.009, .032, px)) * .45, grime = smoothstep(.42, .86, broad * .72 + fine * .2 + low * .2 * (1. - up) + (runs - .5) * .55 * side) * uWear.z;
c = mix(c, c * uDirt, clamp(grime * mix(1., .62, glaze), 0., 1.)); ro = mix(ro, .72, grime * .55);
float dust = up * smoothstep(.36, .8, n3(vWP * .8 + 31.) * .55 + fine * .22 + broad * .32) * uWear.w; c = mix(c, vec3(.42, .4, .36) * mix(.75, 1.1, fine), dust * .5); ro = mix(ro, .82, dust * .8); tn.xy *= 1. - dust * .35;
c *= mix(.86, 1.06, n3(vWP * .3 + 9.));
/* Where boots and barrows went and where dirty water dried up. */
float trod = up * smoothstep(.4, .72, n3(vWP * .31 + 77.) * .55 + n3(vWP * 1.4 + 12.) * .3 + fine * .15); c *= mix(vec3(1.), vec3(.6, .56, .48), trod * .8); ro = mix(ro, .6, trod * .4);
#ifdef BASIN
/* Water stood here for forty years: scum line, chalk below it, sludge where the last of it dried up. */
float line = vWP.y + .3 + (fine - .5) * .035, scum = exp(-line * line * 900.) * side + (1. - smoothstep(-.02, .0, line)) * smoothstep(-.42, 0., line) * runs * runs * .8 * side; float mud = up * (1. - smoothstep(-1.72, -1.38, vWP.y + (broad - .5) * .5 + (fine - .5) * .12));
c = mix(c, c * vec3(.5, .4, .24), clamp(scum, 0., 1.) * .85); ro = mix(ro, .8, clamp(scum, 0., 1.) * .8); c = mix(c, vec3(.75, .76, .7), (1. - smoothstep(-.4, -.05, line)) * smoothstep(.5, .8, fine * .5 + broad * .5) * .3 * side);
c = mix(c, vec3(.085, .07, .045) * (.7 + fine * .7), mud * .82); ro = mix(ro, .9, mud * .9); tn.xy *= 1. - mud * .8;
#endif
/* A damp film over the floor of hall and showers: no colour of its own, but the windows stand in it. */
float film = up * inWet(vWP) * smoothstep(.34, .62, n3(vWP * .42 + 60.) * .7 + broad * .3); c *= mix(1., .84, film); ro = mix(ro, max(ro * .42, .1), film * (1. - hole)); tn.xy *= 1. - film * .4;
gWet = wetness(vWP, up, broad * .6 + fine * .4);
#ifdef BASIN
/* Rain water stands in the deep end. */
gWet = max(gWet, up * (1. - smoothstep(-1.71, -1.55, vWP.y + (broad - .5) * .16 + (fine - .5) * .04)));
#endif
/* Rounded rims of the tiles thinner than a pixel must not sparkle: they flatten with the distance, and what still changes from pixel to pixel gets duller. */
tn.xy *= 1. - .75 * smoothstep(.03, .16, max(sx, sy)); vec3 bend = max(abs(dFdx(tn)), abs(dFdy(tn))); ro = sqrt(ro * ro + min(dot(bend, bend) * 1.2, .3));
float soak = smoothstep(.0, .5, gWet), pool = smoothstep(.45, .7, gWet); c *= mix(1., mix(.5, .72, glaze), soak); c = mix(c, c * vec3(.5, .52, .46), pool); ro = mix(mix(ro, ro * .5, soak), .035, pool); tn = normalize(mix(tn, vec3(0., 0., 1.), pool * .95));
diffuseColor.rgb *= c; gRough = ro; gAo = ao; gN = tn;`;
const LAYERED = /* glsl */`
uniform sampler2D tColor2, tNormal2, tOrm2; uniform vec4 uLayer; uniform vec4 uDado; uniform vec3 uCoat;`;
const LAYERED_MAP = /* glsl */`
vec3 wn = vWN / max(length(vWN), 1e-4); float up = step(.75, wn.y), side = 1. - step(.5, abs(wn.y)), tall = above(vWP.y);
vec4 tc = texture2D(map, vMapUv), to = texture2D(roughnessMap, vMapUv); vec3 tn = texture2D(normalMap, vMapUv).xyz * 2. - 1.;
/* A second look at another size takes the repeat out of the broad pattern. */
vec3 again = texture2D(map, vMapUv * .37 + .31).rgb; tc.rgb *= mix(vec3(1.), again / max(dot(again, vec3(.3333)) , .02) * mix(.8, 1.25, smoothstep(.1, .6, again.g)), .45);
float broad = n3(vWP * .5 + 3.) * .62 + n3(vWP * 1.7) * .38, px = max(length(dFdx(vWP)), length(dFdy(vWP))), fine = mix(n3(vWP * 6.1), .5, smoothstep(.06, .18, px)), runs = mix(n3(vec3(vWP.x * 6., vWP.y * .35, vWP.z * 6.)), .5, smoothstep(.06, .18, px)) * .45 + mix(n3(vec3(vWP.x * 19. + 5., vWP.y * .55, vWP.z * 19.)), .5, smoothstep(.016, .055, px)) * .33 + mix(n3(vec3(vWP.x * 57., vWP.y * 1.1, vWP.z * 57. + 9.)), .5, smoothstep(.005, .018, px)) * .22, aa = fwidth(tall) * .7; vec3 c = tc.rgb * uCoat; float ro = to.g, ao = to.r;
float oil = (1. - smoothstep(uDado.w - .004 - aa, uDado.w + .004 + aa, tall)) * side * step(.01, uDado.w); c = mix(c, uDado.rgb * (.75 + tc.g * .5), oil); ro = mix(ro, .34 + fine * .12, oil);
float stripe = (1. - smoothstep(max(.012 - aa, 0.), .016 + aa, abs(tall - uDado.w - .03))) * side * step(.01, uDado.w); c = mix(c, uDado.rgb * .4, stripe * .9);
#ifdef COAT
vec2 u2 = vMapUv * uLayer.z; vec4 bc = texture2D(tColor2, u2), bo = texture2D(tOrm2, u2); vec3 bn = texture2D(tNormal2, u2).xyz * 2. - 1.;
float field = n3(vWP * .62 + 11.) * .5 + n3(vWP * 1.9 + 5.) * .27 + fine * .13 + (bo.b - .5) * .22 + (1. - smoothstep(.0, .8, tall)) * .05 * side + (runs - .5) * .1 * side, edge = 1. - uLayer.x;
float wide = .012 + min(fwidth(field) * .7, .1), lost = smoothstep(edge - wide, edge + wide, field), lift = smoothstep(edge - .05, edge - .008, field) * (1. - lost), under = 1. - smoothstep(edge + .012, edge + .06, field);
c = mix(c, bc.rgb * uLayer.w, lost); ro = mix(ro, .93, lost); ao = mix(ao, bo.r, lost); tn = mix(tn, bn, lost); c *= 1. - under * lost * .45; c = mix(c, c * 1.12 + .02, lift * .6);
vec2 slope = vec2(dFdx(field), dFdy(field)); gLip = (lift + under * lost) * slope * (1. - smoothstep(.008, .03, px));
#endif
float grime = smoothstep(.45, .9, broad * .7 + fine * .18 + (runs - .5) * .85 * side + (1. - smoothstep(0., .9, tall)) * .22 * side) * uLayer.y; c = mix(c, c * uDirt, grime); ro = mix(ro, max(ro, .8), grime * .6);
c *= mix(.84, 1.08, n3(vWP * .27 + 5.));
gWet = wetness(vWP, up, broad * .6 + fine * .4); float soak = smoothstep(.0, .5, gWet), pool = smoothstep(.45, .8, gWet); c *= mix(1., .5, soak); ro = mix(mix(ro, ro * .55, soak), .04, pool); tn = normalize(mix(tn, vec3(0., 0., 1.), pool * .95));
diffuseColor.rgb *= c; gRough = ro; gAo = ao; gN = tn;`;
const after = (s, chunk, code) => s.replace(`#include <${chunk}>`, `#include <${chunk}>\n${code}`), instead = (s, chunk, code) => s.replace(`#include <${chunk}>`, code);
const WORLD = `vec4 hbPos = vec4(transformed, 1.); vec3 hbN = objectNormal;
#ifdef USE_INSTANCING
hbPos = instanceMatrix * hbPos; hbN = mat3(instanceMatrix) * hbN;
#endif
vWP = (modelMatrix * hbPos).xyz; vWN = mat3(modelMatrix) * hbN;`;

/** family: 'tiled' or 'layered'; uniforms: values of the family; defines: BASIN, COAT */
export function weathered(material, family, uniforms, defines = {}) {
  const set = Object.fromEntries(Object.entries(uniforms).map(([k, value]) => [k, { value }])), tiled = family === 'tiled'; material.defines = { ...material.defines, ...defines }; material.userData.uniforms = set;
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, set);
    s.vertexShader = after(after(s.vertexShader, 'common', 'varying vec3 vWP; varying vec3 vWN;'), 'project_vertex', WORLD);
    let f = after(s.fragmentShader, 'common', COMMON + (tiled ? TILED : 'vec2 gLip = vec2(0.);' + LAYERED)); f = instead(f, 'map_fragment', tiled ? TILED_MAP : LAYERED_MAP); f = instead(f, 'roughnessmap_fragment', 'float roughnessFactor = clamp(gRough, .03, 1.);');
    f = instead(f, 'normal_fragment_maps', `gN.xy *= normalScale; normal = tbn * gN; normal /= max(length(normal), 1e-6);${tiled ? '' : '\nnormal += vec3(-gLip * 9., 0.) * faceDirection; normal /= max(length(normal), 1e-6);'}`);
    // Standing water counts a little more than its physical 4 percent: the hall is brighter than a screen can show.
    f = after(f, 'lights_physical_fragment', 'material.specularColor = mix(material.specularColor, vec3(.1), smoothstep(.45, .7, gWet)); material.specularColorBlended = mix(material.specularColorBlended, vec3(.1), smoothstep(.45, .7, gWet));');
    s.fragmentShader = instead(f, 'aomap_fragment', 'reflectedLight.indirectDiffuse *= gAo; reflectedLight.indirectSpecular *= mix(gAo, 1., .3);');
  };
  material.customProgramCacheKey = () => `hallenbad-${family}-${Object.keys(defines).join('-')}`; return material;
}
export const vec4 = (...a) => new THREE.Vector4(...a);
