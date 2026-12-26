// Final surface of metal, polymer, rubber, cloth and leather. Works on top of the texture set: which part of a map is which material is read
// from its own metalness and roughness, so one shader serves a whole weapon.
//   metal, blasted or coated   fine grain, thin oil film (clear-coat)
//   metal, bare or polished    lengthwise machining marks, highlight drawn out across them (anisotropy)
//   polymer, rubber            pebble grain, soft sheen towards the edge, handling marks
//   soft: true                 woven cloth where the map is rough, leather where it is smoother; with sheen
// Detail is laid on in three directions of the part itself (metres, not UV), so it has the same size everywhere and no seams. Skinned meshes use their bind pose.
// Shader rules of docs/GPU-SAFETY.md: no loops, no early exits, no variable index. Checked with Microsoft's compiler: tools/weapons/look/fxc.mjs.
import * as THREE from 'three';
import { microMap, TILE } from './maps.js';
import { CONTACT } from './shadows.js';
const f = (n) => (Number.isInteger(n) ? n + '.' : String(n));

const VERT_PARS = `
varying vec3 vLkP; varying vec3 vLkN; varying vec3 vLkX; varying vec3 vLkZ;`;
const VERT = `
{ vec3 lkA = vec3(1., 0., 0.), lkB = vec3(0., 0., 1.);
#ifdef USE_SKINNING
  lkA = (skinMatrix * vec4(lkA, 0.)).xyz; lkB = (skinMatrix * vec4(lkB, 0.)).xyz;
#endif
  vLkX = normalize(normalMatrix * lkA); vLkZ = normalize(normalMatrix * lkB); vLkN = normal; vLkP = position * length(modelMatrix[0].xyz); }`;

const PARS = `
varying vec3 vLkP; varying vec3 vLkN; varying vec3 vLkX; varying vec3 vLkZ;
uniform sampler2D lkGrain; uniform vec4 lkK; // grain strength, marks strength, oil, polymer sheen
#ifdef LK_COAT
uniform sampler2D lkMarks;
#endif`;

// After the roughness and metalness of the maps are known. Leaves lkMetal, lkPolish, lkPrint and the slope lkSlope for the later steps.
const SURFACE = `
vec3 lkW = abs(normalize(vLkN)); lkW = lkW * lkW * lkW * lkW; lkW /= lkW.x + lkW.y + lkW.z;
vec3 lkQ = vLkP * ${f(1 / TILE.grain)};
vec4 lkGx = texture2D(lkGrain, lkQ.zy) * 2. - 1., lkGy = texture2D(lkGrain, lkQ.zx) * 2. - 1., lkGz = texture2D(lkGrain, lkQ.xy) * 2. - 1.;
float lkMetal = smoothstep(.35, .65, metalnessFactor), lkPolish = lkMetal * (1. - smoothstep(.24, .5, roughnessFactor)), lkPrint = 0., lkStreak = 0.;
float lkFirst = LK_FIRST;
vec2 lkHx = mix(lkGx.ba, lkGx.rg, lkFirst), lkHy = mix(lkGy.ba, lkGy.rg, lkFirst), lkHz = mix(lkGz.ba, lkGz.rg, lkFirst);
float lkDepth = lkK.x * LK_DEPTH;
vec3 lkSlope = (lkW.x * vec3(0., lkHx.y, lkHx.x) + lkW.y * vec3(lkHy.y, 0., lkHy.x) + lkW.z * vec3(lkHz.x, lkHz.y, 0.)) * lkDepth;
#ifdef LK_COAT
{ vec3 m = vLkP * ${f(1 / TILE.marks)};
  vec4 a = texture2D(lkMarks, m.zy), b = texture2D(lkMarks, m.zx + .37), c = texture2D(lkMarks, m.xy + .71), s = a * lkW.x + b * lkW.y + c * lkW.z;
  lkPrint = s.r * lkK.y; lkStreak = (s.b * 2. - 1.) * lkPolish * lkK.y; float scratch = s.g * lkK.y * lkMetal;
  // Grease evens out the shine: smooth places get duller, dull ones a little shinier.
  roughnessFactor = mix(roughnessFactor, .4, lkPrint * mix(.22, .5, lkPolish));
  roughnessFactor = clamp(roughnessFactor + lkStreak * .1 - scratch * .16, .06, 1.);
  diffuseColor.rgb = diffuseColor.rgb * (1. - lkPrint * .1) + scratch * .035;
  lkSlope += (lkW.x * vec3(0., a.a - .5, 0.) + lkW.y * vec3(b.a - .5, 0., 0.) + lkW.z * vec3(0., c.a - .5, 0.)) * lkPolish * lkK.y * .24; }
#endif`;

const NORMAL = `
{ vec3 y = cross(vLkZ, vLkX); normal = normalize(normal + vLkX * lkSlope.x + y * lkSlope.y + vLkZ * lkSlope.z);
  // A normal map may turn a pixel away from the viewer. The anisotropic highlight of three.js then becomes endlessly bright: bend it back into view.
  vec3 lkV = normalize(vViewPosition); normal = normalize(normal + lkV * max(0., .06 - dot(normal, lkV)));
  // What is too fine for a pixel becomes roughness instead of sparkle.
  vec3 dx = dFdx(normal), dy = dFdy(normal); float v = min((dot(dx, dx) + dot(dy, dy)) * .35, .16); roughnessFactor = sqrt(min(roughnessFactor * roughnessFactor + v, 1.)); }`;

