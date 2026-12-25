import * as THREE from 'three';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
const BASE = import.meta.env.BASE_URL;
// name: [texture folder, metres per tile, overrides]
const MATERIALS = {
  asphalt: ['Asphalt031', 4, { wet: 0.75 }], yard: ['Concrete048', 5, { wet: 0.6 }], concrete: ['Concrete034', 3.5, {}], concreteDark: ['Concrete047A', 3, {}],
  brick: ['Bricks097', 2.6, {}], brickOld: ['Bricks102', 2.6, {}], plaster: ['Plaster007', 3, {}], plasterTeal: ['Plaster002', 3, { color: 0x6fa39c }],
  metal: ['Metal049A', 1.6, { color: 0xa9b0b2 }], rust: ['Metal055A', 2, {}], steel: ['Metal063', 1.5, {}], paintTeal: ['Metal063', 2, { color: 0x2f6f6c, metalness: 0.25 }],
  paintOchre: ['Metal063', 2, { color: 0xb9772e, metalness: 0.25 }], wood: ['Wood094', 1.8, {}], woodDark: ['Wood095', 1.8, {}], rock: ['Rock063', 3, {}], salt: ['Ground054', 3, { color: 0xf4f1ea, salt: true }], dirt: ['Ground037', 3, {}],
};
export async function create({ renderer }) {
  const cache = new Map(), once = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };
  const tl = new THREE.TextureLoader(), aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const texture = (url, { srgb = false } = {}) => once(`t:${url}:${srgb}`, () => { const t = tl.load(BASE + url); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; });
  const material = (name) => once('m:' + name, () => {
    const [dir, tile, o] = MATERIALS[name] ?? MATERIALS.concrete, p = `textures/${dir}/`, orm = texture(p + 'orm.webp');
    const m = new THREE.MeshStandardMaterial({ map: texture(p + 'color.webp', { srgb: true }), normalMap: texture(p + 'normal.webp'), aoMap: orm, roughnessMap: orm, metalnessMap: orm, roughness: 1, metalness: o.metalness ?? 1, color: o.color ?? 0xffffff });
    m.name = name; m.userData.tile = tile;
    // World-space macro variation hides tiling; "wet" adds puddles on floors, "salt" bleaches towards white.
    m.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;varying vec3 vWN;').replace('#include <project_vertex>', '#include <project_vertex>\nvWP=(modelMatrix*vec4(transformed,1.)).xyz;vWN=normalize(mat3(modelMatrix)*objectNormal);');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vWP;varying vec3 vWN;float gWet=0.;
float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}`)
        .replace('#include <map_fragment>', `#include <map_fragment>
float mac=n3(vWP*.35)*.6+n3(vWP*1.3)*.4;diffuseColor.rgb*=mix(.72,1.18,mac);
diffuseColor.rgb*=mix(.68,1.,smoothstep(0.,1.1,vWP.y+n3(vWP*2.)*.5)+step(.6,vWN.y));
${o.salt ? 'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.85,.82),.72);' : ''}
${o.wet ? `gWet=smoothstep(.5,.66,n3(vec3(vWP.xz*.28,3.))*.75+n3(vec3(vWP.xz*1.1,8.))*.25)*step(.8,vWN.y)*${o.wet.toFixed(2)};diffuseColor.rgb*=mix(1.,.5,gWet);` : ''}`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.05,gWet);')
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize(mix(normal,nonPerturbedNormal,gWet*.95));');
    };
    m.customProgramCacheKey = () => `ara${o.wet ?? 0}${!!o.salt}`; return m;
  });
  const gl = new GLTFLoader(), hl = new HDRLoader();
  return { texture, material, tile: (n) => (MATERIALS[n] ?? MATERIALS.concrete)[1], gltf: (u) => once('g:' + u, () => gl.loadAsync(BASE + u)), hdri: (n) => once('h:' + n, () => hl.loadAsync(`${BASE}hdri/${n}.hdr`)) };
}
