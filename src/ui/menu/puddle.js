// Wet hall floor in front of the gate: standing water and a damp film around it, with a true mirror image of the scene.
import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
const shader = {
  name: 'AraWetFloor', uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, uTime: { value: 0 }, uPool: { value: new THREE.Vector4(0, 0, 1, 0) } },
  vertexShader: 'uniform mat4 textureMatrix; varying vec4 vProj; varying vec3 vWorld; varying vec2 vP; void main(){ vP = uv; vProj = textureMatrix * vec4(position, 1.); vec4 w = modelMatrix * vec4(position, 1.); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
  fragmentShader: /* glsl */`uniform sampler2D tDiffuse; uniform float uTime; uniform vec4 uPool; varying vec4 vProj; varying vec3 vWorld; varying vec2 vP;
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 x){ vec2 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1,0)), f.x), mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= .5; } return s; }
void main(){
  vec2 p = vWorld.xz; float edge = smoothstep(0., .22, vP.x) * (1. - smoothstep(.78, 1., vP.x)) * smoothstep(0., .2, vP.y) * (1. - smoothstep(.93, 1., vP.y));
  float near = exp(-dot((p - uPool.xy) * vec2(.8, 1.), (p - uPool.xy) * vec2(.8, 1.)) * uPool.z); float f = fbm(p * .85 + 3.7) + (edge - 1.) * .55 + near * .16, grain = fbm(p * 9.), water = smoothstep(.415, .45, f + (grain - .5) * .045), damp = smoothstep(.16, .42, f + (grain - .5) * .22);
  vec2 ripple = vec2(noise(p * 7. + uTime * .5), noise(p * 7. + 9. - uTime * .45)) - .5; vec2 rough = vec2(noise(p * 46.), noise(p * 46. + 31.)) - .5;
  vec3 view = cameraPosition - vWorld; float dist = length(view), c = max(view.y / dist, 0.), fres = .02 + .98 * pow(1. - c, 5.);
  vec2 uv = vProj.xy / vProj.w + mix(rough * .02, ripple * .0035, water);
  vec3 sharp = textureLod(tDiffuse, uv, .0).rgb, soft = (textureLod(tDiffuse, uv, 3.2).rgb + textureLod(tDiffuse, uv + vec2(0., .03), 4.2).rgb) * .5;
  float mirror = mix(damp * min(1., fres * .55 + .03), min(1., fres * 1.1 + .03), water), dark = mix(damp * .42, .62, water);
  vec3 refl = min(mix(soft, sharp, water), vec3(12.)); gl_FragColor = vec4(refl * mirror, mirror + (1. - mirror) * dark);
}` };
/** pool: [x, z] of the spot that is certain to be wet */
export function createWetFloor({ x0, x1, z0, z1, y, pool }, size) {
  const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0), m = new Reflector(g, { textureWidth: size[0], textureHeight: size[1], clipBias: 0.002, multisample: 0, shader });
  m.rotation.x = -Math.PI / 2; m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); m.name = 'menu wet floor'; const mat = m.material; mat.uniforms.uPool.value.set(pool[0], pool[1], 0.7, 0);
  Object.assign(mat, { transparent: true, depthWrite: false, toneMapped: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const t = m.getRenderTarget().texture; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  return m;
}
