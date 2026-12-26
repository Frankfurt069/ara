// Materials of the open ground: yard slabs, asphalt, salt, quay stone, road paint, sea. All on top of MeshStandardMaterial, rules of docs/GPU-SAFETY.md: no loops, plain 2D pictures, nothing divided by zero.
// Two scans break into each other (a skin and what lies below it), then come joints, cracks, dirt, tyre marks, salt and water from the picture of mask.js.
import * as THREE from 'three';
import sizes from './sizes.json';
import { SLAB } from './plan.js';
import { puddles } from './mirror.js';
const DIR = 'maps/salzwerk/textures/';
const COMMON = /* glsl */`
varying vec3 vP, vN; float gRough = 1., gAo = 1., gPool = 0.; vec3 gN = vec3(0., 0., 1.), gBend = vec3(0.);
float h1(vec2 p){ vec3 q = fract(vec3(p.x, p.y, p.x) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float n2(vec2 x){ vec2 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(h1(i), h1(i + vec2(1., 0.)), f.x), mix(h1(i + vec2(0., 1.)), h1(i + vec2(1., 1.)), f.x), f.y); }
/* Noise that fades to its mean when it gets finer than a pixel. */
float q2(vec2 x, float size, float px){ return mix(n2(x), .5, smoothstep(.35, 1., px / size)); }`;
const GROUND = /* glsl */`
uniform sampler2D tMask, tUnder, tUnderN, tUnderO, tSalt, tSaltN, tSaltO; uniform vec4 uMask, uScale; uniform float uLevel;`;
// uScale: metres per picture of the skin, of the layer below, of the salt, share of the layer below
const GROUND_MAP = (street) => /* glsl */`
vec2 xz = vP.xz; float px = max(length(dFdx(xz)), length(dFdy(xz))) + 1e-5, up = smoothstep(.6, .9, vN.y / max(length(vN), 1e-4));
float broad = n2(xz * .31 + 7.) * .62 + n2(xz * 1.13 + 31.) * .38, mid = q2(xz * 3.1 + 5., .32, px), fine = q2(xz * 11. + 3., .09, px) * .6 + q2(xz * 29., .035, px) * .4;
vec4 gm = texture2D(tMask, (xz + vec2(mid - .5, n2(xz * 2.7 + 70.) - .5) * .28 - uMask.xy) * uMask.zw); float deep = 1. - smoothstep(-.034, -.007, vP.y - uLevel);
vec2 uvA = vMapUv, uvB = vMapUv * uScale.x / uScale.y, uvS = vMapUv * uScale.x / uScale.z;
vec3 ca = texture2D(map, uvA).rgb, cb = texture2D(tUnder, uvB).rgb, oa = texture2D(roughnessMap, uvA).rgb, ob = texture2D(tUnderO, uvB).rgb, na = texture2D(normalMap, uvA).xyz * 2. - 1., nb = texture2D(tUnderN, uvB).xyz * 2. - 1.;
${street ? /* glsl */`
/* Asphalt: cracked and patched. The skin is the scan with cracks, below lies a finer mix without; a third of the fields was opened for pipes and closed with fresh tar. */
ca *= vec3(1.02, 1., .97) * 1.05; cb = vec3(dot(cb, vec3(.333))) * .62;
float sound = smoothstep(.44, .58, broad + (fine - .5) * .16), worn = sound * .85;
vec2 cell = xz / 7.3 + .17, id = floor(cell), at = (cell - id - .5) * 7.3, ext = vec2(.5 + h1(id + 5.) * 1.7, .35 + h1(id + 7.) * .9), md = (vec2(h1(id + 11.), h1(id + 13.)) - .5) * (7.2 - 2. * ext), dd = abs(at - md) - ext;
float e = max(dd.x, dd.y) + (mid - .5) * .025, on = step(.58, h1(id + 3.)) * up * (1. - deep), patched = (1. - smoothstep(-.004 - px, .004 + px, e)) * on, seam = (1. - smoothstep(.016, .026 + px, abs(e + (fine - .5) * .02))) * on * min(1., .04 / px);
float lane = abs(fract((xz.y - 11.) / 4.7 + .5) - .5) * 4.7, lanes = (1. - smoothstep(.006, .016 + px, abs(lane + (mid - .5) * .02))) * min(1., .012 / px) * step(12., xz.y) * (1. - patched); seam = max(seam, lanes * .7);
worn = max(worn, patched);` : /* glsl */`
/* Concrete: brushed skin, gone where wheels ran and salt ate, down to the pebbles. */
ca = mix(vec3(dot(ca, vec3(.333))), ca, .45) * vec3(1.0, 1., .985); vec2 cell = xz / ${SLAB.toFixed(1)} + .5, id = floor(cell), gap = (abs(fract(cell) - .5) - .5) * -${SLAB.toFixed(1)}; float edge = min(gap.x, gap.y), rag = edge + (fine - .5) * .012 + (mid - .5) * .014;
float field = broad * .62 + gm.a * .42 + (ob.b - .5) * .42 + (fine - .5) * .14 + (1. - smoothstep(.0, .22, edge)) * .16 + (h1(id + 9.) - .5) * .3, worn = smoothstep(.50, .64, field);`}
worn = clamp(max(worn * uScale.w, deep), 0., 1.); vec3 c = mix(ca, cb, worn), n = mix(na, nb, worn), o = mix(oa, ob, worn); float ro = o.g, ao = o.r; vec2 lean = vec2(0.); c = mix(c, vec3(.27, .245, .21) * (.35 + fine * .9 + ob.b * .3), deep * .6);
${street ? /* glsl */`
c *= mix(1., mix(.55, .8, h1(id + 17.)), patched); ro = mix(ro, .82, patched); c = mix(c, vec3(.010, .010, .011), seam * .9); ro = mix(ro, .42, seam); n.xy *= 1. - seam * .8;
c *= mix(.8, 1.16, broad);` : /* glsl */`
float tone = h1(id + 4.); c *= mix(.8, 1.12, tone) * mix(vec3(1.02, 1., .95), vec3(.97, 1., 1.02), h1(id.yx + 8.)); c *= mix(.84, 1.12, broad);
/* Joint: 14 mm wide, tar and dirt in it, rounded shoulders. */
float joint = (1. - smoothstep(.004, .010 + px * .7, rag)) * min(1., .02 / px) * up * (1. - deep), shoulder = (1. - smoothstep(.006, .03, rag)) * (1. - joint) * (1. - smoothstep(.006, .02, px)) * up;
vec2 to = step(gap.yx, gap.xy).yx * sign(fract(cell) - .5); lean += to * shoulder * .55; c = mix(c, vec3(.030, .027, .022) * (.7 + fine * .8), joint * .95); ro = mix(ro, .9, joint); ao *= 1. - joint * .4;
c *= 1. - (1. - smoothstep(.0, .5, edge)) * mid * .3;`}
${street ? '' : /* glsl */`/* A slab whose ground gave way has cracked across: one line, sometimes a second from it to the edge. */
vec2 in4 = (fract(cell) - .5) * ${SLAB.toFixed(1)}; float ang = h1(id + 31.) * 3.14, along = dot(in4, vec2(cos(ang), sin(ang))), off = dot(in4, vec2(-sin(ang), cos(ang))) - (h1(id + 33.) - .5) * 1.6 + (n2(vec2(along * 1.3, id.x * 3. + id.y)) - .5) * .7 + (n2(vec2(along * 6., id.x + 9.)) - .5) * .12 + (fine - .5) * .02;
float ang2 = ang + 1.1, along2 = dot(in4, vec2(cos(ang2), sin(ang2))), off2 = dot(in4, vec2(-sin(ang2), cos(ang2))) + (n2(vec2(along2 * 1.5, id.y * 5. + 2.)) - .5) * .6 + (n2(vec2(along2 * 7., id.x + 4.)) - .5) * .1 + (fine - .5) * .02, has = step(.62, h1(id + 35.)), has2 = has * step(.5, h1(id + 37.)) * step(0., off);
float wide = .0012 + .0022 * mid, crack = max((1. - smoothstep(wide, wide * 2. + px * .8, abs(off))) * has, (1. - smoothstep(wide, wide * 2. + px * .8, abs(off2))) * has2) * up * min(1., .006 / px) * (1. - deep) * (1. - joint), lipped = (1. - smoothstep(0., .035, abs(off))) * has * mid; c *= 1. - .86 * crack; ao *= 1. - .3 * crack; c *= 1. - .16 * lipped;`}
/* Oil and old water stains. */
float stain = smoothstep(.62, .74, n2(xz * .57 + 21.) * .68 + mid * .32), oil = smoothstep(.74, .82, n2(xz * 1.9 + 50.) * .7 + fine * .3) * smoothstep(.12, .5, gm.a); c *= mix(vec3(1.), vec3(.74, .70, .62), stain * .7); c *= 1. - .62 * oil; ro *= 1. - .35 * oil;
/* Tyres: rubber on concrete, polished stones on asphalt, tread print where they turned through dirt. */
float tyre = smoothstep(.08, .6, gm.a + (fine - .5) * .5 + (mid - .5) * .4) * up; c *= mix(vec3(1.), ${street ? 'vec3(.80, .79, .78)' : 'vec3(.50, .49, .475)'}, tyre * .85); ro *= 1. - .16 * tyre;
/* Dirt lies along walls and under things: brown, dull, darker in the corner itself. */
float dirt = clamp(gm.r * 1.25 + (mid - .5) * .5 * smoothstep(.02, .3, gm.r) + (fine - .5) * .3 * smoothstep(.02, .3, gm.r) + smoothstep(.6, .85, n2(xz * .8 + 3.)) * .16, 0., 1.) * up; c = mix(c, mix(c * vec3(.60, .50, .38), vec3(.085, .070, .050) * (.6 + fine * .9), dirt * .6), dirt * .85); ro = mix(ro, .95, dirt * .8); n.xy *= 1. - .35 * dirt; ao *= mix(1., .62, smoothstep(.55, 1., gm.r));
/* Holes: gravel and dirt at the bottom. */
c = mix(c, c * vec3(.52, .47, .40), deep); ao *= mix(1., .72, deep);
/* Water: damp first, then standing. It fills joints and hollows before the rest. */
float fall = gm.b + (broad - .5) * .5 + (mid - .5) * .16 + (.5 - o.b) * .1 + deep * .3${street ? '' : ' + (1. - smoothstep(0., .03, edge)) * .05'}, damp = smoothstep(.22, .5, fall) * smoothstep(.02, .2, gm.b) * up, pool = smoothstep(.60, .66, fall) * smoothstep(.1, .3, gm.b) * up;
/* Salt: grains in the hollows, then a closed layer; a white bloom where brine dried. */
float dry = 1. - pool, load = gm.g * 1.18 + (mid - .5) * .42 + (fine - .5) * .3 + (.5 - o.b) * .3, layer = smoothstep(.62, .84, load) * dry * up, bloom = smoothstep(.12, .7, gm.g + (broad - .5) * .7 + (mid - .5) * .35 + smoothstep(.55, .8, n2(xz * .19 + 60.)) * .3) * dry * up;
c = mix(c, vec3(.62, .615, .60), bloom * (1. - layer) * ${street ? '.30' : '.36'} * (.5 + fine)); ro = mix(ro, .94, bloom * .6);
c *= mix(1., .46, damp * (1. - layer * .6)); ro = mix(ro, ro * .48, damp);
{ vec3 cs = texture2D(tSalt, uvS).rgb, ns = texture2D(tSaltN, uvS).xyz * 2. - 1.; float rs = texture2D(tSaltO, uvS).g; float loose = step(.80, texture2D(tSaltO, uvS * .9 + .3).b) * smoothstep(.16, .5, gm.g + (fine - .5) * .2) * (1. - smoothstep(.002, .007, px)) * dry * up; layer = max(layer, loose * .85); c = mix(c, cs * vec3(1.02, 1.02, 1.015) * mix(.86, 1.04, broad) * mix(1., .72, tyre), layer); ro = mix(ro, mix(rs, .8, smoothstep(.0015, .006, px)), layer); n = mix(n, ns, layer); ao = mix(ao, 1., layer * .7); }
c = mix(c, c * vec3(.46, .45, .41), pool); ro = mix(ro, .035, pool); ao = mix(ao, 1., pool * .8); n = mix(n, vec3(0., 0., 1.), pool * .97); lean *= 1. - pool; gPool = pool;
/* Grain finer than a pixel must not sparkle: it becomes roughness. */
n.xy *= 1. - .7 * smoothstep(.004, .03, px); vec3 bend = max(abs(dFdx(n)), abs(dFdy(n))); ro = sqrt(ro * ro + min(dot(bend, bend) * .9, .25) * (1. - pool));
diffuseColor.rgb *= c; gRough = ro; gAo = ao; gN = n; gBend = vec3(lean.x, 0., lean.y);`;
const after = (s, chunk, code) => s.replace(`#include <${chunk}>`, `#include <${chunk}>\n${code}`), instead = (s, chunk, code) => s.replace(`#include <${chunk}>`, code);
const WORLD = `vec4 ogP = vec4(transformed, 1.); vec3 ogN = objectNormal;
#ifdef USE_INSTANCING
ogP = instanceMatrix * ogP; ogN = mat3(instanceMatrix) * ogN;
#endif
vP = (modelMatrix * ogP).xyz; vN = mat3(modelMatrix) * ogN;`;
function shade(m, key, uniforms, head, body, { normals = 'gN.xy *= normalScale; normal = tbn * gN; normal += (viewMatrix * vec4(gBend, 0.)).xyz; normal /= max(length(normal), 1e-6);', more = (f) => f } = {}) {
  m.onBeforeCompile = (s) => {
    for (const [k, value] of Object.entries(uniforms)) s.uniforms[k] = { value };
    s.vertexShader = after(after(s.vertexShader, 'common', 'varying vec3 vP, vN;'), 'project_vertex', WORLD);
    let f = after(s.fragmentShader, 'common', COMMON + head); f = instead(f, 'map_fragment', body); f = instead(f, 'roughnessmap_fragment', 'float roughnessFactor = clamp(gRough, .03, 1.);'); f = instead(f, 'normal_fragment_maps', normals);
    f = instead(f, 'aomap_fragment', 'reflectedLight.indirectDiffuse *= gAo; reflectedLight.indirectSpecular *= mix(gAo, 1., .4);'); s.fragmentShader = more(f);
  };
  m.customProgramCacheKey = () => `salzwerk-out-${key}`; return m;
}
// Salt in heaps: crystals close by, clods and crusts further away, grey and damp at the foot, yellow where iron water ran down.
const SALT_MAP = /* glsl */`
vec3 wn = vN / max(length(vN), 1e-4); vec2 xz = vP.xz; float px = max(length(dFdx(vP)), length(dFdy(vP))) + 1e-5, steep = 1. - wn.y, tall = vP.y;
float broad = n2(xz * .7 + 7.) * .6 + n2(xz * 2.3 + 31.) * .4, mid = q2(xz * 5.3 + vec2(tall * 3., 0.), .19, px), fine = q2(xz * 17. + tall * 9., .06, px);
/* Seen from three sides, so that no slope stretches the grains. */
vec3 tw = pow(abs(wn), vec3(4.)); tw /= max(tw.x + tw.y + tw.z, 1e-4); vec2 ua = xz / .8, ub = vP.zy / .8 + .37, ud = vP.xy / .8 + .61; vec3 cs = texture2D(map, ua).rgb * tw.y + texture2D(map, ub).rgb * tw.x + texture2D(map, ud).rgb * tw.z, os = texture2D(roughnessMap, ua).rgb * tw.y + texture2D(roughnessMap, ub).rgb * tw.x + texture2D(roughnessMap, ud).rgb * tw.z;
vec2 ta = texture2D(normalMap, ua).xy * 2. - 1., tb = texture2D(normalMap, ub).xy * 2. - 1., td = texture2D(normalMap, ud).xy * 2. - 1.; vec3 grains = vec3(ta.x, 0., -ta.y) * tw.y + vec3(0., tb.y, tb.x) * tw.x + vec3(td.x, td.y, 0.) * tw.z, far = texture2D(map, ua * .23 + .4).rgb;
/* A crust that rain and dew baked together, smoother and greyer than the loose salt that slid down fresh. */
float crust = smoothstep(.46, .62, broad + (mid - .5) * .35 + (fine - .5) * .12), slide = smoothstep(.45, .75, n2(vec2(atan(wn.x, wn.z + 1e-4) * 5., 3.)) * .6 + mid * .4) * smoothstep(.1, .3, steep);
vec3 c = cs * mix(1., far.g * 1.1, .5) * mix(vec3(1.08, 1.085, 1.09), vec3(.98, .98, .975), crust); c = mix(c, vec3(.94, .942, .945) * mix(.88, 1.04, fine), slide * .35 * (1. - crust)); grains *= mix(1., .5, crust);
float iron = smoothstep(.62, .82, n2(xz * .55 + 77.) * .7 + n2(vec2(xz.x * 3., tall * .8 + xz.y)) * .3); c *= mix(vec3(1.), vec3(.97, .90, .78), iron * .4);
float soot = smoothstep(.5, .85, mid * .4 + n2(xz * 1.3 + 9.) * .6) * smoothstep(.3, .9, wn.y); c *= mix(vec3(1.), vec3(.90, .89, .86), soot * .5);
float damp = 1. - smoothstep(.0, .3, tall + (broad - .5) * .3 + (fine - .5) * .06); c *= mix(vec3(1.), vec3(.93, .925, .91), damp); float ro = mix(mix(os.g, .86, crust * .7), .5, damp * .5);
float ao = os.r; ro = mix(ro, .82, smoothstep(.0015, .008, px)); grains *= 1. - .75 * smoothstep(.003, .02, px); vec3 bend = max(abs(dFdx(grains)), abs(dFdy(grains))); ro = sqrt(ro * ro + min(dot(bend, bend) * .5, .2));
gBend = (vec3(n2(xz * 6. + 3.), n2(xz * 6. + 17.), n2(xz * 6. + 31.)) - .5) * .5 * (1. - smoothstep(.02, .08, px)) + grains;
diffuseColor.rgb *= c; gRough = ro; gAo = ao;`;
// Road paint on both floors: thermoplastic that wheels and winters have thinned. Colour per vertex would need another material; uv.x says which: whole number 0 white, 1 yellow.
const PAINT_MAP = /* glsl */`
vec2 xz = vP.xz; float px = max(length(dFdx(xz)), length(dFdy(xz))) + 1e-5, broad = n2(xz * .9 + 3.), mid = q2(xz * 4.3, .23, px), fine = q2(xz * 23., .043, px) * .5 + q2(xz * 71., .014, px) * .5, trod = texture2D(tMask, (xz - uMask.xy) * uMask.zw).a, salted = texture2D(tMask, (xz - uMask.xy) * uMask.zw).g;
float left = 1. - smoothstep(.40, .62, broad * .34 + mid * .22 + fine * .44 + trod * .22 - .03 + smoothstep(.5, .8, salted) * .6); vec2 k = fract(vMapUv); float rim = min(min(k.x, 1. - k.x), min(k.y, 1. - k.y));
diffuseColor.rgb = mix(vec3(.62, .61, .57), vec3(.62, .39, .06), step(1., vMapUv.x)) * mix(.62, 1.05, mid * .5 + fine * .5) * mix(vec3(1.), vec3(.72, .68, .60), broad * .8); diffuseColor.a = left * .92; if (diffuseColor.a < .02) discard; gRough = .62;`;
// Sea: three sizes of chop that run in different directions, so that no pattern stands; green depth below, thin foam at the wall.
// Waves smaller than a pixel would be a carpet of sparkling dots: they leave the relief and become roughness, and the surface leans to the eye, because of far waves only the near slopes are seen.
const SEA_MAP = /* glsl */`
vec2 xz = vP.xz; float foot = max(length(dFdx(xz)), length(dFdy(xz))) + 1e-5; vec3 keep = 1. - smoothstep(vec3(.02), vec3(.13), vec3(foot) / vec3(7.1, 17.3, 2.3)); float lost = 1. - dot(keep, vec3(.45, .35, .2)); vec2 w1 = texture2D(normalMap, xz / 7.1 + uTime * vec2(.011, .017)).xy * 2. - 1., w2 = texture2D(normalMap, (xz * mat2(.8, .6, -.6, .8)) / 17.3 - uTime * vec2(.009, .004)).xy * 2. - 1., w3 = texture2D(normalMap, (xz * mat2(.6, -.8, .8, .6)) / 2.3 + uTime * vec2(.03, -.02)).xy * 2. - 1.;
vec2 sl = w1 * .30 * keep.x + w2 * .26 * keep.y + w3 * .12 * keep.z, eye = cameraPosition.xz - xz; eye /= max(length(eye), 1e-3); float swell = n2(xz * .06 + uTime * .02), gust = n2(xz * vec2(.021, .013) + uTime * .012); sl *= mix(.5, 1.05, gust); sl -= eye * .13 * lost * mix(.6, 1.2, gust); gBend = vec3(-sl.x, 0., -sl.y);
float shore = xz.x - uEdge, lap = n2(vec2(xz.y * .9, uTime * .35)) * .5 + n2(vec2(xz.y * 3.7, uTime * .6 + 7.)) * .3, foam = (1. - smoothstep(.02, .10 + lap * .55, shore)) * smoothstep(.35, .7, n2(xz * 6. + uTime * .15) * .6 + n2(xz * 17. - uTime * .2) * .4 + .12);
diffuseColor.rgb = mix(vec3(.010, .034, .036), vec3(.018, .058, .056), clamp(swell * .6 + dot(sl, vec2(.5)) + .2, 0., 1.)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.42, .45, .43), foam * .8); gRough = mix(mix(.05, mix(.34, .46, gust), lost), .8, foam);`;

