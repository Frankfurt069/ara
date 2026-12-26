import { GLSL, MAX_FLASH } from '../core/shared.js';
// The cloud is marched through as a real volume: no sprites. One draw per cloud, drawn into the reduced-resolution smoke layer.
// Rules kept (docs/CONTRACT.md): fixed step count, no early exit inside the loop (finished rays skip the work with an if), only
// textureLod in the loop, no component picked by a variable, no flat varyings.
export const vertexShader = /* glsl */ `
varying vec3 vWorld;
void main(){ vec4 w = modelMatrix * vec4(position, 1.); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;

const COMMON = /* glsl */ `
varying vec3 vWorld;
uniform vec3 uLo, uHi, uSun, uSunColor, uSky, uGround, uFogColor, uCenter; uniform float uFogDensity, uDense, uThin;
uniform vec4 uFlashPos[${MAX_FLASH}], uFlashColor[${MAX_FLASH}];
${GLSL.depth}
// Where the ray enters and leaves a box.
vec2 span(vec3 o, vec3 inv, vec3 lo, vec3 hi){ vec3 a = (lo - o) * inv, b = (hi - o) * inv, n = min(a, b), f = max(a, b); return vec2(max(n.x, max(n.y, n.z)), min(f.x, min(f.y, f.z))); }
vec3 safeInverse(vec3 d){ return 1. / mix(d, vec3(1e-5), vec3(lessThan(abs(d), vec3(1e-5)))); }
vec3 flashes(vec3 w){ vec3 v = (viewMatrix * vec4(w, 1.)).xyz, s = vec3(0.); for (int i = 0; i < ${MAX_FLASH}; i++) { vec3 d = uFlashPos[i].xyz - v; float r = dot(d, d) + .35, l = uFlashPos[i].w; s += uFlashColor[i].rgb * uFlashColor[i].w * max(0., 1. - r / (l * l + 1e-4)) * exp(-.45 * sqrt(r)) / r; } return s; }`;

const FINISH = /* glsl */ `
  gl_FragColor = vec4(light / max(shown, 1e-4), shown);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * shown, 1. - through * (1. - shade));
  #ifdef IN_SCENE
    vec4 clip = uProj * viewMatrix * vec4(ro + rd * depth, 1.); float z = clip.z / clip.w; gl_FragDepth = clamp(uReversed > .5 ? z : z * .5 + .5, 0., 1.);
  #endif`;

