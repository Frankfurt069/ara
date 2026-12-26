import * as THREE from 'three';
// Uniforms shared by every fx material (same objects, updated once per frame) and GLSL that custom effects may include.
export const MAX_FLASH = 3;
export function createUniforms() {
  const v3 = () => new THREE.Vector3(), flash = (n) => Array.from({ length: n }, () => new THREE.Vector4());
  return {
    uTime: { value: 0 }, uAim: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) },           // pixels of the target being drawn
    uDepth: { value: null }, uHasDepth: { value: 0 }, uReversed: { value: 0 }, uProj: { value: new THREE.Matrix4() }, // scene depth, 0 = use hardware depth only
    uSunView: { value: v3() }, uSunColor: { value: new THREE.Color(1, 0.8, 0.6) }, uUpView: { value: v3() },
    uSky: { value: new THREE.Color(0.55, 0.62, 0.72) }, uGround: { value: new THREE.Color(0.28, 0.24, 0.2) },
    uWind: { value: new THREE.Vector3(-0.9, 0.05, 0.35) },
    uFogColor: { value: new THREE.Color(0, 0, 0) }, uFogDensity: { value: 0 },
    uShadowMap: { value: null }, uShadowMatrix: { value: new THREE.Matrix4() }, uShadowBias: { value: 0 }, uHasShadow: { value: 0 },
    uFlashPos: { value: flash(MAX_FLASH) }, uFlashColor: { value: flash(MAX_FLASH) }, // view-space position + range, colour * intensity
  };
}

export const GLSL = {
  // End of every fx shader. Drawn straight to the screen (phones, start levels 2 and 3) the colour needs tone mapping; into a target of the picture chain both includes do nothing.
  finish: /* glsl */ `
  float fxA = gl_FragColor.a > .004 ? gl_FragColor.a : 1.; gl_FragColor.rgb = max(gl_FragColor.rgb, vec3(0.)) / fxA;
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor.rgb *= fxA;`,
  // sceneViewZ(): positive distance along the view axis of the opaque scene at this pixel.
  depth: /* glsl */ `
uniform highp sampler2D uDepth; uniform vec2 uRes; uniform float uHasDepth, uReversed; uniform mat4 uProj;
float viewZFrom(float d){ float z = uReversed > .5 ? d : d * 2. - 1.; return uProj[3][2] / (uProj[2][2] + z); }
float sceneViewZ(vec2 uv){ return viewZFrom(textureLod(uDepth, uv, 0.).r); }
#ifdef VIEW_LAYER
float softFade(float fragZ, float softness){ return 1.; }
#else
float softFade(float fragZ, float softness){ if (uHasDepth < .5) return 1.; float s = sceneViewZ(gl_FragCoord.xy / uRes); return smoothstep(0., 1., (s - fragZ) / max(softness, 1e-3)); }
#endif`,
  noise: /* glsl */ `
float fxHash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float fxNoise(vec2 x){ vec2 i = floor(x), f = fract(x); f = f*f*(3.-2.*f); return mix(mix(fxHash(i), fxHash(i+vec2(1,0)), f.x), mix(fxHash(i+vec2(0,1)), fxHash(i+vec2(1,1)), f.x), f.y); }`,
  // Emission colour of hot gas, h = 0..1 (dark red to yellow-white), HDR.
  fire: /* glsl */ `
vec3 fxFire(float h){ h = clamp(h, 0., 1.); return vec3(smoothstep(0., .35, h), smoothstep(.12, .85, h) * .62, smoothstep(.45, 1.15, h) * .4) * (.4 + 9. * h * h); }`,
};
