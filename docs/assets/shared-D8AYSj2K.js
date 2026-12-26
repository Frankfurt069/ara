import{U as e,io as t,ir as n,no as r,ro as i}from"./three.core-BYoksY3U.js";function a(){let a=()=>new i,o=e=>Array.from({length:e},()=>new t);return{uTime:{value:0},uAim:{value:0},uRes:{value:new r(1,1)},uDepth:{value:null},uHasDepth:{value:0},uReversed:{value:0},uProj:{value:new n},uSunView:{value:a()},uSunColor:{value:new e(1,.8,.6)},uUpView:{value:a()},uSky:{value:new e(.55,.62,.72)},uGround:{value:new e(.28,.24,.2)},uWind:{value:new i(-.9,.05,.35)},uFogColor:{value:new e(0,0,0)},uFogDensity:{value:0},uShadowMap:{value:null},uShadowMatrix:{value:new n},uShadowBias:{value:0},uHasShadow:{value:0},uFlashPos:{value:o(3)},uFlashColor:{value:o(3)}}}var o={finish:`
  float fxA = gl_FragColor.a > .004 ? gl_FragColor.a : 1.; gl_FragColor.rgb = max(gl_FragColor.rgb, vec3(0.)) / fxA;
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor.rgb *= fxA;`,depth:`
uniform highp sampler2D uDepth; uniform vec2 uRes; uniform float uHasDepth, uReversed; uniform mat4 uProj;
float viewZFrom(float d){ float z = uReversed > .5 ? d : d * 2. - 1.; return uProj[3][2] / (uProj[2][2] + z); }
float sceneViewZ(vec2 uv){ return viewZFrom(textureLod(uDepth, uv, 0.).r); }
#ifdef VIEW_LAYER
float softFade(float fragZ, float softness){ return 1.; }
#else
float softFade(float fragZ, float softness){ if (uHasDepth < .5) return 1.; float s = sceneViewZ(gl_FragCoord.xy / uRes); return smoothstep(0., 1., (s - fragZ) / max(softness, 1e-3)); }
#endif`,noise:`
float fxHash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float fxNoise(vec2 x){ vec2 i = floor(x), f = fract(x); f = f*f*(3.-2.*f); return mix(mix(fxHash(i), fxHash(i+vec2(1,0)), f.x), mix(fxHash(i+vec2(0,1)), fxHash(i+vec2(1,1)), f.x), f.y); }`,fire:`
vec3 fxFire(float h){ h = clamp(h, 0., 1.); return vec3(smoothstep(0., .35, h), smoothstep(.12, .85, h) * .62, smoothstep(.45, 1.15, h) * .4) * (.4 + 9. * h * h); }`};export{a as n,o as t};