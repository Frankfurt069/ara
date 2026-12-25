import * as THREE from 'three';
// Texture sheets (flipbooks and decal sheets). A sheet is src/fx/assets/<name>.json plus its images, written by
// tools/build-sheet.mjs. Vite's glob finds whatever exists, so dropping in a new sheet needs no code change here.
const MANIFESTS = import.meta.glob('../assets/*.json', { eager: true, import: 'default' });
const URLS = import.meta.glob('../assets/*.{webp,png}', { eager: true, import: 'default', query: '?url' });

// Until a specialist sheet with the left-hand name exists, the sheet on the right is used.
const FALLBACK = { smoke: 'base_smoke', smokewisp: 'smoke', dust: 'smoke', fire: 'smoke', explosion: 'fire', steam: 'smoke', mist: 'smoke', splash: 'smoke' };

export class Sheets {
  constructor(renderer, tier) {
    this.renderer = renderer; this.tier = tier; this.map = new Map(); this.pending = [];
    this.loader = new THREE.ImageBitmapLoader().setOptions({ premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
    this.aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    this.maxSize = renderer.capabilities.maxTextureSize;
    for (const m of Object.values(MANIFESTS)) if (m?.name) this.map.set(m.name, { ...m, textures: null });
  }
  /** Follows the fallback chain; returns null when nothing fits (the caller then draws an untextured glow). */
  resolve(name) { for (let n = name, i = 0; n && i < 6; n = FALLBACK[n], i++) if (this.map.has(n)) return this.map.get(n); return null; }
  has(name) { return this.map.has(name); }
  ofKind(kind) { return [...this.map.values()].filter((s) => s.kind === kind); }
  /** Starts loading; the texture objects are returned at once and fill in later. */
  textures(sheet) {
    if (sheet.textures) return sheet.textures;
    const size = this.tier.sheets.find((s) => sheet.files[s] && parseInt(s) * 1024 <= this.maxSize) ?? Object.keys(sheet.files)[0];
    sheet.loaded = false; sheet.size = size; sheet.textures = {};
    const jobs = Object.entries(sheet.files[size]).map(([slot, file]) => {
      const t = (sheet.textures[slot] = new THREE.Texture()), url = URLS['../assets/' + file];
      t.name = `fx:${file}`; t.flipY = false; t.anisotropy = sheet.kind === 'decal' ? this.aniso : 1; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
      if (slot === 'color') t.colorSpace = THREE.SRGBColorSpace;
      if (!url) { console.warn(`[fx] sheet file missing: ${file}`); return null; }
      return this.loader.loadAsync(url).then((img) => { t.image = img; t.needsUpdate = true; this.renderer.initTexture(t); img.close?.(); }).catch((e) => console.warn(`[fx] ${file}`, e));
    });
    const all = Promise.all(jobs).then(() => { sheet.loaded = true; }); this.pending.push(all); return sheet.textures;
  }
  whenLoaded() { return Promise.all(this.pending); }
}
