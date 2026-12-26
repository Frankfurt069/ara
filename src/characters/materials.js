// Material per texture set. Sets live in public/models/characters/textures/<4k|2k>/<set>/{color,normal,orm}.webp
// (orm = occlusion, roughness, metalness). Replace the files to replace the look. "4k" is used on the ultra tier and falls back to 2k.
import * as THREE from 'three';
import { loadTexture } from '../core/compressed.js';
const DIR = 'models/characters/textures/';
// atlas = edge length of the whole atlas in metres (printed by the pipeline), weave = size of one fabric tile in metres
const SLOT = {
  man: { atlas: 2.12, weave: 0.045, weaveStrength: 0.28, normalScale: 1 },
  kit: { atlas: 3.2, weave: 0.03, weaveStrength: 0.35, normalScale: 1 },
  skin: { atlas: 0.78, normalScale: 0.6, envMapIntensity: 0.9 },
  eye: { color: 0xffffff, roughness: 0.06, map: 'shared/eye' },
  uniform: { atlas: 1.79, weave: 0.045, weaveStrength: 0.5 },
  boots: { atlas: 0.93, normalScale: 0.9 },
  gear: { atlas: 1.26, weave: 0.03, weaveStrength: 0.8 },
  headgear: { atlas: 0.59, normalScale: 0.5 },
};

export function createMaterials({ ctx, hooks }) {
  const cache = new Map(), textures = new Map(), aniso = Math.min(8, ctx.renderer.capabilities.getMaxAnisotropy());
  const tiers = () => (ctx.settings.quality === 'ultra' ? ['4k', '2k'] : ['2k', '4k']);
  const load = (url) => { if (!textures.has(url)) textures.set(url, loadTexture(DIR + url, ctx.renderer, { flipY: false, size: ctx.settings.quality === 'ultra' ? 4096 : 2048, anisotropy: aniso, srgb: /color|eye/.test(url) }).catch(() => null)); return textures.get(url); };
  const first = async (urls) => { for (const u of urls) { const t = await load(u); if (t) return t; } return null; };
  async function maps(set) {
    const shape = set.replace(/_f$/, '_a'); // a friend only has his own colours
    const [color, normal, orm] = await Promise.all(['color', 'normal', 'orm'].map((k) => first(tiers().map((t) => `${t}/${k === 'color' ? set : shape}/${k}.webp`))));
    if (color) color.colorSpace = THREE.SRGBColorSpace; return { color, normal, orm };
  }
  async function build(slot, set) {
    const o = SLOT[slot] ?? {}, m = new THREE.MeshStandardMaterial({ color: o.color ?? 0xffffff, roughness: o.roughness ?? 1, metalness: 0 }); m.name = `${slot}:${set}`;
    if (o.map) { m.map = await load(`${o.map}.webp`); if (m.map) m.map.colorSpace = THREE.SRGBColorSpace; }
    else {
      const t = await maps(set); m.map = t.color; m.normalMap = t.normal; m.aoMap = m.roughnessMap = m.metalnessMap = t.orm; if (t.orm) m.metalness = 1; else m.roughness = 0.8; if (!t.color) m.color.set(0x565b4e);
      m.normalScale.setScalar(o.normalScale ?? 1); m.envMapIntensity = o.envMapIntensity ?? 1;
      if (o.weave && t.normal) addWeave(m, await load('shared/detail/weave_normal.webp'), o.atlas / o.weave, o.weaveStrength);
    }
    if (hooks.materials) await hooks.materials.call('decorate', m, { slot, set, options: o, load });
    return m;
  }
  /** slot = material name in the GLB, set = texture folder name */
  return { get(slot, set) { const k = `${slot}:${set}`; if (!cache.has(k)) cache.set(k, build(slot, set)); return cache.get(k); }, load, all: () => Promise.all(cache.values()) };
}

/** Tiled fabric normal on top of the atlas normal; mip levels fade it out with distance. */
function addWeave(m, tex, repeat, strength) {
  if (!tex) return; m.userData.weave = { map: { value: tex }, k: { value: new THREE.Vector2(repeat, strength) } };
  m.onBeforeCompile = (s) => {
    s.uniforms.weaveMap = m.userData.weave.map; s.uniforms.weaveK = m.userData.weave.k;
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D weaveMap;uniform vec2 weaveK;')
      .replace('#include <normal_fragment_maps>', THREE.ShaderChunk.normal_fragment_maps.replace('mapN.xy *= normalScale;', 'mapN.xy *= normalScale; mapN.xy += (texture2D(weaveMap, vNormalMapUv * weaveK.x).xy * 2. - 1.) * weaveK.y;'));
  };
  m.customProgramCacheKey = () => 'ara-weave';
}
