// The surface of old houses: one material for plaster, brick, stone, tiles and wood, computed in world space so that nothing repeats.
//   every kind  two looks at the same scan, joined where the surface is high, so the tile of the picture cannot be read; broad light and dark; dirt from the vertex colour
//   lime        crumbled plaster: the coat breaks off down to the brick, with a raised edge; rain streaks; old whitewash around the holes
//   wall        rain streaks, damp foot          stone  moss and dust in the joints, worn tops          roof  lichen and moss
// Rules of docs/GPU-SAFETY.md: no loops, no early exits, rising smoothstep edges, guarded lengths.
import * as THREE from 'three';
const HEAD = /* glsl */`
varying vec3 vWP; uniform sampler2D tOrm; vec3 gOrm = vec3(1.); float gRough = 0.; float gHigh = 0.;
#ifdef OLD_LIME
uniform sampler2D tUnder, tUnderN; uniform float uRatio; float gHole = 0.;
#endif
float oh(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float on(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(oh(i),oh(i+vec3(1.,0.,0.)),f.x),mix(oh(i+vec3(0.,1.,0.)),oh(i+vec3(1.,1.,0.)),f.x),f.y),mix(mix(oh(i+vec3(0.,0.,1.)),oh(i+vec3(1.,0.,1.)),f.x),mix(oh(i+vec3(0.,1.,1.)),oh(i+vec3(1.,1.,1.)),f.x),f.y),f.z);}`;
const COLOR = /* glsl */`
float oDirt = vColor.a, oMac = on(vWP * .37) * .6 + on(vWP * 1.4) * .4, oFine = on(vWP * 5.3); vec3 oTint = vColor.rgb;
gOrm = texture2D(tOrm, vMapUv).rgb; vec3 oTex = texture2D(map, vMapUv).rgb; vec3 oN = texture2D(normalMap, vMapUv).xyz;
#ifdef OLD_DETAIL
vec2 oUv = vMapUv * .81 + vec2(.37, .61); vec3 oOrm2 = texture2D(tOrm, oUv).rgb; float oPick = smoothstep(-.07, .07, (on(vWP * .62 + 31.) - .5) * 1.3 + (oOrm2.r - gOrm.r) * .5);
gOrm = mix(gOrm, oOrm2, oPick); oTex = mix(oTex, texture2D(map, oUv).rgb, oPick); oN = mix(oN, texture2D(normalMap, oUv).xyz, oPick);
#endif
#ifdef OLD_CLOSE
{ // within arm's reach: the same scan once more, finer, so that brick and plaster keep their grain where the picture itself runs out of pixels
  float oNear = 1. - smoothstep(1.2, 4.5, length(vViewPosition)); vec2 cUv = vMapUv * 5.3 + vec2(.13, .47);
  float cG = texture2D(map, cUv).g, cM = max(texture2D(map, cUv, 6.).g, .02); oTex *= 1. + clamp(cG / cM - 1., -.45, .45) * .8 * oNear;
  oN.xy += (texture2D(normalMap, cUv).xy - .5) * .6 * oNear;
}
#endif
gRough = gOrm.g; vec3 oCol = oTex * oTint * diffuse; float oUp = 1. - smoothstep(.3, .8, abs(oWN.y));
float oRun = on(vec3(vWP.x * 7.3, vWP.y * .42, vWP.z * 7.3)) * .65 + on(vec3(vWP.x * 19., vWP.y * .9, vWP.z * 19.)) * .35;
oCol *= mix(.8, 1.16, oMac);
#ifdef OLD_LIME
{ // the coat
  float q = on(vWP * .62 + 11.) * .56 + on(vWP * 2.1 + 3.) * .27 + on(vWP * 7.7) * .17 + (gOrm.r - .5) * .03;
  float edge = .735 - oDirt * .13 - (on(vWP * .13 + 5.) - .5) * .16;
  gHole = smoothstep(edge, edge + .014, q); float flake = smoothstep(edge - .05, edge - .036, q + (oFine - .5) * .03), halo = smoothstep(edge - .2, edge, q);
  oCol *= 1. - .2 * smoothstep(.42, .8, oRun) * oUp * (.35 + oDirt);
  oCol = mix(oCol, oCol * vec3(.86, .84, .8), halo * .5); oCol = mix(oCol, oTex * vec3(1.5, 1.4, 1.18), flake * .55);
  oCol = mix(oCol, oCol * vec3(.52, .5, .44), smoothstep(.25, 1., oDirt * .85 + (oMac - .5) * .7) * .75);
  vec2 bUv = vMapUv * uRatio; vec3 brick = texture2D(tUnder, bUv).rgb * mix(.75, 1.5, oFine) * vec3(1.35, 1.2, 1.1);
  float dust = smoothstep(.45, .7, on(vWP * 3.1 + 9.)); brick = mix(brick, vec3(.3, .26, .2) * (.6 + gOrm.r * .5), dust * .55); brick *= mix(.55, 1., smoothstep(edge, edge + .07, q)); // shade under the edge of the coat
  oCol = mix(oCol, brick, gHole); oN = mix(oN, texture2D(tUnderN, bUv).xyz, gHole); gRough = mix(gRough, .92, gHole);
  gHigh = -.016 * gHole - .002 * flake + .02 * on(vWP * 1.1 + 40.);
}
#endif
#ifdef OLD_WALL
oCol *= 1. - .22 * smoothstep(.45, .8, oRun) * oUp; oCol = mix(oCol, oCol * vec3(.5, .52, .42), smoothstep(.3, 1., oDirt + (oMac - .5) * .8) * .8); gHigh = .012 * on(vWP * 1.7);
#endif
#ifdef OLD_STONE
{
  float joint = 1. - smoothstep(.35, .8, gOrm.r), green = smoothstep(.48, .74, on(vWP * .55 + 5.) * .7 + oFine * .3 + oDirt * .28), dust = smoothstep(.2, 1., oDirt + (oMac - .5) * .8);
  oCol = mix(oCol, vec3(.07, .09, .03) * (.6 + oFine), joint * green * .75); oCol = mix(oCol, vec3(.2, .16, .11) * (.5 + gOrm.r * .7), dust * (.35 + joint * .4)); 
  gRough = mix(gRough * mix(.78, 1., oMac), .95, max(dust, joint)); gHigh = .035 * on(vWP * .9 + 20.);
}
#endif
#ifdef OLD_ROOF
{
  float moss = smoothstep(.55, .75, on(vWP * .8 + 2.) * .55 + oFine * .3 + oDirt * .3), lichen = smoothstep(.66, .74, on(vWP * 9.) * .6 + on(vWP * 1.7 + 8.) * .4);
  oCol = mix(oCol, vec3(.1, .11, .045), moss * .6); oCol = mix(oCol, vec3(.34, .32, .24), lichen * .35); oCol *= 1. - .25 * smoothstep(.45, .8, on(vec3(vWP.x * 2.2, vWP.y * .5, vWP.z * 2.2)));
}
#endif
#ifdef OLD_PLAIN
oCol = mix(oCol, oCol * vec3(.55, .5, .42), smoothstep(.2, 1., oDirt + (oMac - .5) * .6) * .8);
#endif
diffuseColor.rgb = oCol;`;
const NORMAL = /* glsl */`
{ vec3 m = oN * 2. - 1.; m.xy *= normalScale; m = tbn * m; normal = m / max(length(m), 1e-6);
#ifdef OLD_HIGH
  vec3 P = -vViewPosition, sx = dFdx(P), sy = dFdy(P), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1) * faceDirection, near = 1. - smoothstep(9., 26., length(P));
  vec3 g = (det < 0. ? -1. : 1.) * (dFdx(gHigh) * r1 + dFdy(gHigh) * r2) * near, k = (abs(det) + 1e-9) * normal - g; normal = k / max(length(k), 1e-9);
#endif
}`;
const AO = /* glsl */`
{ float ao = mix(1., gOrm.r, .9); reflectedLight.indirectDiffuse *= ao; reflectedLight.indirectSpecular *= ao * ao; }`;

