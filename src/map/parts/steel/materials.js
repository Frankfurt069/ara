// Outside walls of the Salzwerk: brick, quarry stone, render and cut stone that weather by place in the world, so that no picture repeats over a wall.
// Damp and moss at the foot, a band of dried salt above it, soot and runs below the coping, repairs in other bricks or with cement. Rules: docs/GPU-SAFETY.md.
import * as THREE from 'three';
import { bench as plainBench } from '../../salzwerk/shapes.js';
const COMMON = /* glsl */`
varying vec3 vWP; varying vec3 vWN; uniform vec4 uWall; uniform vec3 uTone; uniform vec4 uMore; float gRough = 1., gAo = 1.; vec3 gN = vec3(0., 0., 1.);
vec3 sfH(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
float sfC(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float sfN(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
  return mix(mix(mix(sfC(i), sfC(i + vec3(1.,0.,0.)), f.x), mix(sfC(i + vec3(0.,1.,0.)), sfC(i + vec3(1.,1.,0.)), f.x), f.y), mix(mix(sfC(i + vec3(0.,0.,1.)), sfC(i + vec3(1.,0.,1.)), f.x), mix(sfC(i + vec3(0.,1.,1.)), sfC(i + vec3(1.,1.,1.)), f.x), f.y), f.z); }
#ifdef COAT
uniform sampler2D tColor2, tNormal2, tOrm2;
#endif`;
// uWall: ground, top edge, salt, soot. uMore: courses per picture, share that has lost its coat, metres of the coat / metres of the bricks, seed
const MAP = /* glsl */`
vec3 wn = vWN / max(length(vWN), 1e-4); float side = 1. - step(.6, abs(wn.y)), up = step(.6, wn.y), px = max(length(dFdx(vWP)), length(dFdy(vWP))), base = vWP.y - uWall.x, down = uWall.y - vWP.y, along = mix(vWP.x, vWP.z, step(.6, abs(wn.x)));
float broad = sfN(vWP * .42 + 3.) * .6 + sfN(vWP * 1.5) * .4, mid = sfN(vWP * 3.7 + 9.), fine = mix(sfN(vWP * 13.), .5, smoothstep(.025, .08, px)), runs = mix(sfN(vec3(vWP.x * 5., vWP.y * .3, vWP.z * 5.)), .5, smoothstep(.07, .2, px)) * .55 + mix(sfN(vec3(vWP.x * 21. + 5., vWP.y * .6, vWP.z * 21.)), .5, smoothstep(.016, .05, px)) * .45;
/* The same picture twice, moved by whole courses: which one shows changes every few bricks. */
float pick = smoothstep(.45, .55, sfN(vWP * .85 + uMore.w) + (fine - .5) * .16); vec2 uvB = vMapUv + vec2(.37, floor(uMore.x * .44) / uMore.x);
vec3 c = mix(texture2D(map, vMapUv).rgb, texture2D(map, uvB).rgb, pick) * uTone, orm = mix(texture2D(roughnessMap, vMapUv).rgb, texture2D(roughnessMap, uvB).rgb, pick), tn = mix(texture2D(normalMap, vMapUv).xyz, texture2D(normalMap, uvB).xyz, pick) * 2. - 1.; float ro = orm.g, ao = orm.r;
#ifdef MASONRY
c *= mix(.82, 1.16, mix(sfN(vWP * vec3(4.1, 12.5, 4.1) + 40.), .5, smoothstep(.03, .1, px)));
{ vec2 q = vec2(along, base) / vec2(6.7, 2.9) + dot(floor(wn + .5), vec3(3., 7., 13.)) * .37 + uMore.w, id = floor(q), at = (q - id - .5) * vec2(6.7, 2.9); vec3 h = sfH(vec3(id, 9.)); vec2 ext = vec2(.35 + h.x * 1.1, .25 + h.y * .6);
float tooth = step(.5, fract(floor(base * 12.05) * .5 + .25)) * .12, bonded = max(abs(at.x) - ext.x + tooth, abs(at.y) - ext.y), smear = max(abs(at.x) - ext.x, abs(at.y) - ext.y) + (mid - .5) * .32 + (fine - .5) * .06, aa = max(px * .7, .002), on = step(.66, h.z) * side * step(.35, base) * step(.5, down), kind = step(.84, h.z);
float brick = (1. - smoothstep(-aa, aa, bonded)) * on * (1. - kind), cement = (1. - smoothstep(-aa - .006, aa + .006, smear)) * on * kind; c = mix(c, c * vec3(1.26, 1.08, .94) + vec3(.018, .008, 0.), brick * .8); c = mix(c, vec3(.33, .315, .285) * mix(.75, 1.15, broad) * mix(.92, 1.06, fine), cement * .93); ro = mix(ro, .92, cement); ao = mix(ao, 1., cement); tn.xy *= 1. - cement * .8; }
#endif
#ifdef COAT
vec2 u2 = vMapUv * uMore.z; vec3 bc = mix(texture2D(tColor2, u2).rgb, texture2D(tColor2, u2 + vec2(.37, .4375)).rgb, pick), bo = texture2D(tOrm2, u2).rgb, bn = texture2D(tNormal2, u2).xyz * 2. - 1.;
float field = sfN(vWP * .7 + 11.) * .5 + sfN(vWP * 2.3 + 5.) * .28 + mid * .12 + fine * .1 + (1. - smoothstep(0., 1.3, base)) * .13 * side + (1. - smoothstep(0., .8, down)) * .06 * side, edge = 1. - uMore.y, wide = .006 + min(fwidth(field) * .7, .1), lost = smoothstep(edge - wide, edge + wide, field), lip = smoothstep(edge - .035, edge - .006, field) * (1. - lost), under = 1. - smoothstep(edge + .01, edge + .05, field);
float skin = smoothstep(edge - .09, edge - .075, field + (fine - .5) * .03) * (1. - lost); c = mix(c, vec3(.36, .335, .29) * mix(.8, 1.1, fine), skin * .85); c = mix(c, bc * vec3(.92, .86, .82), lost); ro = mix(mix(ro, .9, skin), bo.g, lost); ao = mix(ao, bo.r, lost); tn = mix(tn, bn, lost); c *= 1. - under * lost * .5; c = mix(c, c * 1.15 + .015, lip * .5);
float crack = (1. - smoothstep(.0025, .006 + px * .5, abs(sfN(vWP * vec3(.8, .55, .8) + 71.) - .5) + (mid - .5) * .02)) * step(.5, broad) * (1. - lost) * min(1., .006 / max(px, 1e-5)) * side; c *= 1. - crack * .6;
gLip = (lip + under * lost) * vec2(dFdx(field), dFdy(field)) * (1. - smoothstep(.008, .03, px));
#endif
c *= mix(.72, 1.16, broad);
/* Soot and rain below the coping, less further down. */
float soot = clamp(smoothstep(.42, .8, runs * .7 + broad * .3 + (1. - smoothstep(0., 2.2, abs(down))) * .3) * (.45 + .55 * (1. - smoothstep(.5, 3.5, abs(down)))) * uWall.w * side + up * .5 * smoothstep(.35, .6, broad * .5 + fine * .5), 0., 1.);
c = mix(c, c * vec3(.42, .39, .34), soot); ro = mix(ro, .86, soot * .6);
/* Wet foot, moss in it, and the line up to which the brine climbs: there it dries and blooms. */
float climb = base + (broad - .5) * 1.5 + (mid - .5) * .35, damp = (1. - smoothstep(.1, .75, climb)) * side, bloom = smoothstep(.35, .8, climb) * (1. - smoothstep(.95, 1.75, climb)) * smoothstep(.34, .72, mid * .55 + fine * .45) * side + smoothstep(.66, .84, broad * .75 + fine * .25) * smoothstep(.4, .7, mid) * .55 * side * step(1.6, base);
c = mix(c, c * vec3(.5, .49, .44), damp * .85); c = mix(c, vec3(.1, .115, .05), damp * smoothstep(.5, .8, fine * .5 + mid * .5) * .45 * (1. - smoothstep(0., .5, base))); ro = mix(ro, ro * .72, damp); c = mix(c, vec3(.74, .725, .68), clamp(bloom * uWall.z, 0., .85)); ro = mix(ro, .95, clamp(bloom * uWall.z, 0., 1.));
diffuseColor.rgb *= c; gRough = ro; gAo = ao; gN = tn / max(length(tn), 1e-4);`;
const after = (s, chunk, code) => s.replace(`#include <${chunk}>`, `#include <${chunk}>\n${code}`), instead = (s, chunk, code) => s.replace(`#include <${chunk}>`, code);
function facade(m, uniforms, defines) {
  m.defines = { ...m.defines, ...defines }; m.onBeforeCompile = (s) => {
    for (const [k, value] of Object.entries(uniforms)) s.uniforms[k] = { value };
    s.vertexShader = after(after(s.vertexShader, 'common', 'varying vec3 vWP; varying vec3 vWN;'), 'project_vertex', `vec4 sfPos = vec4(transformed, 1.); vec3 sfNor = objectNormal;
#ifdef USE_INSTANCING
sfPos = instanceMatrix * sfPos; sfNor = mat3(instanceMatrix) * sfNor;
#endif
vWP = (modelMatrix * sfPos).xyz; vWN = mat3(modelMatrix) * sfNor;`);
    let f = instead(after(s.fragmentShader, 'common', `${COMMON}\nvec2 gLip = vec2(0.);`), 'map_fragment', MAP); f = instead(f, 'roughnessmap_fragment', 'float roughnessFactor = clamp(gRough, .05, 1.);');
    f = instead(f, 'normal_fragment_maps', 'gN.xy *= normalScale; normal = tbn * gN; normal /= max(length(normal), 1e-6); normal += vec3(-gLip * 9., 0.) * faceDirection; normal /= max(length(normal), 1e-6);');
    s.fragmentShader = instead(f, 'aomap_fragment', 'reflectedLight.indirectDiffuse *= gAo; reflectedLight.indirectSpecular *= mix(gAo, 1., .3);');
  };
  m.customProgramCacheKey = () => `salzwerk-facade-${Object.keys(defines).join('-')}`; return m;
}
const H = 'maps/hallenbad/textures/', T = 'textures/';
// name: [set, metres per picture, tone, courses per picture, [ground, top, salt, soot], { lost: share without render, on: set below, tile of it }]
const WALLS = {
  sfBrick: [`${T}Bricks097`, 1.36, [1.0, 0.9, 0.86], 16, [0, 9, 0.6, 1], { seed: 1 }], sfBrickWall: [`${T}Bricks097`, 1.36, [0.92, 0.84, 0.8], 16, [-0.12, 5.4, 0.7, 1], { seed: 5 }], sfStone: [`${T}Bricks102`, 2.5, [1.12, 1.06, 0.98], 9, [0, 6.1, 0.62, 0.9], { seed: 9, plain: true }],
  sfFarBrick: [`${T}Bricks097`, 1.36, [0.86, 0.74, 0.7], 16, [0, 14, 0, 1], { seed: 11 }], sfFarTrim: [`${T}Concrete034`, 3.2, [0.6, 0.58, 0.53], 7, [0, 17, 0, 1], { seed: 13, plain: true }],
  sfRender: [`${H}paint`, 3, [0.8, 0.77, 0.66], 16, [0, 7.2, 0.75, 1], { seed: 3, lost: 0.335, on: `${T}Bricks097`, below: 1.36 }], sfRenderTeal: [`${H}paint`, 3, [0.2, 0.42, 0.38], 16, [0, 7.2, 0.4, 1], { seed: 7, lost: 0.31, on: `${T}Bricks097`, below: 1.36 }],
  sfBelt: [`${T}Concrete047A`, 1.3, [0.105, 0.108, 0.108], 7, [0, 99, 0, 0.6], { seed: 6, plain: true }],
  sfTrim: [`${T}Concrete034`, 2.4, [0.86, 0.82, 0.74], 7, [0, 7, 0.5, 0.75], { seed: 2, plain: true }], sfBrickOne: [`${T}Concrete047A`, 1.7, [0.52, 0.2, 0.135], 7, [0, 9, 0.6, 0.9], { seed: 4, plain: true }],
};
const GLOW = { color: 0x000000, metalness: 1, roughness: 1 };
const PLAIN = {
  sfPane: [{ color: 0x10171a, roughness: 0.09, metalness: 0.1 }, 'glass'], sfPaneDull: [{ color: 0x59615c, roughness: 0.55, metalness: 0 }, 'glass'], sfDark: [{ color: 0x07090a, roughness: 0.95 }, 'concrete'], sfWire: [{ color: 0x1d2022, roughness: 0.7, metalness: 0.2 }, 'metal'],
  // Shining parts of a lamp only shine: black metal reflects nothing of the light source that hangs right in front of them
  sfBulb: [{ ...GLOW, emissive: 0xffd6a0, emissiveIntensity: 3 }, 'glass'], sfTube: [{ ...GLOW, emissive: 0xe6f1ec, emissiveIntensity: 1.6 }, 'glass'], sfGlow: [{ ...GLOW, emissive: 0xffc88a, emissiveIntensity: 0.85 }, 'metal'], sfGlowDim: [{ ...GLOW, emissive: 0xf0b070, emissiveIntensity: 0.4 }, 'metal'], sfTubeDim: [{ ...GLOW, emissive: 0xdfe8e2, emissiveIntensity: 0.55 }, 'metal'],
  sfBowl: [{ color: 0xb9b8a8, roughness: 0.22, metalness: 0 }, 'glass'],
};
const done = new WeakSet(), CLEAR = /Glass|Pane|swLabel|swShadow|Bulb|Tube|Glow/;
// Screws of a rare metal are not worth a draw call of their own: these pass as something the part has anyway.
const LIKE = { swAlu: 'galvanised', swPlastic: 'swWhite', swBrass: 'swOchre', swDial: 'swWhite', swShadow: 'sfDark', concreteDark: 'concrete', swBakelite: 'swBlack' };
// Fewer draw calls: everything but the large surfaces is culled in cells of 60 m, and small batches without shadow join those with one.
function gather(b) {
  const all = new Map(), size = (l) => l.reduce((s, g) => s + g.attributes.position.count / 3, 0), put = (k, l) => all.set(k, [...(all.get(k) ?? []), ...l]);
  for (const [key, list] of b.batches) { const [m, i, k, cast] = key.split('|'); put(b.plain ? key : `${m}|c${Math.floor(i / 2)}|c${Math.floor(k / 2)}|${cast}`, list); } if (b.plain) return;
  const sum = {}; for (const [key, list] of all) { const m = key.split('|')[0]; sum[m] = (sum[m] ?? 0) + size(list); }
  for (const [key, list] of [...all]) { const [m, i, k, cast] = key.split('|'); if (LIKE[m] && sum[m] < 700) { all.delete(key); put(`${LIKE[m]}|${i}|${k}|${cast}`, list); sum[LIKE[m]] = (sum[LIKE[m]] ?? 0) + size(list); } }
  // what is small altogether goes into one batch
  for (const [key, list] of [...all]) { const [m, , , cast] = key.split('|'); if (sum[m] < 16000) { all.delete(key); put(`${m}|a|a|${cast}`, list); } }
  for (const [key, list] of [...all]) if (key.endsWith('|0') && !CLEAR.test(key) && size(list) < 2500) { all.delete(key); put(`${key.slice(0, -1)}1`, list); } b.batches = all;
}
/** The bench of the Salzwerk with the materials of the outside walls. */
export function bench(ctx, seed) {
  const b = plainBench(ctx, seed), kit = ctx.map, { assets } = ctx; b.random = kit.random(`salzwerk steel ${seed}`); if (b.plain) { const { lathe } = b; b.lathe = (m, x, y, z, p, o) => lathe(m, x, y, z, p, { ...o, seg: Math.min(o?.seg ?? 9, 9) }); } const finish = b.done; b.done = (more) => { gather(b); return finish(more); }; if (done.has(kit.materials)) return b; done.add(kit.materials);
  const put = (name, tile, surface, make) => kit.materials.define(name, () => { const m = make(); m.name = name; m.userData.tile = tile; return m; }, { tile, surface }), pictures = (dir) => ({ map: assets.texture(`${dir}/color.webp`, { srgb: true }), normalMap: assets.texture(`${dir}/normal.webp`), roughnessMap: assets.texture(`${dir}/orm.webp`) });
  for (const [name, [set, tile, tone, courses, wall, o]] of Object.entries(WALLS)) put(name, tile, 'concrete', () => {
    if (ctx.mobile) { const m = assets.hooks?.call?.('materials', 'build', name, { set, tile, metalness: 0 }, { ...assets, texture: (url, q) => assets.texture(`${set}/${url.split('/').pop()}`, q) }) ?? new THREE.MeshStandardMaterial({ map: assets.texture(`${set}/color.webp`, { srgb: true }) }); m.color.setRGB(...tone.map((v) => v * 0.94)); return m; }
    const second = o.on && pictures(o.on); return facade(new THREE.MeshStandardMaterial({ ...pictures(set), roughness: 1, metalness: 0 }), { uWall: new THREE.Vector4(...wall), uTone: new THREE.Vector3(...tone), uMore: new THREE.Vector4(courses, o.lost ?? 0, o.below ? tile / o.below : 1, o.seed), ...(second && { tColor2: second.map, tNormal2: second.normalMap, tOrm2: second.roughnessMap }) }, o.on ? { COAT: '' } : o.plain ? {} : { MASONRY: '' });
  });
  for (const [name, [o, surface]] of Object.entries(PLAIN)) put(name, 1, surface, () => new THREE.MeshStandardMaterial(o));
  return b;
}
