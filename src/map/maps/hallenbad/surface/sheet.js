// Builders' foil around the scaffold: milky, reinforced with a woven grid, creased, stained from below and shiny on the creases.
export function sheeting(m) {
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSP, vSN;').replace('#include <project_vertex>', '#include <project_vertex>\nvSP = (modelMatrix * vec4(transformed, 1.)).xyz; vSN = mat3(modelMatrix) * objectNormal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', /* glsl */`#include <common>
varying vec3 vSP, vSN;
float sc(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float sn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(sc(i), sc(i + vec3(1.,0.,0.)), f.x), mix(sc(i + vec3(0.,1.,0.)), sc(i + vec3(1.,1.,0.)), f.x), f.y), mix(mix(sc(i + vec3(0.,0.,1.)), sc(i + vec3(1.,0.,1.)), f.x), mix(sc(i + vec3(0.,1.,1.)), sc(i + vec3(1.,1.,1.)), f.x), f.y), f.z); }
float crease(vec3 p){ vec3 w = vec3(sn(p * 1.7), sn(p * 1.7 + 9.), sn(p * 1.7 + 21.)) * .7; vec3 q = p * vec3(5.5, 1.5, 5.5) + w * 2.4; float a = 1. - abs(sn(q) * 2. - 1.), b = 1. - abs(sn(p * vec3(9., 6., 9.) + w * 3. + 40.) * 2. - 1.); return a * a * .05 + b * b * .02; }`)
      .replace('#include <map_fragment>', /* glsl */`#include <map_fragment>