export const fragmentShader = /* glsl */ `
${COMMON}
uniform highp sampler3D uGrid, uNoise; uniform vec3 uGridLo, uGridSize, uFlow, uFlow2, uPot, uJet; uniform float uPuff, uJetPower, uTime, uCell;
#ifdef SHADOWS
uniform highp sampler2DShadow uShadowMap; uniform mat4 uShadowMatrix; uniform float uHasShadow, uShadowBias;
#endif
// Thickness at a point: the grid gives the body, two sizes of billows cut its outline and its inside.
float body(vec3 q, vec4 n, float d, float lod, out float big, out float small){
  small = textureLod(uNoise, q * .63 + uFlow2 + (n.gba - .5) * .13, max(lod + 1.6, 0.)).g; big = n.r;
  return d * 1.95 - (1. - big) * 1.12 - (1. - small) * .42 - uThin * (.5 + 1.5 * (1. - big) + .35 * (1. - small));
}
void main(){
  vec3 ro = cameraPosition, rd = normalize(vWorld - ro), inv = safeInverse(rd), fwd = -vec3(viewMatrix[0].z, viewMatrix[1].z, viewMatrix[2].z);
  float along = max(dot(rd, fwd), .05), scene = uHasDepth > .5 ? sceneViewZ(gl_FragCoord.xy / uRes) / along : 1e4;
  vec2 hit = span(ro, inv, uLo, uHi); float end = min(hit.y, scene), start = max(hit.x, .04);
  float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))), pixel = 2. / (uProj[1][1] * uRes.y);
  #ifdef IN_SCENE
    grain *= .5; // full resolution without the soft layer: the pattern would show
  #endif
  float t = start, last = 0., before = 0., gone = 0., inside = 0., empty = 0., through = 1., depth = 0., weight = 0.; vec3 light = vec3(0.), was = vec3(0.), sunward = uSun * .3, sunColor = mix(vec3(dot(uSunColor, vec3(.2126, .7152, .0722))), uSunColor, .22), sky = mix(vec3(dot(uSky, vec3(.2126, .7152, .0722))), uSky, .45), ground = mix(vec3(dot(uGround, vec3(.2126, .7152, .0722))), uGround, .25); // white smoke: takes only a little of the colour of the sun
  float c = dot(rd, uSun), phase = .84 + .5 * pow(max(c, 0.), 4.) + .16 * max(-c, 0.); // brighter around the sun
  // With the camera in the smoke: a little clearer right in front of the eye and more contrast, so that the billows stay visible.
  vec3 eye = (ro - uGridLo) / uGridSize, in0 = step(vec3(0.), eye) * step(eye, vec3(1.)); float deep = smoothstep(.2, .7, textureLod(uGrid, eye, 0.).r) * in0.x * in0.y * in0.z;
  for (int i = 0; i < STEPS; i++) {
    if (t <= end && through > .008) {
      vec3 p = ro + rd * t, q = (p - uCenter) * uPuff; float near = FINE * (1. + t * .045 + 1.6 * (1. - through)), lod = min(log2(max(t * pixel, near * .1) * 13. + 1e-3), 4.);
      vec4 n = inside > .5 ? textureLod(uNoise, q * .205 + uFlow, max(lod, 0.)) : vec4(.5), g = textureLod(uGrid, (p + (n.gba - .5) * uCell * 1.7 - uGridLo) / uGridSize, 0.); // the billows bend the lookup: hides the cells of the grid
      if (inside < .5) { // empty air: long steps; on contact back to where the smoke begins, then short ones. The edge is found exactly and a small shift per pixel breaks up what is left of the bands
        if (g.r > .1) { inside = 1.; empty = 0.; t = max(start, t - uCell * (.9 * (g.r - .1) / max(g.r - last, .001) + .8)) + grain * FINE * .2; before = 0.; gone = grain * FINE * .2; } else { last = g.r; t += uCell * .9; }
      } else {
        float next = t > end - .001 ? end + 1. : min(t + near, end), big, small;
        float b = body(q, n, g.r, lod, big, small), thick = smoothstep(0., .62 + .3 * uThin, b), now = thick * (.42 + 1.45 * smoothstep(.22, .85, small * .5 + big * .5)) * (.07 + .93 * smoothstep(.1, .95, g.r)) * uDense * mix(1., .35 + 1.8 * smoothstep(.15, 1., t), deep);
        if (now + before > .003) {
          #ifdef DETAIL
            float b2, s2; vec3 q2 = q + sunward * uPuff; float ahead = smoothstep(-.15, 1.6, body(q2, textureLod(uNoise, q2 * .205 + uFlow, lod + .5), g.r, lod + .5, b2, s2));
          #else
            float ahead = smoothstep(0., 1.25, b);
          #endif
          float crease = (.5 + .5 * smoothstep(.05, .9, small)) * (.62 + .38 * smoothstep(.1, .8, big)), low = smoothstep(-.3, 2.6, p.y - uPot.y), sun = g.g * g.a * mix(1.12, .06, ahead) * (.42 + .66 * crease);
          vec3 lit = sunColor * sun * phase + (sky * (.26 + .74 * g.b) * (.34 + .7 * low) + ground * (.1 + .36 * g.a * g.g)) * crease * mix(1.08, .5, ahead);
          float a = 1. - exp(-(now + before) * .5 * gone); // mean of both ends of the last step
          lit *= mix(1., .25 + 1.35 * smoothstep(.2, .85, small * .55 + big * .45), deep);
          light += (was * before + lit * now) / max(now + before, .001) * (through * a); was = lit; depth += t * through * a; weight += through * a; through *= 1. - a;
        }
        before = now; gone = next - t; empty = g.r > .1 ? 0. : empty + 1.; if (empty > 5.) { inside = 0.; last = g.r; start = next; } t = next;
      }
    }
  }
  through = clamp((through - .008) / .992, 0., 1.); depth = weight > 1e-4 ? depth / weight : min(end, 100.);
  vec3 tone = vec3(.75, .765, .78); light *= tone * (1. - through) / max(weight, 1e-4);
  light += tone * flashes(ro + rd * depth) * .3 * (1. - through);

  // The jet out of the pot, as the exact distance between the view ray and its axis.
  if (uJetPower > .001) {
    float len = length(uJet); vec3 ax = uJet / len, w = ro - uPot; float bb = dot(rd, ax), dd = dot(rd, w), ee = dot(ax, w), den = max(1. - bb * bb, 1e-3);
    float u = clamp((ee - bb * dd) / den, 0., len), s = max(0., dot(uPot + ax * u - ro, rd)), wide = .022 + .24 * u * u + .12 * u; vec3 gap = ro + rd * s - (uPot + ax * u);
    float n = textureLod(uNoise, (uPot + ax * u + gap) * vec3(1.5, 1., 1.5) - ax * uTime * 2.6, 0.).g, e = length(gap) / (wide * (.6 + .8 * n));
    float a = uJetPower * exp(-e * e * 1.7) * (1. - smoothstep(.45, 1., u / len)) * (.55 + .45 * n) * smoothstep(0., .05, scene - s + .02);
    vec4 g = textureLod(uGrid, (uPot + ax * u - uGridLo) / uGridSize, 0.); vec3 j = tone * (sunColor * g.a * g.g * (.45 + .4 * n) + sky * (.2 + .8 * g.b) * .8 + ground * .2);
    if (s < depth || through > .5) { light = light * (1. - a) + j * a; through *= 1. - a; } else { light += through * j * a; through *= 1. - a; }
  }
  // Shadow of the cloud on whatever stands behind it: sun that is left where the ray towards the sun reaches the grid.
  float shade = 0.;
  if (uHasDepth > .5 && through > .01 && scene < 120.) {
    vec3 p = ro + rd * scene; vec2 h = span(p, safeInverse(uSun), uGridLo + uCell * .5, uGridLo + uGridSize - uCell * .5);
    if (h.y > max(h.x, 0.)) {
      vec4 g = textureLod(uGrid, (p + uSun * max(h.x, 0.) - uGridLo) / uGridSize, 0.); float lit = g.a;
      #ifdef SHADOWS
        if (uHasShadow > .5) { vec4 m = uShadowMatrix * vec4(p + uSun * .07, 1.); m.xyz /= m.w; lit = m.x > 0. && m.x < 1. && m.y > 0. && m.y < 1. && m.z < 1. ? texture(uShadowMap, vec3(m.xy, m.z + uShadowBias)) : 1.; }
      #endif
      shade = (1. - g.g * g.g * sqrt(g.g)) * .74 * lit / (.26 + .74 * lit); // the sun's part of the light at this point
    }
  }
  float shown = 1. - through, haze = exp(-uFogDensity * uFogDensity * depth * depth); light = mix(uFogColor * shown, light, haze);
  ${FINISH}
}`;