export function build({ set, kind, texture, under, ratio = 1, detail = true }) {
  const dir = `textures/${set}/`, orm = texture(dir + 'orm.webp'), m = new THREE.MeshStandardMaterial({ map: texture(dir + 'color.webp', { srgb: true }), normalMap: texture(dir + 'normal.webp'), roughness: 1, metalness: 0 });
  const flags = [`OLD_${kind.toUpperCase()}`, ...(detail && kind !== 'plain' ? ['OLD_DETAIL'] : []), ...(detail && /lime|wall/.test(kind) ? ['OLD_CLOSE'] : []), ...(/lime|wall|stone/.test(kind) ? ['OLD_HIGH'] : [])];
  m.onBeforeCompile = (s) => {
    s.uniforms.tOrm = { value: orm }; if (under) Object.assign(s.uniforms, { tUnder: { value: under.color }, tUnderN: { value: under.normal }, uRatio: { value: ratio } });
    const defs = flags.map((f) => `#define ${f}`).join('\n');
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vOldN;').replace('#include <project_vertex>', `#include <project_vertex>
vec4 oldP = vec4(transformed, 1.); vec3 oldN = objectNormal;
#ifdef USE_INSTANCING
oldP = instanceMatrix * oldP; oldN = mat3(instanceMatrix) * oldN;
#endif
vWP = (modelMatrix * oldP).xyz; vOldN = mat3(modelMatrix) * oldN;`);
    let f = s.fragmentShader; const swap = (chunk, code) => { f = f.replace(`#include <${chunk}>`, code); };
    swap('common', `#include <common>\n${defs}\nvarying vec3 vOldN;${HEAD}`); swap('map_fragment', ''); 
    swap('color_fragment', COLOR.replace('vec3 oTint = vColor.rgb;', '\n#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )\nvec3 oTint = vColor.rgb;\n#else\nvec3 oTint = vec3(1.);\n#endif\nvec3 oWN = vOldN / max(length(vOldN), 1e-6);').replace('float oDirt = vColor.a,', '\n#ifdef USE_COLOR_ALPHA\nfloat oDirt = vColor.a;\n#else\nfloat oDirt = .2;\n#endif\nfloat'));
    swap('roughnessmap_fragment', 'float roughnessFactor = clamp(gRough, .05, 1.);'); swap('normal_fragment_maps', NORMAL); swap('aomap_fragment', AO); s.fragmentShader = f;
  };
  m.customProgramCacheKey = () => `ara-old-${flags.join('-')}`; return m;
}
