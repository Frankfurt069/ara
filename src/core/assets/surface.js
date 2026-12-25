import * as THREE from 'three';
// Default map material: PBR set plus world-space variation against visible tiling, puddles and salt.
// A specialist replaces it through `build` in src/core/materials.js.
const NOISE = /* glsl */ `
varying vec3 vWP;varying vec3 vWN;float gWet=0.;
float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}`;
const albedo = ({ salt, wet }) => /* glsl */ `
float mac=n3(vWP*.35)*.6+n3(vWP*1.3)*.4;diffuseColor.rgb*=mix(.72,1.18,mac);
diffuseColor.rgb*=mix(.68,1.,smoothstep(0.,1.1,vWP.y+n3(vWP*2.)*.5)+step(.6,vWN.y));
${salt ? 'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.85,.82),.72);' : ''}
${wet ? `gWet=smoothstep(.5,.66,n3(vec3(vWP.xz*.28,3.))*.75+n3(vec3(vWP.xz*1.1,8.))*.25)*step(.8,vWN.y)*${wet.toFixed(2)};diffuseColor.rgb*=mix(1.,.5,gWet);` : ''}`;
const after = (src, chunk, code) => src.replace(`#include <${chunk}>`, `#include <${chunk}>\n${code}`);

export function setTextures(def, texture) {
  const dir = `textures/${def.set}/`, orm = texture(dir + 'orm.webp');
  return { map: texture(dir + 'color.webp', { srgb: true }), normalMap: texture(dir + 'normal.webp'), aoMap: orm, roughnessMap: orm, metalnessMap: orm };
}
export function buildSurface(name, def, { texture }) {
  const m = new THREE.MeshStandardMaterial({ ...setTextures(def, texture), roughness: 1, metalness: def.metalness ?? 1, color: def.color ?? 0xffffff });
  m.onBeforeCompile = (s) => {
    s.vertexShader = after(after(s.vertexShader, 'common', 'varying vec3 vWP;varying vec3 vWN;'), 'project_vertex', 'vWP=(modelMatrix*vec4(transformed,1.)).xyz;vWN=normalize(mat3(modelMatrix)*objectNormal);');
    let f = after(after(s.fragmentShader, 'common', NOISE), 'map_fragment', albedo(def));
    f = after(f, 'roughnessmap_fragment', 'roughnessFactor=mix(roughnessFactor,.05,gWet);');
    s.fragmentShader = after(f, 'normal_fragment_maps', 'normal=normalize(mix(normal,nonPerturbedNormal,gWet*.95));');
  };
  m.customProgramCacheKey = () => `ara-surface-${def.wet ?? 0}-${!!def.salt}`; return m;
}
