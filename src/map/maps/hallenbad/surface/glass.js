// Wired glass, blind with steam: noise decides where it is clear; the wires run in a 25 mm grid.
import * as THREE from 'three';
export function glass(ctx) {
  const m = new THREE.MeshStandardMaterial({ color: 0xb9c6c4, roughness: 0.34, metalness: 0, transparent: true, opacity: 0.62, side: THREE.DoubleSide, depthWrite: false, emissive: 0xcfe2ea, emissiveIntensity: 1 }); m.name = 'hallenbad glass'; if (ctx.mobile) { m.emissiveIntensity = 0.55; m.opacity = 0.8; return m; }
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying float vUp;').replace('#include <project_vertex>', '#include <project_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.)).xyz; vUp = step(.5, abs(normal.y));');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vWP; varying float vUp; float g3(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float gn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(g3(i), g3(i + vec3(1.,0.,0.)), f.x), mix(g3(i + vec3(0.,1.,0.)), g3(i + vec3(1.,1.,0.)), f.x), f.y), mix(mix(g3(i + vec3(0.,0.,1.)), g3(i + vec3(1.,0.,1.)), f.x), mix(g3(i + vec3(0.,1.,1.)), g3(i + vec3(1.,1.,1.)), f.x), f.y), f.z); }`)
      .replace('#include <map_fragment>', `float s = mix(vWP.x + vWP.z, vWP.x, vUp), t = mix(vWP.y, vWP.z, vUp), film = gn(vWP * vec3(1.1, .8, 1.1)) * .5 + gn(vec3(vWP.x * 9., vWP.y * .7, vWP.z * 9.)) * .32 + gn(vWP * 14.) * .18, blind = smoothstep(.2, .72, film);
vec2 w = abs(fract(vec2(s, t) / .025) - .5), wf = fwidth(vec2(s, t) / .025); float wire = max(1. - smoothstep(.0, .06 + wf.x, w.x), 1. - smoothstep(.0, .06 + wf.y, w.y)) * (1. - smoothstep(.25, .7, max(wf.x, wf.y)));
diffuseColor.rgb *= mix(vec3(.55, .56, .5), vec3(1.), blind) * (1. - wire * .5); diffuseColor.a = clamp(mix(.34, .9, blind) + wire * .25, 0., 1.);`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= mix(.35, 1., blind) * (1. - wire * .45);');
  };
  m.customProgramCacheKey = () => 'hallenbad-glass'; return m;
}
