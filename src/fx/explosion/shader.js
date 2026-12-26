import { GLSL, MAX_FLASH } from '../core/shared.js';
// Gas and dust of the blast: pictures of a simulated volume with light baked from six sides, coloured and lit here.
// Attributes, all vec4 (cloud.js fills them):
//   aPos position, birth | aVel velocity, life | aSize start, end, rotation, spin | aCol dust colour, opacity
//   aPhys drag, rise, floor height, swirl | aAnim first frame, pictures of the film (0 = still), head start in seconds, mirror (1 or -1)
//   aFade in, out, growth power, seed | aMat film speed (picture number = speed * sqrt(seconds + head start) - 2), soot (0..1), ambient access (0..1), upright (1 = stands on the ground)
// Rules of docs/CONTRACT.md: no early exit in loops, no picked components, plain varyings, texture() for shadow lookups in the vertex shader.
export const vertexShader = /* glsl */ `
attribute vec4 aPos, aVel, aSize, aCol, aPhys, aAnim, aFade, aMat;
uniform float uTime, uHasShadow, uShadowBias; uniform vec3 uSunView, uUpView, uWind;
uniform mat4 uShadowMatrix; uniform vec4 uFlashPos[${MAX_FLASH}], uFlashColor[${MAX_FLASH}];
#ifdef SHADOWS
uniform highp sampler2DShadow uShadowMap;
#endif
varying vec2 vQuad; varying vec4 vColor, vInfo, vAnim, vSun, vUp, vFlashDir; varying vec3 vFlash;
float sunAt(vec3 w){
#ifdef SHADOWS
  vec4 c = uShadowMatrix * vec4(w, 1.); c.xyz /= c.w; c.z += uShadowBias; vec2 q = abs(c.xy - .5); float r = .0025;
  float s = .25 * (texture(uShadowMap, vec3(c.xy + vec2(r, r * .4), c.z)) + texture(uShadowMap, vec3(c.xy + vec2(-r * .4, r), c.z)) + texture(uShadowMap, vec3(c.xy + vec2(-r, -r * .4), c.z)) + texture(uShadowMap, vec3(c.xy + vec2(r * .4, -r), c.z)));
  return mix(1., s, uHasShadow * step(max(q.x, q.y), .497) * step(c.z, 1.));
#else
  return 1.;
#endif
}
void main(){
  float t = uTime - aPos.w, life = max(aVel.w, 1e-3), on = step(0., t) * step(t, life), n = clamp(t / life, 0., 1.), k = max(aPhys.x, .05), e = exp(-k * max(t, 0.)), s = (1. - e) / k, up = aMat.w;
  vec3 wind = uWind * .5 * (1. - up); vec3 p = aPos.xyz + aVel.xyz * s + (wind + vec3(0., aPhys.y / k, 0.)) * (max(t, 0.) - s);
  float sd = aFade.w, tu = aPhys.w * n; p += tu * vec3(sin(p.y * 1.7 + sd * 40. + t * 1.1) + .5 * sin(p.z * 3.9 + sd * 71.), .4 * sin(p.x * 2.1 + sd * 23. + t * .9), cos(p.y * 1.9 + sd * 57. + t * 1.3) + .5 * cos(p.x * 3.7 + sd * 91.));
  float size = mix(aSize.x, aSize.y, 1. - pow(1. - n, aFade.z)); p.y = max(p.y, aPhys.z + size * .30 * (1. - up));
  float alpha = on * aCol.a * smoothstep(0., max(aFade.x, 1e-3), n) * (1. - smoothstep(1. - max(aFade.y, 1e-3), 1., n));
  vec4 mv = viewMatrix * vec4(p, 1.); vec3 upv = mat3(viewMatrix) * vec3(0., 1., 0.), toCam = normalize(-mv.xyz + vec3(0., 0., 1e-4));
  float r = aSize.z + aSize.w * s, c = cos(r), q = sin(r); vec3 X = vec3(c, q, 0.), Y = vec3(-q, c, 0.);
  // standing pictures keep their foot on the ground and turn around the vertical axis; seen from above they lean back and step towards the viewer, over the crater
  vec3 side = cross(upv, toCam); float sl = length(side); side = sl > .05 ? side / sl : vec3(1., 0., 0.); vec3 tall = cross(toCam, side); X = mix(X, side, up); Y = mix(Y, tall, up); X *= aAnim.w;
  vec2 o = position.xy * size; o.y += up * size * (.5 - .035); vec3 fore = toCam - upv * dot(toCam, upv); mv.xyz += fore * (up * size * .26 * smoothstep(.15, .8, dot(toCam, upv))); vec3 at = mv.xyz + X * o.x + Y * o.y; float dist = -mv.z; vQuad = position.xy * 2.;
  alpha *= smoothstep(.15, .5 + size * .22, length(mv.xyz)); // not a wall in front of the eyes when standing inside
  gl_Position = alpha > 0. ? projectionMatrix * vec4(at, 1.) : vec4(2., 2., 2., 1.);
  vec3 iv = (vec4(X * o.x + Y * o.y, 0.) * viewMatrix).xyz; float sun = .5 * (sunAt(p + iv * .55) + sunAt(p + iv * .2 + vec3(0., size * .12, 0.)));
  vSun = vec4(dot(uSunView, X), dot(uSunView, Y), dot(uSunView, toCam), sun); vUp = vec4(dot(uUpView, X), dot(uUpView, Y), dot(uUpView, toCam), size);
  vec3 fd = vec3(0., 0., 1e-4), fl = vec3(0.);
  for (int i = 0; i < ${MAX_FLASH}; i++) { vec3 d = uFlashPos[i].xyz - at; float a = dot(d, d) + size * size * .12 + .1, w = uFlashColor[i].w * max(0., 1. - a / (uFlashPos[i].w * uFlashPos[i].w + 1e-4)) / a; fl += uFlashColor[i].rgb * w; fd += normalize(d + vec3(0., 0., 1e-4)) * w; }
  fd = normalize(fd); vFlash = min(fl, vec3(30.)); vFlashDir = vec4(dot(fd, X), dot(fd, Y), dot(fd, toCam), sd);
  float film = step(.5, aAnim.y), last = max(aAnim.y - 1., 0.), fr = film * clamp(aMat.x * sqrt(max(t, 0.) + aAnim.z) - 2., 0., last), f0 = min(floor(fr), max(last - 1., 0.));
  vAnim = vec4(aAnim.x + f0, aAnim.x + min(f0 + 1., last), fr - f0, t); vColor = vec4(aCol.rgb, alpha); vInfo = vec4(-at.z, film, aMat.y, aMat.z);
}`;