// Cast stone and old concrete: kerbs, coping, parapets, foundations. Pebbles show on worn edges, dirt runs below ledges, everything near the sea is green and black.
const STONE_MAP = /* glsl */`
vec3 wn = vN / max(length(vN), 1e-4), p = vP; float up = step(.7, wn.y), px = max(length(dFdx(p)), length(dFdy(p))) + 1e-5; vec2 s = mix(vec2(mix(p.x, p.z, step(.7, abs(wn.x))), p.y), p.xz, up); float seed = dot(floor(wn + .5), vec3(3., 7., 13.));
float broad = n2(s * .7 + seed) * .6 + n2(s * 2.3 + 9.) * .4, mid = q2(s * 5.1 + 3., .2, px), fine = q2(s * 19., .053, px), runs = q2(vec2(s.x * 13., s.y * .8 + seed), .077, px) * .6 + q2(vec2(s.x * 41., s.y * 1.6), .024, px) * .4;
vec3 ca = texture2D(map, vMapUv).rgb, cb = texture2D(tUnder, vMapUv * 1.7).rgb, oa = texture2D(roughnessMap, vMapUv).rgb, ob = texture2D(tUnderO, vMapUv * 1.7).rgb, na = texture2D(normalMap, vMapUv).xyz * 2. - 1., nb = texture2D(tUnderN, vMapUv * 1.7).xyz * 2. - 1.;
float worn = smoothstep(.5, .66, broad * .75 + (ob.b - .5) * .4 + (fine - .5) * .2 + up * .13); vec3 c = mix(ca * vec3(.60, .585, .55), cb * 1.05, worn), n = mix(na, nb, worn); float ro = mix(oa.g, ob.g, worn), ao = mix(oa.r, ob.r, worn);
c *= mix(.78, 1.14, h1(floor(vec2(p.x + p.z, 4.) * .8 + .3))) * mix(.85, 1.1, broad); c *= mix(vec3(1.), vec3(.60, .56, .48), (1. - up) * smoothstep(.45, .8, runs * .75 + broad * .25) * .8); c = mix(c, c * vec3(.62, .54, .42), smoothstep(.55, .8, mid * .5 + broad * .5) * .5);
float rust = smoothstep(.66, .8, n2(vec2(s.x * 1.7, s.y * .3) + 40.) * .7 + runs * .3) * (1. - up); c = mix(c, c * vec3(.92, .60, .36), rust * .6);
float sea = 1. - smoothstep(-1.25, -.35, p.y + (broad - .5) * .5 + (runs - .5) * .4), slime = 1. - smoothstep(-1.62, -1.2, p.y + (mid - .5) * .25); c = mix(c, c * vec3(.42, .47, .33), sea); c = mix(c, vec3(.016, .020, .011) * (.6 + mid), slime); ro = mix(ro, .35, slime); ro = mix(ro, .7, sea * .5);
float bloom = smoothstep(.58, .8, broad * .6 + n2(s * 1.3 + 70.) * .4) * (1. - sea); c = mix(c, vec3(.56, .55, .52), bloom * .35);
n.xy *= 1. - .7 * smoothstep(.004, .03, px); vec3 bend = max(abs(dFdx(n)), abs(dFdy(n))); ro = sqrt(ro * ro + min(dot(bend, bend) * .9, .25)); diffuseColor.rgb *= c; gRough = ro; gAo = ao; gN = n;`;

