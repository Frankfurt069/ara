import * as THREE from 'three';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { TIERS, tierOf } from './tiers.js';
import { Hooks } from './hooks.js';
import { TextureLibrary } from './assets/textures.js';
import { TextureManifest } from './assets/textureManifest.js';
import { definition } from './assets/materialLibrary.js';
import { buildSurface } from './assets/surface.js';
// ctx.assets. Everything is cached: the same arguments return the same object.
//   texture(url, { srgb, repeat })   url relative to public/, e.g. 'textures/Rock058/normal.webp'; size and format follow the tier
//   material(name) tile(name)        see assets/materialLibrary.js
//   gltf(url) hdri(name)             promises; GLB may use meshopt and KTX2
//   settled(timeout) progress        loading state of all textures        library   the TextureLibrary (bytes, upload, records)
const BASE = import.meta.env.BASE_URL;
// Joint numbers as floats: Direct3D 11 has to rebuild the vertex shader at the first draw for byte or short joints.
function floatJoints(gltf) {
  gltf.scene?.traverse((o) => { const g = o.geometry, a = g?.attributes.skinIndex; if (!a || a.array instanceof Float32Array) return; const f = new Float32Array(a.count * 4); for (let i = 0; i < a.count; i++) for (let k = 0; k < 4; k++) f[i * 4 + k] = a.getComponent(i, k); g.setAttribute('skinIndex', new THREE.BufferAttribute(f, 4)); }); return gltf;
}
export async function create(ctx) {
  const { renderer, settings, params } = ctx;
  const forced = params?.get('quality'); if (TIERS[forced] && !ctx.mobile) { settings.quality = forced; ctx.dynres?.refresh(); } // ?quality=ultra for tests
  ctx.tier = tierOf(settings);
  const library = new TextureLibrary(renderer, BASE, ctx.tier, await TextureManifest.load(BASE + 'textures/manifest.json')), cache = new Map(), hooks = new Hooks(ctx);
  // A lost connection must not leave a hole in the game for good: three more tries, each after a longer rest.
  const again = async (make) => { for (let i = 0; ; i++) try { return await make(); } catch (e) { if (i >= 3) throw e; await new Promise((r) => setTimeout(r, 400 * 3 ** i)); } };
  const once = (key, make) => { if (!cache.has(key)) { const v = make(); cache.set(key, v); v?.catch?.(() => cache.delete(key)); } return cache.get(key); };
  const gltfLoader = new GLTFLoader().setKTX2Loader(library.ktx2).setMeshoptDecoder(MeshoptDecoder), hdrLoader = new HDRLoader();
  const assets = {
    library, hooks, texture: (url, options) => library.get(url, options), tile: (name) => definition(name).tile,
    material: (name) => once('m:' + name, () => {
      const def = definition(name), m = hooks.call('materials', 'build', name, def, assets) ?? buildSurface(name, def, assets);
      m.name = name; m.userData.tile = def.tile; hooks.call('materials', 'finish', m, name, def); return m;
    }),
    gltf: (url) => once('g:' + url, () => again(() => gltfLoader.loadAsync(BASE + url)).then(floatJoints)), hdri: (name) => once('h:' + name, () => hdrLoader.loadAsync(`${BASE}hdri/${name}.hdr`)),
    settled: (timeout) => library.settled(timeout), get progress() { return library.progress; },
    setTier(tier) { library.setTier(tier); hooks.call('materials', 'setTier', tier); },
  };
  if (ctx.mobile) hooks.impl.materials = (await import('../mobile/surface.js')).create(ctx, assets); else await hooks.load('materials', assets); return assets;
}
