// Picture helpers for the atlases: raw float-free RGBA buffers, premultiplied downsampling, hole filling, KTX2 output.
import sharp from 'sharp'; import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
sharp.concurrency(1);
export const raw = async (file, ch) => { const { data, info } = await sharp(file).removeAlpha().raw().toBuffer({ resolveWithObject: true }); if (ch === undefined) return { data, w: info.width, h: info.height, c: info.channels }; const d = Buffer.alloc(info.width * info.height); for (let i = 0; i < d.length; i++) d[i] = data[i * info.channels + ch]; return { data: d, w: info.width, h: info.height, c: 1 }; };
// Averages k x k blocks of `src` (c channels) weighted with the coverage; returns { data, alpha } at the small size.
export function shrink(src, cover, k) {
  const w = src.w / k, h = src.h / k, c = src.c, data = new Float32Array(w * h * c), alpha = new Float32Array(w * h), s = new Float64Array(c);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let a = 0; s.fill(0); for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) { const p = (y * k + j) * src.w + x * k + i, v = cover.data[p]; if (!v) continue; a += v; for (let q = 0; q < c; q++) s[q] += src.data[p * c + q] * v; } const o = y * w + x; alpha[o] = a / (k * k); if (a) for (let q = 0; q < c; q++) data[o * c + q] = s[q] / a; }
  return { data, alpha, w, h, c };
}
// Fills pixels without coverage from their surroundings (pull-push), so mipmaps never bleed the background in.
export function fill({ data, alpha, w, h, c }) {
  const levels = [{ d: data.slice(), a: Float32Array.from(alpha, (v) => Math.min(1, v / 255)), w, h }]; for (let i = 0; i < w * h; i++) for (let q = 0; q < c; q++) levels[0].d[i * c + q] *= levels[0].a[i];
  while (levels.at(-1).w > 1 || levels.at(-1).h > 1) { const p = levels.at(-1), W = Math.max(1, p.w >> 1), H = Math.max(1, p.h >> 1), d = new Float32Array(W * H * c), a = new Float32Array(W * H); for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) { const o = Math.min(H - 1, y >> 1) * W + Math.min(W - 1, x >> 1), i = y * p.w + x; a[o] += p.a[i]; for (let q = 0; q < c; q++) d[o * c + q] += p.d[i * c + q]; } levels.push({ d, a, w: W, h: H }); }
  for (const l of levels) for (let i = 0; i < l.a.length; i++) if (l.a[i] > 0) { for (let q = 0; q < c; q++) l.d[i * c + q] /= l.a[i]; l.a[i] = Math.min(1, l.a[i]); }
  for (let n = levels.length - 2; n >= 0; n--) { const l = levels[n], u = levels[n + 1]; for (let y = 0; y < l.h; y++) for (let x = 0; x < l.w; x++) { const i = y * l.w + x, t = l.a[i]; if (t >= 1) continue; const o = Math.min(u.h - 1, y >> 1) * u.w + Math.min(u.w - 1, x >> 1); for (let q = 0; q < c; q++) l.d[i * c + q] = l.d[i * c + q] * t + u.d[o * c + q] * (1 - t); } }
  return levels[0].d;
}
export class Atlas {
  constructor(w, h, c = 4, base = 0) { this.w = w; this.h = h; this.c = c; this.data = Buffer.alloc(w * h * c, base); }
  put(x0, y0, w, h, get) { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = ((y0 + y) * this.w + x0 + x) * this.c, v = get(y * w + x); for (let q = 0; q < this.c; q++) this.data[o + q] = Math.max(0, Math.min(255, Math.round(v[q]))); } }
  png(file) { return sharp(this.data, { raw: { width: this.w, height: this.h, channels: this.c } }).png({ compressionLevel: 4 }).toFile(file); }
}
// KTX2 with UASTC blocks (BC7 on desktop) and mipmaps. ENCODER points to an installed ktx2-encoder package (MIT).
export async function ktx2(atlas, file, { srgb = false } = {}) {
  const { encodeToKTX2 } = await import(pathToFileURL(path.join(process.env.ENCODER, 'dist/node/index.js')).href);
  const rgba = atlas.c === 4 ? atlas.data : Buffer.concat(Array.from({ length: atlas.w * atlas.h }, (_, i) => Buffer.from([atlas.data[i * 3], atlas.data[i * 3 + 1], atlas.data[i * 3 + 2], 255])));
  const out = await encodeToKTX2(new Uint8Array(4), { isUASTC: true, enableRDO: false, generateMipmap: true, isKTX2File: true, isSetKTX2SRGBTransferFunc: srgb, isPerceptual: srgb, needSupercompression: true, uastcLDRQualityLevel: 1, imageDecoder: async () => ({ width: atlas.w, height: atlas.h, data: new Uint8Array(rgba) }) });
  fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, out); return out.length;
}
