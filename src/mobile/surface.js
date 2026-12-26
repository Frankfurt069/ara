import * as THREE from 'three';
// Level materials for phones: colour and normal map, one number for roughness, broad shading from a second look at the colour map.
// Same idea as core/assets/surface.js without its noise and without the third texture.
const ROUGH = { asphalt: 0.86, yard: 0.84, salt: 0.72, metal: 0.5, steel: 0.45, glass: 0.1, water: 0.08 };
export function create() {
  return {
    build(name, def, { texture }) {
      const dir = `textures/${def.set}/`, metal = def.metalness ?? 0, m = new THREE.MeshStandardMaterial({ map: texture(dir + 'color.webp', { srgb: true }), normalMap: texture(dir + 'normal.webp'), color: def.color ?? 0xffffff, roughness: ROUGH[name] ?? (def.wet ? 0.8 : 0.9), metalness: Math.min(0.3, metal === 1 ? 0 : metal) });
      m.onBeforeCompile = (s) => {
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vHeight;').replace('#include <project_vertex>', '#include <project_vertex>\nvec4 phonePos=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nphonePos=instanceMatrix*phonePos;\n#endif\nvHeight=(modelMatrix*phonePos).y+step(.6,(mat3(modelMatrix)*objectNormal).y)*2.;');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vHeight;').replace('#include <map_fragment>', `#include <map_fragment>
float broad=texture2D(map,vMapUv*.13+.37).g;diffuseColor.rgb*=mix(.74,1.2,clamp(broad*1.6,0.,1.))*mix(.7,1.,smoothstep(0.,1.1,vHeight));
${def.salt ? 'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.85,.82),.72);' : ''}`);
      };
      m.customProgramCacheKey = () => `phone-surface-${def.salt ? 1 : 0}`; return m;
    },
  };
}
