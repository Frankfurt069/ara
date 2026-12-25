// Which sizes and formats of a texture exist. public/textures/manifest.json is written by src/core/tools/textureManifest.mjs:
//   { files: { "textures/Asphalt031/color": [["textures/Asphalt031/color.webp", 2048], ["textures/Asphalt031/color.4k.ktx2", 4096]] } }
// File names: <map>.webp is the base file; variants are <map>.4k.webp, <map>.2k.ktx2 or 4k/<map>.webp and so on.
// KTX2 files must be encoded from the vertically flipped picture, because a compressed texture cannot be flipped on upload.
export const keyOf = (url) => url.replace(/(\.\d+k)?\.(webp|png|jpe?g|avif|ktx2)$/i, '').replace(/\/\d+k\/([^/]+)$/, '/$1');
export class TextureManifest {
  constructor(files = {}) { this.files = files; }
  static async load(url) {
    try { const r = await fetch(url, { cache: 'no-cache' }); if (r.ok && /json/.test(r.headers.get('content-type') ?? '')) return new TextureManifest((await r.json()).files); } catch { /* optional */ }
    return new TextureManifest();
  }
  /** Files to try, best first: the largest one that fits the tier (KTX2 before WebP), then the rest, then the url as given. */
  candidates(url, size) {
    const list = (this.files[keyOf(url)] ?? []).slice(), ktx = (f) => (f.endsWith('.ktx2') ? 0 : 1);
    const rank = ([, s]) => (s <= size ? size - s : s); // too large counts worse than too small
    list.sort((a, b) => rank(a) - rank(b) || ktx(a[0]) - ktx(b[0]));
    const out = list.map(([f]) => f); if (!out.includes(url)) out.push(url); return out;
  }
}
