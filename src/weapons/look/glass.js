// Coated lenses. Glass of an optic is nearly invisible when you look through it and shows coloured reflections from the side. Both come from the
// anti-reflection coating: it takes away most of the light and leaves a tint that shifts with the angle. The picture behind stays clear, reflections are added.
// A second, inverted reflection comes from the element behind the front lens; the two moving against each other is what makes an objective look like glass.
import * as THREE from 'three';
import { microMap, TILE } from './maps.js';
/** front, back = tint of the two reflections; edge = tint at a flat angle; bend = curvature (0 = flat window); body = colour and strength of the glass itself */
export const COATINGS = {
  punkt: { front: 0xff5a3c, back: 0x5a7dff, edge: 0xffb070, bend: 0.35, gain: 1.5, body: 0x0a1416, dim: 0.05 }, // mirrors the red of its own dot
  ring: { front: 0x64c8b4, back: 0xb46ad2, edge: 0xd8e6c8, bend: 0, gain: 1, body: 0x0c1512, dim: 0.06 },
  scope: { front: 0x3fd07a, back: 0x8a55ff, edge: 0xffc46a, bend: 0.95, gain: 1.7, body: 0x04080a, dim: 0.1 },
  amber: { front: 0xffb23c, back: 0x4a7dff, edge: 0xff7a50, bend: 0.8, gain: 1.6, body: 0x080604, dim: 0.1 },
  clear: { front: 0xd8e4e8, back: 0x9fb4c0, edge: 0xffffff, bend: 0.2, gain: 1, body: 0x10181a, dim: 0.05 },
};
/** Default coating by attachment folder. */
const BY_NAME = { punkt: 'punkt', schraeg: 'punkt', ring: 'ring', prisma3: 'amber', stufe6: 'scope', fern8: 'scope', lampe: 'clear', laser: 'amber' };
export const coatingFor = (name) => COATINGS[name] ?? COATINGS[BY_NAME[name]] ?? COATINGS.scope;

const PARS = `
varying vec3 vLkP; varying vec3 vLkN; varying vec3 vLkX; varying vec3 vLkZ;
uniform vec3 lkFront; uniform vec3 lkBack; uniform vec3 lkEdge; uniform vec4 lkLens; uniform vec4 lkMid; // lens: bend, gain, dust, 0; mid: middle and 1 / radius
#ifdef LK_TWO
uniform sampler2D lkMarks;
#endif`;
const BEND = `
vec3 lkR = (vLkP - lkMid.xyz) * lkMid.w; lkR -= normalize(vLkN) * dot(lkR, normalize(vLkN)); lkR = (vLkX * lkR.x + cross(vLkZ, vLkX) * lkR.y + vLkZ * lkR.z) * lkLens.x;
vec3 lkFlat = normal; normal = normalize(normal + lkR * .55);`;
const OUT = `
{ float nv = saturate(dot(lkFlat, geometryViewDir)), fr = pow(1. - nv, 5.), slant = smoothstep(.15, .95, 1. - nv);
  vec3 tint = mix(lkFront, lkEdge, slant), glare = reflectedLight.directSpecular * mix(vec3(1.), tint, .5);
#ifdef USE_ENVMAP
  vec3 n2 = normalize(lkFlat - lkR * .8);
  vec3 one = getIBLRadiance(geometryViewDir, normal, .05) * (tint * .045 * lkLens.y + fr * .7);
#ifdef LK_TWO
  vec3 two = getIBLRadiance(geometryViewDir, n2, .12) * mix(lkBack, lkEdge, slant * .6) * (.03 * lkLens.y + fr * .25);
  vec4 mk = texture2D(lkMarks, vLkP.xy * ${1 / TILE.marks} * 1.7 + .2); float film = (mk.r * .5 + mk.g * .3) * lkLens.z;
  glare += two + film * (irradiance * .012 + reflectedLight.directDiffuse * .6);
#endif
  glare += one;
#endif
  outgoingLight = glare + diffuseColor.rgb * irradiance * RECIPROCAL_PI * opacity; diffuseColor.a = saturate(opacity + fr * .6); }
#ifdef OPAQUE
diffuseColor.a = 1.;
#endif
gl_FragColor = vec4(outgoingLight, diffuseColor.a);`;
const VERT_PARS = `
varying vec3 vLkP; varying vec3 vLkN; varying vec3 vLkX; varying vec3 vLkZ;`, VERT = `
vLkX = normalize(normalMatrix * vec3(1., 0., 0.)); vLkZ = normalize(normalMatrix * vec3(0., 0., 1.)); vLkN = normal; vLkP = position * length(modelMatrix[0].xyz);`;

/** Own material per lens, one shader for all. mesh gives middle and size of the glass; without it the lens is flat. */
export function glass(ctx, coating, mesh = null) {
  const c = typeof coating === 'string' ? coatingFor(coating) : { ...COATINGS.scope, ...coating }, m = new THREE.MeshStandardMaterial({ color: c.body, metalness: 0, roughness: 0.06, transparent: true, opacity: c.dim, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, premultipliedAlpha: true });
  // Reflections are added, the glass itself dims what is behind it.
  m.blending = THREE.CustomBlending; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor; m.blendSrcAlpha = THREE.ZeroFactor; m.blendDstAlpha = THREE.OneFactor; m.name = 'weapon glass'; m.userData.noShadow = true;
  const mid = new THREE.Vector4(0, 0, 0, 0), u = { lkFront: { value: new THREE.Color(c.front) }, lkBack: { value: new THREE.Color(c.back) }, lkEdge: { value: new THREE.Color(c.edge) }, lkLens: { value: new THREE.Vector4(c.bend, c.gain, c.dust ?? 1, 0) }, lkMid: { value: mid } };
  if (mesh?.geometry) { const g = mesh.geometry, s = new THREE.Vector3(); g.boundingBox ?? g.computeBoundingBox(); mesh.updateWorldMatrix(true, false); const k = s.setFromMatrixColumn(mesh.matrixWorld, 0).length() || 1; g.boundingBox.getCenter(s).multiplyScalar(k); mid.set(s.x, s.y, s.z, 0); g.boundingBox.getSize(s); mid.w = 2 / (Math.max(s.x, s.y, s.z) * k || 1); }
  const setup = (level) => {
    const two = level.lens > 1; m.defines = { STANDARD: '' }; if (two) m.defines.LK_TWO = ''; m.needsUpdate = true; m.customProgramCacheKey = () => `ara-look glass ${two ? 2 : 1}`;
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u); if (two) s.uniforms.lkMarks = microMap(ctx, 'marks', level.anisotropy);
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>${VERT_PARS}`).replace('#include <project_vertex>', `#include <project_vertex>${VERT}`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>${PARS}`).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>${BEND}`).replace('#include <opaque_fragment>', OUT).replace('#include <premultiplied_alpha_fragment>', '');
    };
  };
  m.userData.look = 'glass'; return { material: m, uniforms: u, apply: setup };
}
