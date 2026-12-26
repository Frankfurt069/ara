import * as THREE from 'three';
import { ktx2Loader } from '../compressed.js';
import { TextureManifest } from './textureManifest.js';
// Texture library: a call returns a THREE.Texture at once; the picture arrives later in the size of the active tier.
// WebP is decoded off the main thread. KTX2 is transcoded in workers and stays compressed on the GPU.
const PARALLEL = 6;
const NEUTRAL = [[/normal/i, [128, 128, 255, 255]], [/orm|rough/i, [255, 200, 0, 255]], [/./, [128, 126, 122, 255]]];
const placeholder = (url) => { const image = new ImageData(1, 1); image.data.set(NEUTRAL.find(([r]) => r.test(url.split('/').pop()))[1]); return image; };

export class TextureLibrary {
  constructor(renderer, base, tier, manifest = new TextureManifest()) {
    this.renderer = renderer; this.base = base; this.tier = tier; this.manifest = manifest; this.records = new Map(); this.queue = []; this.running = 0; this.done = 0; this.total = 0; this.waiting = []; this.onProgress = null;
    this.ktx2 = ktx2Loader(renderer); /* the loader with our transcoder; the one of three.js cannot read the files */ this.limit = null; /* a map may hold single pictures smaller: (url) => longest edge */ this.maxSize = renderer.capabilities.maxTextureSize; this.maxAniso = renderer.capabilities.getMaxAnisotropy();
  }
  get(url, { srgb = false, repeat } = {}) {
    const key = `${url}|${srgb}|${repeat ?? ''}`; let rec = this.records.get(key); if (rec) return rec.texture;
    const texture = new THREE.Texture(placeholder(url)); texture.name = url; texture.wrapS = texture.wrapT = THREE.RepeatWrapping; texture.anisotropy = Math.min(this.tier.anisotropy, this.maxAniso); texture.flipY = false;
    if (srgb) texture.colorSpace = THREE.SRGBColorSpace; if (repeat) Array.isArray(repeat) ? texture.repeat.set(...repeat) : texture.repeat.setScalar(repeat); texture.needsUpdate = true;
    // A clone (own repeat or offset) must receive the picture as well, even when it was made before loading finished.
    rec = { url, texture, clones: [], size: 0, file: null, job: 0 }; const clone = texture.clone.bind(texture);
    texture.clone = () => { const c = clone(); if (texture.isCompressedTexture) c.isCompressedTexture = true; rec.clones.push(c); if (rec.freed) this.#enqueue(rec); return c; };
    this.records.set(key, rec); this.#enqueue(rec); return texture;
  }
  /** Loads every texture again in the size of another tier. Texture objects stay the same, so materials do not change. */
  setTier(tier) { const changed = tier.textureSize !== this.tier.textureSize; this.tier = tier; for (const rec of this.records.values()) { for (const t of [rec.texture, ...rec.clones]) { const a = Math.min(tier.anisotropy, this.maxAniso); if (t.anisotropy !== a) { t.anisotropy = a; if (!rec.freed) { t.dispose(); t.needsUpdate = true; } } } if (changed || rec.freed) this.#enqueue(rec); } }
  get progress() { return this.total ? this.done / this.total : 1; }
  /** Resolves when nothing is loading any more, or after `timeout` milliseconds. */
  settled(timeout = 60000) { if (this.done === this.total) return Promise.resolve(true); return new Promise((ok) => { const t = setTimeout(() => ok(false), timeout); this.waiting.push(() => { clearTimeout(t); ok(true); }); }); }
  /** Uploads everything that is loaded, so the first frame that shows a texture does not wait for it. */
  upload() { for (const { texture } of this.records.values()) this.renderer.initTexture(texture); }

  #enqueue(rec) { rec.job++; this.total++; this.queue.push([rec, rec.job]); this.#next(); }
  #next() {
    while (this.running < PARALLEL && this.queue.length) {
      const [rec, job] = this.queue.shift(); this.running++;
      this.#load(rec, job).catch((e) => console.error(`[texture ${rec.url}]`, e.message)).finally(() => { this.running--; this.done++; this.onProgress?.(this.progress); this.#next(); if (this.done === this.total) for (const f of this.waiting.splice(0)) f(); });
    }
  }
  async #load(rec, job) {
    const size = Math.min(this.tier.textureSize, this.maxSize, this.limit?.(rec.url) ?? Infinity); let error;
    for (const file of this.manifest.candidates(rec.url, size)) {
      try { const data = file.endsWith('.ktx2') ? await this.#compressed(file, size) : await this.#picture(file, size); if (job === rec.job) this.#fill(rec, data, file); else data.close?.(); return; } catch (e) { error = e; }
    }
    throw error;
  }
  async #picture(file, size) {
    const r = await fetch(this.base + file); if (!r.ok || /text\/html/.test(r.headers.get('content-type') ?? '')) throw new Error('not found: ' + file);
    const blob = await r.blob(), o = { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }; const image = await createImageBitmap(blob, o); const edge = Math.max(image.width, image.height); if (edge <= size) return image;
    const k = size / edge, small = await createImageBitmap(image, { premultiplyAlpha: 'none', colorSpaceConversion: 'none', resizeWidth: Math.round(image.width * k), resizeHeight: Math.round(image.height * k), resizeQuality: 'high' }); image.close(); return small;
  }
  async #compressed(file, size) {
    const t = await this.ktx2.loadAsync(this.base + file); let mips = t.mipmaps; while (mips.length > 1 && Math.max(mips[0].width, mips[0].height) > size) mips = mips.slice(1);
    return { compressed: true, mips, width: mips[0].width, height: mips[0].height, format: t.format, type: t.type, minFilter: mips.length > 1 ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter };
  }
  #fill(rec, data, file) {
    const old = rec.texture.image, all = [rec.texture, ...rec.clones]; for (const t of all) t.dispose(); // storage has a fixed size, so it is made again
    for (const t of all) {
      if (data.compressed) { t.isCompressedTexture = true; t.mipmaps = data.mips; t.format = data.format; t.type = data.type; t.generateMipmaps = false; t.minFilter = data.minFilter; }
      else { t.isCompressedTexture = false; t.mipmaps = []; t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; }
    }
    // Blocks that are on the card are not kept a second time in main memory; whoever needs them again loads the file again.
    rec.freed = false; rec.texture.onUpdate = data.compressed && !rec.clones.length ? () => { rec.texture.onUpdate = null; if (rec.clones.length) return; for (const m of data.mips) { m.bytes = m.data.byteLength; m.data = null; } rec.freed = true; } : null;
    rec.texture.image = data.compressed ? { width: data.width, height: data.height } : data; for (const t of all) t.needsUpdate = true;
    rec.size = Math.max(data.width, data.height); rec.file = file; old?.close?.();
  }
  /** Rough GPU memory of all map textures in bytes. */
  get bytes() { let n = 0; for (const { texture: t } of this.records.values()) n += t.isCompressedTexture ? t.mipmaps.reduce((s, m) => s + (m.data?.byteLength ?? m.bytes), 0) : t.image.width * t.image.height * 4 * 1.333; return n; }
}