/** Used when the graphics driver rejects the full version: one smooth dome of smoke without textures and loops. */
export const plainShader = /* glsl */ `
${COMMON}
void main(){
  vec3 ro = cameraPosition, rd = normalize(vWorld - ro), mid = vec3((uLo.x + uHi.x) * .5, uLo.y + .4, (uLo.z + uHi.z) * .5), size = max(vec3((uHi.x - uLo.x) * .5, uHi.y - uLo.y - .4, (uHi.z - uLo.z) * .5), vec3(.05)), o = (ro - mid) / size, d = rd / size, fwd = -vec3(viewMatrix[0].z, viewMatrix[1].z, viewMatrix[2].z);
  float along = max(dot(rd, fwd), .05), scene = uHasDepth > .5 ? sceneViewZ(gl_FragCoord.xy / uRes) / along : 1e4, a = dot(d, d), b = dot(o, d), k = b * b - a * (dot(o, o) - .8), r = sqrt(max(k, 0.)), from = max(.05, (-b - r) / a), depth = from, to = min(scene, (-b + r) / a), l = max(0., to - from) * step(0., k);
  float through = exp(-l * l * uDense * .5 * (1. - uThin)), shown = 1. - through, shade = 0.; vec3 n = o + d * from; float up = clamp(n.y * .5 + .5, 0., 1.), sun = clamp(dot(normalize(n + vec3(1e-4)), uSun) * .5 + .5, 0., 1.);
  vec3 light = .85 * (uSunColor * sun * .8 + mix(uGround, uSky, up) + flashes(ro + rd * from) * .3) * shown; float haze = exp(-uFogDensity * uFogDensity * from * from); light = mix(uFogColor * shown, light, haze);
  ${FINISH}
}`;