const COAT_NORMAL = `
#ifdef USE_CLEARCOAT
clearcoatNormal = normalize(mix(nonPerturbedNormal, normal, .55));
#endif`;

// A face turned away from the sun gets none, even where the normal map tilts a texel towards it. Without this such texels flash white one by one.
const SUN_CALL = 'getDirectionalLightInfo( directionalLight, directLight );';
const LIGHTS = THREE.ShaderChunk.lights_fragment_begin.replace(SUN_CALL, `${SUN_CALL} directLight.color *= smoothstep(0., .14, dot(nonPerturbedNormal, directLight.direction));`);

const PHYSICAL = `
#ifdef LK_COAT
#ifdef USE_ANISOTROPY
{ vec3 across = cross(normal, vLkZ); float l = length(across); material.anisotropy = lkPolish * .55 * smoothstep(.15, .5, l) * (1. - lkPrint * .6);
  material.anisotropyT = across / max(l, .001); material.anisotropyB = cross(normal, material.anisotropyT);
  material.alphaT = mix(pow2(material.roughness), 1., pow2(material.anisotropy)); }
#endif
#ifdef USE_CLEARCOAT
material.clearcoat = clamp(mix(lkPrint * .3, lkK.z * (.35 + .65 * lkPrint) * (1. - lkPolish * .35), lkMetal), 0., 1.);
material.clearcoatRoughness = clamp(mix(.36, .2, lkMetal) + lkPrint * .16 + geometryRoughness, .06, 1.);
#endif
#endif`;

// Highlights stay within what the bloom can take: a single pixel must not flash.
const SHEEN = `
outgoingLight = min(outgoingLight, vec3(16.));
{ float g = 1. - saturate(dot(normal, geometryViewDir)); g *= g; outgoingLight += (1. - lkMetal) * lkK.w * g * g * irradiance * RECIPROCAL_PI; }`;

const nothing = () => {};
/** Sets a surface up for a level; called again when the level changes. o = { k: strengths, soft, reflect, sheenColor } */
function apply(ctx, m, level, o) {
  const { soft } = o, coat = level.coat, d = { STANDARD: '', PHYSICAL: '' }; m.defines = d; m.needsUpdate = true;
  // Starting values: they switch the features on, the shader sets the real ones.
  m.anisotropy = coat && !soft ? 0.5 : 0; m.clearcoat = coat && !soft ? 0.5 : 0; m.clearcoatRoughness = 0.2; m.sheen = coat && soft ? 1 : 0; m.sheenRoughness = 0.72; if (soft) m.sheenColor.set(o.sheenColor ?? 0x2b2a27); m.envMapIntensity = (o.reflect ?? 1) * (level.grain ? 1 : 1.1);
  if (!level.grain) { m.onBeforeCompile = nothing; m.customProgramCacheKey = () => 'ara-look plain'; return; }
  d.LK_FIRST = soft ? 'smoothstep(.5, .72, roughnessFactor)' : 'lkMetal'; d.LK_DEPTH = soft ? 'mix(.32, .5, lkFirst)' : 'mix(.3, .2 * (1. - lkPolish * .75), lkMetal)'; if (coat) d.LK_COAT = '';
  const grain = microMap(ctx, soft ? 'cloth' : 'grain', level.anisotropy), marks = coat ? microMap(ctx, 'marks', level.anisotropy) : null, key = `ara-look ${coat ? 'coat' : 'grain'} ${soft ? 'soft' : 'hard'}`;
  m.customProgramCacheKey = () => key; m.onBeforeCompile = (s) => {
    s.uniforms.lkGrain = grain; s.uniforms.lkK = o.k; if (marks) s.uniforms.lkMarks = marks;
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>${VERT_PARS}`).replace('#include <project_vertex>', `#include <project_vertex>${VERT}`);
    const t = s.fragmentShader.replace('#include <common>', `#include <common>${PARS}`).replace('#include <shadowmap_pars_fragment>', `#include <shadowmap_pars_fragment>${CONTACT.pars}`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>${SURFACE}`).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>${NORMAL}`)
      .replace('#include <clearcoat_normal_fragment_begin>', `#include <clearcoat_normal_fragment_begin>${COAT_NORMAL}`).replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>${PHYSICAL}`)
      .replace('#include <lights_fragment_begin>', LIGHTS)
      .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>${CONTACT.apply}`).replace('#include <opaque_fragment>', `${SHEEN}\n#include <opaque_fragment>`);
    s.fragmentShader = soft ? t.replace(`vLkP * ${f(1 / TILE.grain)}`, `vLkP * ${f(1 / TILE.cloth)}`) : t;
  };
}
/**
 * Turns a plain material with its maps into the final one. Maps, colours and name of `from` are taken over.
 * o = { grain, marks, oil, sheen: strengths, 1 is normal; soft: cloth and leather; sheenColor; reflect }
 * Returns { material, apply(level) }.
 */
export function surface(ctx, from, o = {}) {
  const m = new THREE.MeshPhysicalMaterial(); THREE.MeshStandardMaterial.prototype.copy.call(m, from); const n = (v, d) => (v === undefined || v === true ? d : v * d);
  o = { ...o, soft: !!o.soft, k: { value: new THREE.Vector4(n(o.grain, 1), n(o.marks, o.soft ? 0.25 : 1), n(o.oil, 0.55), n(o.sheen, o.soft ? 0.12 : 0.22)) } }; m.userData.look = o.soft ? 'soft' : 'hard';
  return { material: m, strength: o.k.value, apply: (level) => apply(ctx, m, level, o) };
}