export const fragmentShader = /* glsl */ `
varying vec2 vQuad; varying vec4 vColor, vInfo, vAnim, vSun, vUp, vFlashDir; varying vec3 vFlash;
uniform vec3 uSunColor, uSky, uGround, uFogColor; uniform float uFogDensity; uniform vec2 uGrid; uniform sampler2D uMapA, uMapB, uMapC;
${GLSL.depth}
${GLSL.noise}
vec2 cell(float i, vec2 q){ i = floor(i + .5); return (vec2(mod(i, uGrid.x), floor(i / uGrid.x)) + clamp(q, .003, .997)) / uGrid; }
float six(vec3 d, vec3 pos, vec3 neg){ vec3 w = d * d, s = step(0., d); return dot(w, mix(neg, pos, s)); }
// Colour of glowing gas: h = how much of it is seen, k = how hot it still is. White-yellow only while it is new, then dull orange.
vec3 glowing(float h, float k){ float b = h * k; return vec3(1., .20 + .50 * smoothstep(.12, .9, b), .02 + .42 * smoothstep(.55, 1.3, b)) * (b * b * (3. + 34. * b)); }
void main(){
  vec2 q = vec2(vQuad.x * .5 + .5, .5 - vQuad.y * .5), ca = cell(vAnim.x, q), cb = cell(vAnim.y, q); float f = clamp(vAnim.z, 0., 1.), film = vInfo.y;
  vec4 C = texture2D(uMapC, ca); vec2 m = (C.rg - vec2(.50196)) * MOTION * film; ca = cell(vAnim.x, q - m * f); cb = cell(vAnim.y, q + m * (1. - f));
  vec4 A = mix(texture2D(uMapA, ca), texture2D(uMapA, cb), f), B = mix(texture2D(uMapB, ca), texture2D(uMapB, cb), f);
  float size = vUp.w, r2 = min(dot(vQuad, vQuad), 1.), fine = fxNoise(q * size * 9. + vFlashDir.w * 57.) * .6 + fxNoise(q * size * 21. + vFlashDir.w * 91.) * .4; // grain finer than the pictures
  float a = clamp(A.a + (fine - .5) * .9 * A.a * (1. - A.a), 0., 1.), front = vInfo.x - size * .16 * (1. - r2) * A.a, cover = min(1., a * vColor.a) * softFade(front, clamp(size * .16, .05, .7)), hot = B.a * film * (1. - smoothstep(.04, .17, vAnim.w)) * step(.5, film);
  float foot = mix(1., smoothstep(0., .02 + .11 * smoothstep(.05, .6, vUp.z), 1. - q.y), film); cover *= foot; hot *= foot; // no cut edge where the picture stands in front of the ground
  hot *= (.72 + .56 * fine) * softFade(vInfo.x - size * .1, .3) * step(1e-4, vColor.a); if (cover + hot < .002) discard;
  float soot = clamp(C.b * vInfo.z, 0., 1.), cool = exp(-vAnim.w * 6.); vec3 base = mix(vColor.rgb, vec3(.034, .028, .024), soot) * (.9 + .2 * fine);
  float phase = .72 + .85 * pow(max(0., -vSun.z), 3.); vec3 sky = uSky * six(vUp.xyz, A.rgb, B.rgb) + uGround * six(-vUp.xyz, A.rgb, B.rgb) + (uSky + uGround) * .18 * dot(A.rgb + B.rgb, vec3(.16667));
  vec3 lit = uSunColor * vSun.w * six(vSun.xyz, A.rgb, B.rgb) * phase + vInfo.w * sky + vFlash * .4 * six(vFlashDir.xyz, A.rgb, B.rgb);
  lit += vec3(1., .36, .08) * hot * hot * cool * .8; // the fire lights the dust around it
  float fog = exp(-uFogDensity * uFogDensity * vInfo.x * vInfo.x); vec3 col = mix(uFogColor, base * lit, fog);
  gl_FragColor = vec4(col * cover + glowing(hot, cool) * fog, cover);
${GLSL.finish}
}`;

