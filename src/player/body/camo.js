// Trousers that match the sleeves of the arms. The first uniform of the soldiers is plain olive; as long as that is so, the own legs get the pattern of the
// sleeves, laid over the body in its rest pose. A uniform that brings its own pattern is used as it is.
import * as THREE from 'three';

/** How much the picture varies in brightness and hue, measured on a small copy of its lighter part. */
function variation(image) {
  const n = 48, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(image, 0, 0, n, n); const d = g.getImageData(0, 0, n, n).data, v = [];
  for (let i = 0; i < d.length; i += 4) { const l = d[i] + d[i + 1] + d[i + 2]; if (l > 210) v.push((d[i] - d[i + 2]) / l); } if (v.length < 50) return 1; const m = v.reduce((a, b) => a + b, 0) / v.length; return Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / v.length);
}
export async function matchSleeves(ctx, material) {
  const image = material.map?.image; if (!image || variation(image) > 0.035) return material;
  const map = await new THREE.TextureLoader().loadAsync(`${import.meta.env.BASE_URL}models/player/camo.webp`); map.wrapS = map.wrapT = THREE.RepeatWrapping; map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const m = material.clone(), before = material.onBeforeCompile, key = material.customProgramCacheKey(); m.name = 'self trousers'; m.userData = {}; // clone() copies neither shader hooks nor their data
  m.onBeforeCompile = (s, r) => {
    before?.call(material, s, r); s.uniforms.camoMap = { value: map };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest; varying vec3 vRestN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position; vRestN = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D camoMap; varying vec3 vRest; varying vec3 vRestN;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        { vec2 k = vec2(3.45, 3.0); float side = smoothstep(0.35, 0.65, abs(vRestN.x) / max(abs(vRestN.x) + abs(vRestN.z), 1e-4));
          vec3 cloth = mix(texture2D(camoMap, vec2(vRest.x, vRest.y) * k).rgb, texture2D(camoMap, vec2(vRest.z + 0.13, vRest.y + 0.05) * k).rgb, side);
          diffuseColor.rgb = cloth * clamp(dot(diffuseColor.rgb, vec3(0.333)) / 0.105, 0.35, 1.2); }`);
  };
  m.customProgramCacheKey = () => `${key}|self-camo`; return m;
}
