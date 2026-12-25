// Side by side crops and PSNR.   node tools/compress/compare.mjs <out.png> <set> <map> [mode:quality[:effort] | file.ktx2 ...]
//   Left: the source. Then each candidate as the GPU sees it (BC7 decoded). Normal maps are shown lit from the side, because errors only show there.
//   env: X Y (crop origin, 0), S (crop size, 192), Z (zoom, 3)
import path from 'node:path'; import fs from 'node:fs'; import { fileURLToPath } from 'node:url'; import sharp from 'sharp';
import { encode, transcode } from './basis.mjs'; import { decodeBC7 } from './bc7.mjs'; import { TYPES, kindOf } from './recipes.mjs';
const pub = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../public'), [out, set, map, ...list] = process.argv.slice(2), env = (k, d) => +(process.env[k] ?? d);
const S = env('S', 192), Z = env('Z', 3), X = env('X', 0), Y = env('Y', 0), type = TYPES[kindOf(map)], src = path.join(pub, 'textures', set, map + '.webp');
const img = sharp(src).ensureAlpha(), meta = await sharp(src).metadata(), whole = await img.raw().toBuffer();
const flip = (b, w, h) => { const r = Buffer.alloc(b.length), l = w * 4; for (let y = 0; y < h; y++) b.copy(r, (h - 1 - y) * l, y * l, y * l + l); return r; };
const crop = (b, w, x0, y0, s) => { const r = Buffer.alloc(s * s * 4); for (let y = 0; y < s; y++) b.copy(r, y * s * 4, ((y0 + y) * w + x0) * 4, ((y0 + y) * w + x0 + s) * 4); return r; };
const show = (b) => { if (kindOf(map) !== 'normal') return b; const r = Buffer.from(b), L = [0.62, 0.48, 0.62]; for (let i = 0; i < b.length; i += 4) { const n = [0, 1, 2].map((c) => b[i + c] / 127.5 - 1), l = Math.hypot(...n) || 1, d = Math.max(0, (n[0] * L[0] + n[1] * L[1] + n[2] * L[2]) / l), v = Math.min(255, 255 * Math.pow(d * 0.9 + Math.pow(d, 24) * 0.4, 0.4545)); r[i] = r[i + 1] = r[i + 2] = v; r[i + 3] = 255; } return r; };
const psnr = (a, b) => [0, 1, 2].map((c) => { let e = 0; for (let i = c; i < a.length; i += 4) e += (a[i] - b[i]) ** 2; return (10 * Math.log10(65025 / (e / (a.length / 4) || 1e-9))).toFixed(1); }).join('/');
const part = Math.min(1024, meta.width), a = crop(whole, meta.width, X & ~3, Y & ~3, part), tiles = [crop(show(a), part, 0, 0, S)];
for (const item of list) {
  let got, file;
  if (item.endsWith('.ktx2')) { file = fs.readFileSync(item); const t = await transcode(file); got = crop(flip(decodeBC7(t), t.width, t.height), t.width, X & ~3, Y & ~3, part); }
  else { const [mode, q, effort] = item.split(':'); file = await encode({ data: a, width: part, height: part }, { ...type, mode, quality: +q, rdo: +q, effort: +(effort ?? 3), mips: false, wrap: false }); got = decodeBC7(await transcode(file)); }
  console.log(set, map, item, (file.length / 1024 | 0) + ' KB', 'psnr', psnr(a, got)); tiles.push(crop(show(got), part, 0, 0, S));
}
const W = S * Z, comp = await Promise.all(tiles.map(async (t, i) => ({ left: i * (W + 6), top: 0, input: await sharp(t, { raw: { width: S, height: S, channels: 4 } }).removeAlpha().resize(W, W, { kernel: 'nearest' }).png().toBuffer() })));
await sharp({ create: { width: tiles.length * (W + 6) - 6, height: W, channels: 3, background: '#f0f' } }).composite(comp).png().toFile(out);