// The pressure front: bends the picture behind it for a few frames. uShock: centre, birth; uShape: end radius, seconds, strength, unused.
export const shockVertex = /* glsl */ `
attribute vec4 aShock, aShape; uniform float uTime; varying vec2 vQuad; varying vec4 vInfo;
void main(){
  float t = uTime - aShock.w, n = clamp(t / max(aShape.y, 1e-3), 0., 1.), on = step(0., t) * step(t, aShape.y), r = aShape.x * (1. - pow(1. - n, 2.2)) + .2; vec4 mv = viewMatrix * vec4(aShock.xyz, 1.); float d = max(-mv.z, .01);
  vQuad = position.xy * 2.2; mv.xy += position.xy * 2.2 * r; vInfo = vec4(d, r, aShape.z * on * (1. - n) * (1. - n), n); gl_Position = vInfo.z > 0. ? projectionMatrix * mv : vec4(2., 2., 2., 1.);
}`;
export const shockFragment = /* glsl */ `
varying vec2 vQuad; varying vec4 vInfo;
${GLSL.depth}
void main(){
  float d = length(vQuad), w = mix(.16, .30, vInfo.w), x = (d - .93) / w, ring = exp(-x * x * 5.) * (1. - smoothstep(1., 1.09, d)), z = vInfo.x - vInfo.y * sqrt(max(0., 1. - d * d)) * .7;
  gl_FragColor = vec4(-vQuad / max(d, .05) * ring * vInfo.z * softFade(z, .5), 0., 0.);
}`;
