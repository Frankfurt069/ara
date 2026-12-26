import * as THREE from 'three';
import { isPhone } from '../../mobile/detect.js';
// Default map material: PBR set plus world-space variation against visible tiling, puddles and salt.
// A specialist replaces it through `build` in src/core/materials.js.
const NOISE = /* glsl */ `
varying vec3 vWP;varying vec3 vWN;float gWet=0.,gStain=0.;
float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}`;
const albedo = ({ salt, wet }) => /* glsl */ `
float mac=n3(vWP*.35)*.6+n3(vWP*1.3)*.4;diffuseColor.rgb*=mix(.72,1.18,mac);
diffuseColor.rgb*=mix(.68,1.,smoothstep(0.,1.1,vWP.y+n3(vWP*2.)*.5)+step(.6,vWN.y));
${isPhone ? '' : 'diffuseColor.rgb*=mix(1.,mix(.66,1.05,smoothstep(.28,.66,n3(vec3(vWP.x*3.4,vWP.y*.2,vWP.z*3.4))*.7+n3(vWP*1.7)*.3)),(1.-step(.6,abs(vWN.y)))*.6);'}
${salt ? 'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.85,.82),.72);' : ''}
${wet ? `gWet=smoothstep(.5,.66,n3(vec3(vWP.xz*.28,3.))*.75+n3(vec3(vWP.xz*1.1,8.))*.25)*step(.8,vWN.y)*${wet.toFixed(2)};diffuseColor.rgb*=mix(1.,.5,gWet);` : ''}`;
// Large outdoor floors (def.wet): cracks, old stains, salt crust and, with def.slabs, the joints of poured slabs that many metres wide. World space, so nothing repeats.
const floorWear = (def) => /* glsl */ `
{ float up=step(.8,vWN.y),blur=max(length(fwidth(vWP.xz)),1e-4),fine=n3(vec3(vWP.xz*7.,2.)),mid=n3(vec3(vWP.xz*2.1,5.)),wide=n3(vec3(vWP.xz*.42,21.));
gStain=smoothstep(.56,.74,wide*.72+mid*.28)*up;diffuseColor.rgb*=mix(1.,.6,gStain*.75);
float crack=(1.-smoothstep(.003,.012+blur*.35,abs(n3(vec3(vWP.xz*.62,11.))-.5)+(fine-.5)*.045))*smoothstep(.42,.56,mid*.5+wide*.5)*up*min(1.,.02/blur);diffuseColor.rgb*=1.-.72*crack;
float crust=smoothstep(.56,.76,n3(vec3(vWP.xz*.21,31.)))*smoothstep(.36,.68,fine*.6+mid*.4)*up;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.56,.54,.5),crust*.26);
${def.slabs ? `vec2 cell=vWP.xz/${def.slabs.toFixed(1)}+.5,gap=abs(fract(cell)-.5)*${def.slabs.toFixed(1)};float edge=min(${(def.slabs / 2).toFixed(2)}-gap.x,${(def.slabs / 2).toFixed(2)}-gap.y)+(fine-.5)*.022;
diffuseColor.rgb*=mix(1.,mix(.84,1.1,h3(vec3(floor(cell),4.))),up);diffuseColor.rgb*=1.-up*.26*(1.-smoothstep(.01,.42,edge))*mid*1.6;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.045,.04,.034),up*.88*(1.-smoothstep(.008,.026+blur*.5,edge))*min(1.,.045/blur));` : ''} }`;
const after = (src, chunk, code) => src.replace(`#include <${chunk}>`, `#include <${chunk}>\n${code}`);

export function setTextures(def, texture) {
  const dir = `textures/${def.set}/`, orm = texture(dir + 'orm.webp');
  return { map: texture(dir + 'color.webp', { srgb: true }), normalMap: texture(dir + 'normal.webp'), aoMap: orm, roughnessMap: orm, metalnessMap: orm };
}
export function buildSurface(name, def, { texture }) {
  const m = new THREE.MeshStandardMaterial({ ...setTextures(def, texture), roughness: 1, metalness: def.metalness ?? 1, color: def.color ?? 0xffffff });
  m.onBeforeCompile = (s) => {
    s.vertexShader = after(after(s.vertexShader, 'common', 'varying vec3 vWP;varying vec3 vWN;'), 'project_vertex', 'vWP=(modelMatrix*vec4(transformed,1.)).xyz;vWN=normalize(mat3(modelMatrix)*objectNormal);');
    let f = after(after(s.fragmentShader, 'common', NOISE), 'map_fragment', (def.wet && !isPhone ? floorWear(def) : '') + albedo(def));
    f = after(f, 'roughnessmap_fragment', 'roughnessFactor*=1.-.3*gStain;roughnessFactor=mix(roughnessFactor,.05,gWet);');
    s.fragmentShader = after(f, 'normal_fragment_maps', 'normal=normalize(mix(normal,nonPerturbedNormal,gWet*.95));');
  };
  m.customProgramCacheKey = () => `ara-surface-${def.wet ?? 0}-${def.slabs ?? 0}-${!!def.salt}`; return m;
}
