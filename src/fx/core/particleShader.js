import { GLSL, MAX_FLASH } from './shared.js';
// Motion is a closed formula of the spawn data, so a living particle costs no CPU time and no upload.
// Attribute layout (8 vec4, see particles.js):
//   aPos pos,birth | aVel vel,life | aSize size0,size1,rot,spin | aCol rgb,alpha
//   aPhys drag,gravity,floorY,turbulence | aAnim frame,frameCount,fps(0 = over life),stretch
//   aFade in,out,growPower,seed | aMat additive,heat,lit(0 = unlit, else ambient access 0..1),wind
export const vertexShader = /* glsl */ `
attribute vec4 aPos, aVel, aSize, aCol, aPhys, aAnim, aFade, aMat;
uniform float uTime, uHasShadow, uShadowBias; uniform vec2 uRes;
uniform vec3 uSunView, uUpView, uWind, uSunColor, uSky, uGround, uFogColor; uniform float uFogDensity;
uniform mat4 uShadowMatrix; uniform vec4 uFlashPos[${MAX_FLASH}], uFlashColor[${MAX_FLASH}];
#ifdef SHADOWS
uniform highp sampler2DShadow uShadowMap;
#endif
varying vec2 vQuad; varying float vZ, vShadow;
#ifdef VIEW_LAYER
varying vec2 vEye; // place on the screen, 1 = half its height
#endif
flat varying vec4 vColor, vInfo, vAnim; flat varying vec3 vSun, vUp, vFlashDir, vFlash; flat varying float vHeat;
float sunShadow(vec3 w){
#ifdef SHADOWS
  if (uHasShadow < .5) return 1.; vec4 c = uShadowMatrix * vec4(w, 1.); c.xyz /= c.w; c.z += uShadowBias;
  if (c.x < 0. || c.x > 1. || c.y < 0. || c.y > 1. || c.z > 1.) return 1.;
  #if SHADOW_TAPS > 1
  float r = .0022; return .25 * (texture(uShadowMap, vec3(c.xy + vec2(r, r*.4), c.z)) + texture(uShadowMap, vec3(c.xy + vec2(-r*.4, r), c.z)) + texture(uShadowMap, vec3(c.xy + vec2(-r, -r*.4), c.z)) + texture(uShadowMap, vec3(c.xy + vec2(r*.4, -r), c.z)));
  #else
  return texture(uShadowMap, c.xyz);
  #endif
#else
  return 1.;
#endif
}
void main(){
  float t = uTime - aPos.w, life = aVel.w; vQuad = position.xy * 2.;
  if (t < 0. || t >= life) { gl_Position = vec4(2., 2., 2., 1.); vColor = vec4(0.); return; }
  float n = t / life, k = max(aPhys.x, .05), e = exp(-k * t), s = (1. - e) / k;
  vec3 wind = uWind * aMat.w, g = vec3(0., -aPhys.y, 0.), acc = g / k;
  vec3 p = aPos.xyz + aVel.xyz * s + (wind + acc) * (t - s), v = aVel.xyz * e + (wind + acc) * (1. - e);
  float sd = aFade.w, tu = aPhys.w * n;
  p += tu * vec3(sin(p.y * 1.7 + sd * 40. + t * 1.1) + .5 * sin(p.z * 3.9 + sd * 71.), .6 * sin(p.x * 2.1 + sd * 23. + t * .9), cos(p.y * 1.9 + sd * 57. + t * 1.3) + .5 * cos(p.x * 3.7 + sd * 91.));
  float under = aPhys.z - p.y; if (under > 0.) { p.y = aPhys.z + .01 + under * .35 * exp(-under * 2.5); v.y = abs(v.y) * .3 * exp(-under * 2.5); }

  float size = mix(aSize.x, aSize.y, 1. - pow(1. - n, aFade.z));
  float alpha = aCol.a * (aFade.x > 0. ? smoothstep(0., max(aFade.x, 1e-3), n) : 1.) * (1. - smoothstep(1. - max(aFade.y, 1e-3), 1., n));
  vec4 mv = viewMatrix * vec4(p, 1.); float dist = -mv.z;
  float px = dist * 2. / (projectionMatrix[1][1] * uRes.y); // metres per pixel here
  vec2 ax, ay; vec2 half2 = vec2(size * .5);
#ifdef GLOW
  float wide = max(size, px * 1.5); alpha *= size / wide; half2 = vec2(wide * .5); // thin sparks fade instead of flickering
#endif
  if (aAnim.w > 0.) { vec3 vv = mat3(viewMatrix) * v; float l = length(vv.xy); ay = l > 1e-4 ? vv.xy / l : vec2(0., 1.); ax = vec2(ay.y, -ay.x); half2.y += l * aAnim.w * .5; }
  else { float r = aSize.z + aSize.w * s, c = cos(r), q = sin(r); ax = vec2(c, q); ay = vec2(-q, c); }
  mv.xy += ax * position.x * 2. * half2.x + ay * position.y * 2. * half2.y;
#ifndef VIEW_LAYER
  alpha *= smoothstep(.12, .45 + size * .35, dist);
#endif
  if (alpha <= 0.) { gl_Position = vec4(2., 2., 2., 1.); return; }
  gl_Position = projectionMatrix * mv; vZ = dist;
#ifdef VIEW_LAYER
  vEye = mv.xy * projectionMatrix[1][1] / max(dist, 1e-3);
#endif
  vec3 X = vec3(ax, 0.), Y = vec3(ay, 0.);
  vSun = vec3(dot(uSunView, X), dot(uSunView, Y), uSunView.z); vUp = vec3(dot(uUpView, X), dot(uUpView, Y), uUpView.z);
  vec2 o = (ax * position.x + ay * position.y) * size; mat3 iv = transpose(mat3(viewMatrix));
  vShadow = aMat.z > 0. ? sunShadow(p + iv[0] * o.x + iv[1] * o.y) : 1.;
  vFlash = vec3(0.); vFlashDir = vec3(0., 0., 1.);
#ifndef VIEW_LAYER
  if (aMat.z > 0.) { vec3 fd = vec3(0.); for (int i = 0; i < ${MAX_FLASH}; i++) { vec3 d = uFlashPos[i].xyz - mv.xyz; float a = dot(d, d) + size * size * .1 + .05, w = uFlashColor[i].w * max(0., 1. - a / (uFlashPos[i].w * uFlashPos[i].w + 1e-4)) / a; vFlash += uFlashColor[i].rgb * w; fd += d / max(length(d), 1e-4) * w; } fd += vec3(0., 0., 1e-4); fd = normalize(fd); vFlashDir = vec3(dot(fd, X), dot(fd, Y), fd.z); }
#endif
  vColor = vec4(aCol.rgb, alpha); vInfo = vec4(aMat.x, size, aMat.z, sd); vHeat = aMat.y * (1. - n);
  float fr = aAnim.z > 0. ? t * aAnim.z : n * max(aAnim.y - 1., 0.), f0 = floor(fr);
  vAnim = vec4(aAnim.x + mod(f0, max(aAnim.y, 1.)), aAnim.x + (aAnim.z > 0. ? mod(f0 + 1., max(aAnim.y, 1.)) : min(f0 + 1., max(aAnim.y - 1., 0.))), fr - f0, t);
}`;