/** Announces the materials (names out...). Call it through open() of shared.js. */
export function outside(ctx, ground) {
  const kit = ctx.map, { assets } = ctx, define = kit.materials.define; if (assets.library?.manifest) Object.assign(assets.library.manifest.files, sizes);
  const pic = (set, map, o) => assets.texture(`${set[0] === '/' ? `textures${set}` : DIR + set}/${map}.webp`, o), three = (set) => ({ map: pic(set, 'color', { srgb: true }), normalMap: pic(set, 'normal'), roughnessMap: pic(set, 'orm') }), time = { value: 0 }, plain = !!ctx.mobile, still = plain ? null : puddles(assets, kit.layout);
  const common = () => ({ tMask: ground?.texture, uMask: ground?.frame }), put = (name, tile, surface, make) => define(name, () => { const m = make(); m.name = name; return m; }, { tile, surface });
  const phone = (set, color, roughness = 0.85) => { const { map, normalMap } = three(set); return new THREE.MeshStandardMaterial({ map, normalMap, color, roughness, metalness: 0 }); };
  const floor = (skin, below, scale, level, street) => shade(new THREE.MeshStandardMaterial({ ...three(skin), roughness: 1, metalness: 0 }), street ? 'street' : 'yard', { ...common(), tUnder: pic(below, 'color', { srgb: true }), tUnderN: pic(below, 'normal'), tUnderO: pic(below, 'orm'), tSalt: pic('salt', 'color', { srgb: true }), tSaltN: pic('salt', 'normal'), tSaltO: pic('salt', 'orm'), uScale: new THREE.Vector4(...scale), uLevel: level, ...still.uniforms }, GROUND + still.declare, GROUND_MAP(street), {
    more: (f) => after(after(f, 'lights_fragment_end', still.code), 'lights_physical_fragment', 'material.specularColor = mix(material.specularColor, vec3(.06), gPool); material.specularColorBlended = mix(material.specularColorBlended, vec3(.06), gPool);') });
  put('outYard', 1, 'concrete', () => (plain ? phone('/Concrete048', 0xb4bccb) : floor('/Concrete048', 'aggregate', [3.2, 2, 0.8, 1], 0, false)));
  put('outStreet', 1, 'concrete', () => (plain ? phone('/Asphalt031', 0x8d8a85) : floor('street', '/Asphalt031', [3, 3.4, 0.8, 1], ctx.map.layout.ground.street.y, true)));
  if (plain) put('outPool', 1, 'concrete', () => new THREE.MeshStandardMaterial({ color: 0x15181a, roughness: 0.06, metalness: 0, transparent: true, opacity: 0.8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  put('outSalt', 0.8, 'salt', () => (plain ? phone('salt', 0xf2f0ea, 0.8) : shade(new THREE.MeshStandardMaterial({ ...three('salt'), roughness: 1, metalness: 0 }), 'salt', {}, '', SALT_MAP)));
  put('outStone', 2.4, 'concrete', () => (plain ? phone('/Concrete034', 0xa09a8c) : shade(new THREE.MeshStandardMaterial({ ...three('/Concrete034'), roughness: 1, metalness: 0 }), 'stone', { tUnder: pic('aggregate', 'color', { srgb: true }), tUnderN: pic('aggregate', 'normal'), tUnderO: pic('aggregate', 'orm') }, 'uniform sampler2D tUnder, tUnderN, tUnderO;', STONE_MAP)));
  put('outPaint', 1, 'concrete', () => { const m = new THREE.MeshStandardMaterial({ map: plain ? null : pic('salt', 'orm'), color: 0xffffff, roughness: 0.6, metalness: 0, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); if (plain) { m.color.set(0xb9b6aa); m.opacity = 0.7; return m; } return shade(m, 'paint', common(), 'uniform sampler2D tMask; uniform vec4 uMask;', PAINT_MAP, { normals: '' }); });
  const sea = new THREE.MeshStandardMaterial({ color: plain ? 0x1c3a40 : 0xffffff, normalMap: pic('waves', 'normal'), roughness: 0.1, metalness: 0 }); sea.name = 'outSea'; const uniforms = { uTime: time, uEdge: { value: ctx.map.layout.kai.edgeX } };
  if (!plain) { shade(sea, 'sea', {}, 'uniform float uTime, uEdge;', SEA_MAP, { normals: 'normal = (viewMatrix * vec4(normalize(vec3(gBend.x, 1., gBend.z)), 0.)).xyz;' }); const f = sea.onBeforeCompile; sea.onBeforeCompile = (s) => { f(s); Object.assign(s.uniforms, uniforms); }; }
  return { sea, time };
}
