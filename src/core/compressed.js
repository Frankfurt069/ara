import * as THREE from 'three';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';
import { TextureManifest, keyOf } from './assets/textureManifest.js';
import { isPhone } from '../mobile/detect.js';
// Compressed textures (KTX2, made by tools/compress/build.mjs). They stay compressed on the graphics card: 1 byte per pixel instead of 4.
//   ktx2Loader(renderer)                    the one KTX2Loader of the game; also for GLTFLoader.setKTX2Loader
//   withCompressed(manifest)                adds the compressed files to a TextureManifest, for the TextureLibrary
//   loadTexture(url, renderer, options)     for loose textures: tries the KTX2 file, then `url` itself. Same picture, same orientation either way.
// The files need the transcoder in public/textures-gpu/basis (Basis Universal 2); the one that ships with three.js cannot read them.
const BASE = import.meta.env?.BASE_URL ?? './', DIR = BASE + 'textures-gpu/', loaders = new WeakMap(); let files;

// three.js 0.188 parses the header of a KTX2 file before it goes to the worker and stops at the newer XUBC7 scheme (number 6).
// The few header fields it needs are read here instead; transcoding and everything else is the normal path of KTX2Loader.
// A worker that cannot start (blocked by a policy, no memory for WASM) never answers. After SILENCE without any result the loader gives up for good,
// so the callers go on to WebP instead of waiting for ever.
const SILENCE = 30000;
class Loader extends KTX2Loader {
  last = 0; broken = false;
  async _createTexture(buffer, config) {
    if (this.broken) throw new Error('transcoder does not answer'); const started = performance.now(); let timer;
    const silence = new Promise((_, no) => { timer = setInterval(() => { if (this.broken || performance.now() - Math.max(started, this.last) > SILENCE) { this.broken = true; no(new Error('transcoder does not answer')); } }, 1000); });
    try { const texture = await Promise.race([this.#read(buffer, config), silence]); this.last = performance.now(); return texture; } finally { clearInterval(timer); }
  }
  async #read(buffer, config) {
    const h = buffer.byteLength > 104 && new DataView(buffer); if (!h || h.getUint32(0) !== 0xab4b5458 || h.getUint32(44, true) !== 6) return super._createTexture(buffer, config);
    const dfd = h.getUint32(48, true), container = { layerCount: h.getUint32(32, true), faceCount: h.getUint32(36, true), dataFormatDescriptor: [{ colorPrimaries: h.getUint8(dfd + 13), transferFunction: h.getUint8(dfd + 14) }] };
    await this.init(); const e = await this.workerPool.postMessage({ type: 'transcode', buffer, taskConfig: {} }, [buffer]); if (e.data.type === 'error') throw new Error(e.data.error); return this._createTextureFrom(e.data, container);
  }
}
export function ktx2Loader(renderer) {
  let loader = loaders.get(renderer); if (loader) return loader;
  loader = new Loader().setTranscoderPath(DIR + 'basis/').detectSupport(renderer);
  // The files hold BC7 blocks, so a card that can take BC7 gets them as they are. Without this a Mac would convert to ASTC and lose detail.
  if (loader.workerConfig.bptcSupported) Object.assign(loader.workerConfig, { astcSupported: false, etc1Supported: false, etc2Supported: false });
  loaders.set(renderer, loader); return loader;
}

/** key -> [[file, longest edge, 1 when stored flipped]]. Empty when the files are not there, so everything falls back to WebP. */
const list = () => (files ??= isPhone ? Promise.resolve({}) /* phones have their own small files, see src/mobile/files.js */ : TextureManifest.load(DIR + 'manifest.json').then((m) => m.files ?? {}));

export async function withCompressed(manifest) {
  const add = await list(), all = { ...manifest.files };
  // The library shows every picture flipped, so only files that are stored that way may be used there.
  for (const [key, entries] of Object.entries(add)) { const known = new Set((all[key] ?? []).map(([f]) => f)); const use = entries.filter(([f, , flipped]) => flipped && !known.has(f)); if (use.length) all[key] = [...(all[key] ?? []), ...use]; }
  return new TextureManifest(all);
}

export const NOT_PACKED = 'no compressed file';
/** The compressed file of a texture that fits best, cut to `size`. Fails with NOT_PACKED when there is none. key: see keyOf in assets/textureManifest.js. */
export async function loadPacked(key, renderer, { size = 2048, flipY = false } = {}) {
  const edge = Math.min(size, renderer.capabilities.maxTextureSize), entries = ((await list())[key] ?? []).filter(([, , flipped]) => !!flipped === flipY); let error;
  entries.sort((a, b) => (a[1] <= edge ? edge - a[1] : a[1]) - (b[1] <= edge ? edge - b[1] : b[1]));
  for (const [file] of entries) { try { return trim(await ktx2Loader(renderer).loadAsync(BASE + file), edge); } catch (e) { error = new Error(`${file}: ${e?.message ?? e}`); } } throw error ?? new Error(NOT_PACKED);
}
/**
 * url      relative to public/, e.g. 'models/characters/textures/2k/gear_a/normal.webp'
 * srgb     colour map          size  longest edge, larger mip levels are not uploaded
 * flipY    how the plain picture would be loaded (false for textures of a glTF model). A file stored the other way round is not used.
 */
export async function loadTexture(url, renderer, { srgb = false, flipY = false, size = 2048, anisotropy = 8, wrap = THREE.RepeatWrapping } = {}) {
  let texture; try { texture = await loadPacked(keyOf(url), renderer, { size, flipY }); } catch (e) { if (e.message !== NOT_PACKED) console.warn(`[ktx2] ${e.message}, using ${url}`); }
  if (!texture) { texture = await new THREE.TextureLoader().loadAsync(BASE + url); texture.flipY = flipY; }
  texture.name = url; texture.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; texture.wrapS = texture.wrapT = wrap; texture.anisotropy = Math.min(anisotropy, renderer.capabilities.getMaxAnisotropy()); texture.needsUpdate = true; return texture;
}
/** Leaves out the mip levels above `edge`. */
export function trim(texture, edge) {
  while (texture.mipmaps.length > 1 && Math.max(texture.mipmaps[0].width, texture.mipmaps[0].height) > edge) texture.mipmaps.shift();
  texture.image.width = texture.mipmaps[0].width; texture.image.height = texture.mipmaps[0].height; return texture;
}