vec3 sw = abs(vSN) / max(max(abs(vSN.x), abs(vSN.z)), 1e-4); vec2 sg = vec2(mix(vSP.z, vSP.x, step(.5, sw.z)), vSP.y) / .012, sf = fwidth(sg); vec2 sl = abs(fract(sg) - .5);
float net = max(1. - smoothstep(.06, .12 + sf.x, sl.x), 1. - smoothstep(.06, .12 + sf.y, sl.y)) * (1. - smoothstep(.3, .8, max(sf.x, sf.y))), foot = 1. - smoothstep(-1.4, .5, vSP.y), runs = sn(vec3(vSP.x * 34., vSP.y * 2.2, vSP.z * 34.)) * .5 + sn(vec3(vSP.x * 11., vSP.y * 1.6, vSP.z * 11.)) * .3 + sn(vSP * 1.7) * .2, splash = sn(vSP * 23.) * .5 + sn(vSP * 7.) * .5, stain = clamp(smoothstep(.56, .86, runs + foot * .16) * .7 + smoothstep(.55, .8, splash * .75 + foot * .3) * .6, 0., 1.);
float lum = dot(diffuseColor.rgb, vec3(.333)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(lum) * vec3(.93, 1.04, 1.), .5) * (.86 + net * .3); diffuseColor.rgb *= mix(vec3(1.), vec3(.5, .42, .3), stain * .75); float seam = 1. - smoothstep(.012, .02, abs(vSP.y - .35)); diffuseColor.rgb *= 1. - seam * .4;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(.3 + stain * .4 + net * .08, .05, 1.);')
      .replace('#include <normal_fragment_maps>', /* glsl */`{ float s0 = crease(vSP), e = .012; vec3 sgrad = vec3(crease(vSP + vec3(e, 0., 0.)) - s0, crease(vSP + vec3(0., e, 0.)) - s0, crease(vSP + vec3(0., 0., e)) - s0) / e, wn = normal * mat3(viewMatrix); sgrad -= wn * dot(sgrad, wn); normal -= (viewMatrix * vec4(sgrad, 0.)).xyz * .62; normal /= max(length(normal), 1e-6); }`);
  };
  m.customProgramCacheKey = () => 'hallenbad-sheet'; return m;
}
/** Corrugated board: fine ribs, fibres, damp from below, scuffed. */
export function cardboard(m) {
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSP, vSN;').replace('#include <project_vertex>', '#include <project_vertex>\nvSP = (modelMatrix * vec4(transformed, 1.)).xyz; vSN = mat3(modelMatrix) * objectNormal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', /* glsl */`#include <common>
varying vec3 vSP, vSN; float cc(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float cn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(cc(i), cc(i + vec3(1.,0.,0.)), f.x), mix(cc(i + vec3(0.,1.,0.)), cc(i + vec3(1.,1.,0.)), f.x), f.y), mix(mix(cc(i + vec3(0.,0.,1.)), cc(i + vec3(1.,0.,1.)), f.x), mix(cc(i + vec3(0.,1.,1.)), cc(i + vec3(1.,1.,1.)), f.x), f.y), f.z); }`)
      .replace('#include <map_fragment>', /* glsl */`{ vec3 q = vSP; float lum = dot(texture2D(map, vMapUv).rgb, vec3(.333)), top = step(.7, abs(vSN.y)), s = mix(q.x + q.z, q.x, top) / .0066, w = fwidth(s), rib = sin(s * 6.2831853) * (1. - smoothstep(.2, .6, w)), fibre = cn(vec3(q.x * 90., q.y * 700., q.z * 90.)), broad = cn(q * 2.6) * .6 + cn(q * 7.) * .4;
float damp = smoothstep(.46, .6, broad), scuff = smoothstep(.68, .8, cn(q * vec3(16., 5., 16.)) * .6 + cn(q * 31.) * .4), lot = cn(floor(q * vec3(3.4, 5.6, 3.4)) + .5);
diffuseColor.rgb *= vec3(.86, .82, .78) * (.8 + lum * .35) * (.8 + lot * .4) * (1. + rib * .035) * (.93 + fibre * .14); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.52, .46, .41), damp * (.65 + .35 * smoothstep(.0, .06, abs(broad - .56)))); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.55, .43, .3), scuff * .3); }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = .86;');
  };
  m.customProgramCacheKey = () => 'hallenbad-cardboard'; return m;
}
const NOISE = (f) => /* glsl */`float ${f}c(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float ${f}(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(${f}c(i), ${f}c(i + vec3(1.,0.,0.)), f.x), mix(${f}c(i + vec3(0.,1.,0.)), ${f}c(i + vec3(1.,1.,0.)), f.x), f.y), mix(mix(${f}c(i + vec3(0.,0.,1.)), ${f}c(i + vec3(1.,0.,1.)), f.x), mix(${f}c(i + vec3(0.,1.,1.)), ${f}c(i + vec3(1.,1.,1.)), f.x), f.y), f.z); }`;
const PLACE = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSP, vSN;').replace('#include <project_vertex>', '#include <project_vertex>\nvSP = (modelMatrix * vec4(transformed, 1.)).xyz; vSN = mat3(modelMatrix) * objectNormal;'); };
/** Bubble foil on its reel: rows of air cushions, turns that show at the ends, faded and dusty on top, creased. axle: [y, z] of the reel */
export function bubbles(m, [y, z]) {
  m.onBeforeCompile = (s) => {
    PLACE(s); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vSP, vSN; float foilH = 0.; ${NOISE('bn')}`)
      .replace('#include <map_fragment>', /* glsl */`vec3 fn = vSN / max(length(vSN), 1e-4); vec2 ax = vSP.yz - vec2(${y.toFixed(3)}, ${z.toFixed(3)}); float fr = length(ax), fend = smoothstep(.7, .9, abs(fn.x)), fold = bn(vec3(vSP.x * 2.2, fr * 40., vSP.z * 3. + vSP.y * 3.)), spots = bn(vSP * 9.) * .5 + bn(vSP * 27.) * .5;
vec2 fp = vec2(vSP.x, mix(vSP.y, vSP.z, step(.7, abs(fn.y)))) / .013, fw = fwidth(fp); fp.x += .5 * step(.5, fract(floor(fp.y) * .5)); vec2 fc = fract(fp) - .5; float near = (1. - smoothstep(.25, .7, max(fw.x, fw.y))) * (1. - fend), cushion = (1. - smoothstep(.3, .44, length(fc))) * near;
float turns = fr / .0052, tw = fwidth(turns), ring = mix(1., .55 + .6 * smoothstep(.1, .5, abs(fract(turns) - .5)), fend * (1. - smoothstep(.35, .9, tw))), dusty = clamp(smoothstep(.2, .95, fn.y) * (.35 + spots * .8) + smoothstep(.6, .8, spots) * .25, 0., 1.);
float band = step(fract(vSP.x / .62), .012); diffuseColor.rgb *= (.72 + fold * .5) * ring * (.88 + cushion * .22) * (1. - band * .5) * mix(1., .55, fend); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.42, .43, .39), dusty * .62);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(.26 + dusty * .5 + fend * .3 - cushion * .06, .05, 1.);')
      .replace('#include <normal_fragment_maps>', '{ vec3 bend = vec3(fc.x * cushion * 1.6 + (fold - .5) * .25, (bn(vSP * vec3(3., 14., 14.)) - .5) * .5 * (1. - fend) + fc.y * cushion * 1.2, 0.); normal += (viewMatrix * vec4(bend, 0.)).xyz; normal /= max(length(normal), 1e-6); }');
  };
  m.customProgramCacheKey = () => 'hallenbad-bubbles'; return m;
}
/** Dry leaves: every blade its own brown, darker towards the stem */
export function dry(m) {
  m.onBeforeCompile = (s) => { PLACE(s); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vSP, vSN; ${NOISE('dn')}`).replace('#include <map_fragment>', 'float da = dn(vSP * 23.), db = dn(vSP * 71.); diffuseColor.rgb = mix(vec3(.10, .062, .03), vec3(.36, .27, .14), smoothstep(.2, .8, da * .7 + db * .3)) * (.7 + db * .5);'); };
  m.customProgramCacheKey = () => 'hallenbad-dry'; return m;
}
/** Rain water in the deep end: hardly moving, brown green, thin at the edge where the floor rises out of it. slope: height lost per metre to the east, top: level, deep: [x of the wall, height there] */
export function water(m, { top, deep: [x, y], slope }) {
  m.onBeforeCompile = (s) => { PLACE(s); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vSP, vSN; ${NOISE('wn')}`)
    .replace('#include <map_fragment>', `float depth = max(${top.toFixed(3)} - (${y.toFixed(3)} + (${x.toFixed(3)} - vSP.x) * ${slope.toFixed(5)}), 0.), scum = smoothstep(.56, .74, wn(vSP * 1.9) * .6 + wn(vSP * 6.7) * .4); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.12, .12, .07), scum * .6); diffuseColor.a = clamp(smoothstep(0., .02, depth) * (.35 + depth * 3.) + scum * .3, 0., .93);`)
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = .04 + scum * .3;')
    .replace('#include <normal_fragment_maps>', 'normal += (viewMatrix * vec4(wn(vSP * 3.1) - .5, 0., wn(vSP * 3.1 + 19.) - .5, 0.)).xyz * .018; normal /= max(length(normal), 1e-6);')
    .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor = vec3(.12); material.specularColorBlended = vec3(.12);'); };
  m.customProgramCacheKey = () => 'hallenbad-water'; return m;
}
/** Painted sheet metal and laminate after years in chlorine air: runs of rust and dirt, scratches, chalky fading, spots down to the primer. rust: 0 laminate .. 1 steel */
export function worn(m, rust = 1) {
  m.onBeforeCompile = (s) => {
    PLACE(s); s.uniforms.uRust = { value: rust }; s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vSP, vSN; uniform float uRust; ${NOISE('pn')}`)
      .replace('#include <map_fragment>', /* glsl */`float pl = dot(texture2D(map, vMapUv).rgb, vec3(.333)), pa = pn(vSP * 1.9) * .6 + pn(vSP * 5.3) * .4, pb = pn(vSP * 13.) * .6 + pn(vSP * 47.) * .4, run = pn(vec3(vSP.x * 21., vSP.y * .8, vSP.z * 21.)) * .6 + pn(vec3(vSP.x * 63., vSP.y * 2.1, vSP.z * 63.)) * .4, up = smoothstep(.6, .9, abs(vSN.y));
float chip = smoothstep(.70, .735, pa * .42 + pb * .58), halo = smoothstep(.60, .70, pa * .42 + pb * .58) * (1. - chip), dirt = clamp(smoothstep(.5, .85, run * .7 + pa * .3) * (1. - up) + up * smoothstep(.3, .7, pa * .5 + pb * .5) * .8, 0., 1.), scratch = smoothstep(.80, .86, pn(vec3(vSP.x * 9. + vSP.y * 60., vSP.y * 7. - vSP.x * 5., vSP.z * 9. + vSP.y * 47.))) * smoothstep(.45, .65, pa);
float pw = max(length(dFdx(vSP)), length(dFdy(vSP))), grain = mix(pn(vSP * 260.), .5, smoothstep(.0012, .004, pw)) * .55 + mix(pn(vSP * 640.), .5, smoothstep(.0005, .0017, pw)) * .45, nick = smoothstep(.74, .8, pn(vec3(vSP.x * 150., vSP.y * 26., vSP.z * 150.)) * .6 + pn(vSP * 90.) * .4) * (1. - smoothstep(.0012, .005, pw)); diffuseColor.rgb *= (.78 + pl * .4) * mix(.82, 1.1, pa) * (.88 + .24 * grain) * (1. - .3 * nick); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(.3, .5, .2))) * 1.25, .1 + .25 * smoothstep(.45, .75, pa)); diffuseColor.rgb *= mix(vec3(1.), vec3(.46, .39, .29), dirt * .7);
diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.38, .36, .32), vec3(.16, .07, .032) * (.6 + pb), uRust), chip * .92); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.8, .5, .32), halo * uRust * .7); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.5 + .06, scratch * .45);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(roughness * .8 + dirt * .3 + chip * .45 - scratch * .05, .08, 1.);');
  };
  m.customProgramCacheKey = () => 'hallenbad-worn'; return m;
}
/** Big bag of polypropylene tapes: plain weave of 4 mm, a blue thread every quarter metre, soft creases, dust and mortar from below. Beyond a few metres the weave fades to its mean. */
export function woven(m) {
  m.onBeforeCompile = (s) => {
    PLACE(s); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vSP, vSN; ${NOISE('gn')}\nfloat gfold(vec3 p){ float a = 1. - abs(gn(vec3(p.x * 7., p.y * 3.2, p.z * 7.) + gn(p * 3.) * 1.6) * 2. - 1.), b = 1. - abs(gn(p * vec3(15., 9., 15.) + 30.) * 2. - 1.); return a * a * .034 + b * b * .012; }`)
      .replace('#include <map_fragment>', /* glsl */`vec3 ga = abs(vSN) / max(length(vSN), 1e-4); vec2 gp = mix(vec2(mix(vSP.z, vSP.x, step(ga.x, ga.z)), vSP.y), vSP.xz, step(.75, ga.y)), gt = gp / .0042, gw = fwidth(gt), gf = fract(gt) - .5, gi = floor(gt); float gnear = 1. - smoothstep(.22, .62, max(gw.x, gw.y)), over = step(.5, fract((gi.x + gi.y) * .5));
float tape = mix(1. - 2.6 * gf.x * gf.x, 1. - 2.6 * gf.y * gf.y, over), gone = mix(1., .72 + .36 * tape * mix(.9, 1.06, over), gnear), tpx = fwidth(gp.x), thread = (1. - smoothstep(.0042, .0042 + max(tpx, .0004) * 1.2, abs(fract(gp.x / .26) - .5) * .26)) * min(1., .0084 / max(tpx, 1e-5)), gd = gn(vSP * 2.3) * .55 + gn(vSP * 9.) * .3 + gn(vSP * 41.) * .15, run2 = gn(vec3(vSP.x * 26., vSP.y * 2.4, vSP.z * 26.)), low2 = 1. - smoothstep(-1.75, -.95, vSP.y);
diffuseColor.rgb = vec3(.79, .78, .72) * (.93 + .14 * gd) * gone; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.07, .16, .38) * gone, thread * .85); float gdirt = clamp(smoothstep(.5, .82, gd * .72 + low2 * .3 + run2 * .12) * .8 + low2 * .25, 0., 1.); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.6, .52, .41), gdirt);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = .5 + gdirt * .35;')
      .replace('#include <normal_fragment_maps>', /* glsl */`{ float g0 = gfold(vSP), e = .012; vec3 gg = vec3(gfold(vSP + vec3(e, 0., 0.)) - g0, gfold(vSP + vec3(0., e, 0.)) - g0, gfold(vSP + vec3(0., 0., e)) - g0) / e, wn = normal * mat3(viewMatrix); gg -= wn * dot(gg, wn); normal -= (viewMatrix * vec4(gg, 0.)).xyz; normal /= max(length(normal), 1e-6); }`);
  };
  m.customProgramCacheKey = () => 'hallenbad-woven'; return m;
}
/** Door mat of coir: short bristles, trodden pale in the middle, sand in it. */
export function coir(m) {
  m.onBeforeCompile = (s) => { PLACE(s); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vSP, vSN; ${NOISE('kn')}`)
    .replace('#include <map_fragment>', 'float kw = max(length(dFdx(vSP)), length(dFdy(vSP))), kf = mix(kn(vec3(vSP.x * 420., 0., vSP.z * 420.)), .5, smoothstep(.001, .004, kw)) * .6 + mix(kn(vec3(vSP.x * 130., 0., vSP.z * 150.)), .5, smoothstep(.004, .012, kw)) * .4, kc = kn(vSP * 34.) * .5 + kn(vSP * 5.) * .5, sand = smoothstep(.42, .85, kn(vSP * 2.3) * .5 + kn(vSP * 19.) * .25 + kf * .25); diffuseColor.rgb = vec3(.115, .074, .042) * (.45 + 1.1 * kf) * (.7 + .6 * kc); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.27, .235, .185) * (.6 + .8 * kf), sand * .6);')
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = .97;'); };
  m.customProgramCacheKey = () => 'hallenbad-coir'; return m;
}