export const fragmentShader = /* glsl */ `
varying vec2 vQuad; varying float vZ, vShadow;
flat varying vec4 vColor, vInfo, vAnim; flat varying vec3 vSun, vUp, vFlashDir, vFlash; flat varying float vHeat;
uniform vec3 uSunColor, uSky, uGround, uFogColor; uniform float uFogDensity;
#ifdef VIEW_LAYER
varying vec2 vEye; uniform float uAim; // 1 = eye behind the sight: flames and smoke leave its middle clear
#endif
${GLSL.depth}
${GLSL.noise}
${GLSL.fire}
#ifdef TEXTURED
uniform sampler2D uMapA; uniform sampler2D uMapB; uniform sampler2D uMotion; uniform vec2 uGrid; uniform float uMotionScale;
vec2 cell(float i, vec2 q){ vec2 c = vec2(mod(i, uGrid.x), floor(i / uGrid.x)); return (c + clamp(q, .004, .996)) / uGrid; }
vec4 frames(sampler2D m, vec2 a, vec2 b){ return mix(texture2D(m, a), texture2D(m, b), vAnim.z); }
#endif
// Six-way light: how bright the puff is when lit from direction d, from six baked directions.
float sixWay(vec3 d, vec3 pos, vec3 neg){ vec3 w = d * d; return dot(w, vec3(d.x > 0. ? pos.x : neg.x, d.y > 0. ? pos.y : neg.y, d.z > 0. ? pos.z : neg.z)); }
void main(){
  float r2 = dot(vQuad, vQuad);
#ifdef DISTORT
  float m = vColor.a * (1. - smoothstep(0., 1., r2)); if (m <= 0.) discard; m *= softFade(vZ, .1);
  vec2 q = vQuad * 2.6 + vInfo.w * 60.; float t = vAnim.w * 3.;
  vec2 o = vec2(fxNoise(q + vec2(0., -t)) + .5 * fxNoise(q * 2.3 + vec2(3., -t * 1.7)), fxNoise(q.yx + vec2(9., -t)) + .5 * fxNoise(q.yx * 2.3 + vec2(5., -t * 1.7))) - .75;
  gl_FragColor = vec4(o * m * .02, 0., 0.); return;
#else
#ifdef GLOW
  float x = abs(vQuad.x), y = abs(vQuad.y), core = exp(-x * x * 7.) * (1. - smoothstep(.55, 1., y)) * (1. - x * x * x * x); // soft streak or dot
  float a = vColor.a * core * softFade(vZ, .06), fog = exp(-uFogDensity * uFogDensity * vZ * vZ);
  gl_FragColor = vec4(vColor.rgb * a * fog, a * (1. - vInfo.x));
#endif
#ifdef TEXTURED
  vec2 q = vec2(vQuad.x * .5 + .5, .5 - vQuad.y * .5), ua = cell(vAnim.x, q), ub = cell(vAnim.y, q);
  #ifdef MOTION
    vec2 ma = (texture2D(uMotion, ua).rg * 2. - 1.) * uMotionScale, mb = (texture2D(uMotion, ub).rg * 2. - 1.) * uMotionScale;
    ua = cell(vAnim.x, q - ma * vAnim.z); ub = cell(vAnim.y, q + mb * (1. - vAnim.z));
  #endif
  vec4 A = frames(uMapA, ua, ub); float cover = min(1., A.a * vColor.a); if (cover < .002) discard;
  float front = vZ - vInfo.y * .22 * max(0., 1. - r2) * A.a; // the puff has thickness towards the viewer
  cover *= softFade(front, clamp(vInfo.y * .3, .04, 1.2));
  #ifdef VIEW_LAYER
    cover *= 1. - uAim * .95 * (1. - smoothstep(.09, .28, length(vEye)));
  #endif
  vec3 lit = vec3(1.), glow = vec3(0.), sun = uSunColor * vShadow;
  float phase = .75 + .9 * pow(max(0., -vSun.z), 3.); // brighter against the sun
  #ifdef SIXWAY
    vec4 B = frames(uMapB, ua, ub);
    if (vInfo.z > 0.) lit = sun * sixWay(vSun, A.rgb, B.rgb) * phase + vInfo.z * (uSky * sixWay(vUp, A.rgb, B.rgb) + uGround * sixWay(-vUp, A.rgb, B.rgb) + (uSky + uGround) * .2 * dot(A.rgb + B.rgb, vec3(.1667))) + vFlash * sixWay(vFlashDir, A.rgb, B.rgb);
    if (vHeat > 0.) glow = fxFire(B.a * vHeat) * min(1., vHeat * 2.);
    vec3 base = vColor.rgb;
  #else
    if (vInfo.z > 0.) lit = sun * (.35 + .3 * vSun.z + .3 * vSun.y) * phase + vInfo.z * mix(uGround, uSky, .5 + .25 * vUp.y) + vFlash * .5;
    vec3 base = vColor.rgb * A.rgb;
    if (vHeat > 0.) glow = A.rgb * vHeat * 8.;
  #endif
  float fog = exp(-uFogDensity * uFogDensity * vZ * vZ);
  vec3 c = base * lit; c = mix(uFogColor, c, fog) + glow * fog;
  gl_FragColor = vec4(c * cover, cover * (1. - vInfo.x));
#endif
${GLSL.finish.replace('gl_FragColor.a > .004 ?', 'vInfo.x < .01 && gl_FragColor.a > .004 ?')} // light is added, not spread over its cover
  #ifdef TONE_MAPPING
    if (vInfo.x > .01) gl_FragColor.rgb *= sqrt(max(gl_FragColor.rgb, vec3(0.))); // straight onto the screen: adding there counts far too much for faint light
  #endif
#endif
}`;
