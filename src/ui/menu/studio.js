// Portrait light for the showcase soldier. Real lights would change the light count and recompile every material of the level, so the
// soldier and the weapon get private copies of their materials with two soft lights added in the shader. Directions are in view space.
import * as THREE from 'three';
const LIGHTS = /* glsl */`
{
  float studioAo = 1.;
  #ifdef USE_AOMAP
    studioAo = texture2D(aoMap, vAoMapUv).r;
  #endif
  IncidentLight studio; studio.visible = true; vec3 studioN;
  #define STUDIO(i) studio.direction = studioDir[i]; studio.color = studioColor[i] * studioAo; studioN = normalize(mix(geometryNormal, studioDir[i], studioWrap[i])); RE_Direct(studio, geometryPosition, studioN, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
  STUDIO(0) STUDIO(1) STUDIO(2)
  // Low sun behind the soldier: light caught by the fuzz of cloth and skin along the outline. It follows the shape, not the weave (whose single threads
  // would flash up as dots), and leaves out edges that are only a pixel or two wide. Pouches, buckles and the weapon get next to none of it (studioFuzz):
  // their many narrow faces, seen from the side, came out as dotted bright lines, with multisampling even more than without.
  vec3 studioRound = mix(nonPerturbedNormal, geometryNormal, .2); studioRound /= max(length(studioRound), 1e-4);
  float studioFacing = abs(dot(studioRound, geometryViewDir)), studioStep = fwidth(studioFacing), studioEdge = 1. - min(1., studioFacing + studioStep * .35);
  studioEdge = studioFuzz * studioEdge * studioEdge * (1. - smoothstep(.12, .45, studioStep)) * smoothstep(-.3, .55, dot(studioRound, studioSun)) * studioAo;
  reflectedLight.directDiffuse += studioRim * studioEdge * (1. - metalnessFactor) * mix(material.diffuseColor, vec3(.32), .4);
}`;
export function createStudio(ctx) {
  const v = (x, y, z) => new THREE.Vector3(x, y, z).normalize();
  const uniforms = {
    // broad daylight bounce from the front left, teal light from the hall on the right, warm floor bounce from below
    studioDir: { value: [v(-0.62, 0.42, 0.66), v(0.93, 0.18, -0.08), v(0.1, -0.86, 0.4)] },
    studioColor: { value: [new THREE.Color(1, 0.95, 0.88).multiplyScalar(0.5), new THREE.Color(0.35, 0.85, 0.86).multiplyScalar(0.5), new THREE.Color(1, 0.72, 0.48).multiplyScalar(0.2)] },
    studioSun: { value: v(0, 0.4, -1) }, studioRim: { value: new THREE.Color(1, 0.74, 0.46).multiplyScalar(3.6) },
    studioWrap: { value: [0.28, 0.1, 0.3] },
  };
  const copies = new Map(), dressed = new Map();
  function copyOf(src) {
    if (!src?.isMeshStandardMaterial) return src; if (copies.has(src)) return copies.get(src);
    const data = src.userData; let m; try { src.userData = {}; m = new src.constructor().copy(src); } finally { src.userData = data; }
    m.name = `${src.name}:studio`; m.envMap = src.envMap;
    m.onBeforeCompile = (shader, renderer) => { src.onBeforeCompile(shader, renderer); Object.assign(shader.uniforms, uniforms, { studioFuzz: { value: /^man/.test(src.name) ? 1 : /^kit/.test(src.name) ? 0.12 : 0 } });
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 studioDir[3]; uniform vec3 studioColor[3]; uniform float studioWrap[3]; uniform vec3 studioSun, studioRim; uniform float studioFuzz;').replace('#include <lights_fragment_begin>', '#include <lights_fragment_begin>' + LIGHTS); };
    m.customProgramCacheKey = () => `${src.customProgramCacheKey()}|studio`; copies.set(src, m); return m;
  }
  return {
    uniforms,
    /** Dresses every standard material below `root`; safe to call again after a weapon change. */
    dress(root) { root.traverse((o) => { if (!o.isMesh || dressed.has(o)) return; dressed.set(o, o.material); o.material = Array.isArray(o.material) ? o.material.map(copyOf) : copyOf(o.material); }); },
    /** Gives every mesh its own material back; the soldier returns to the pool of the characters system. */
    undress() { for (const [o, m] of dressed) o.material = m; dressed.clear(); },
    dispose() { this.undress(); for (const m of copies.values()) m.dispose(); copies.clear(); },
  };
}
