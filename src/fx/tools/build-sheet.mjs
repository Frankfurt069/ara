// node src/fx/tools/build-sheet.mjs <spec.json> - packs rendered frames into sheets for src/fx/assets.
// spec: { "name": "smoke", "kind": "sixway" | "color" | "decal", "cols": 8, "rows": 8, "frames": 64, "variants": 1,
//         "channels": { "a": "frames/a_%04d.png", "b": "frames/b_%04d.png", "motion": "frames/m_%04d.png" }, "lossless": ["motion"], "quality": 90,
//         "kinds": { "bullet_concrete": [0, 1] }, "sizes": { "bullet_concrete": [0.08, 0.12] }, "motionScale": 0.05 }
// Paths are relative to the spec. Channels: sixway a = light from +X,+Y,+Z (viewer) and coverage; b = light from -X,-Y,-Z and heat. color = "color".
// decal = "color" (sRGB + alpha), "normal" (OpenGL, +Y up), "orm" (occlusion, roughness, metal). Writes <name>.<channel>.<size>.webp and <name>.json.
// A size is written only when the frames are large enough: nothing is ever enlarged. Frame size = 4096 / cols for a full 4K sheet.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import sharp from 'sharp';
const specFile = path.resolve(process.argv[2] ?? ''), spec = JSON.parse(fs.readFileSync(specFile, 'utf8')), OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../assets');
const total = spec.frames ?? spec.cols * spec.rows, frameFile = (pattern, i) => path.resolve(path.dirname(specFile), pattern.replace(/%0(\d+)d/, (_, n) => String(i).padStart(+n, '0')));
sharp.concurrency(1); sharp.cache(false);

/** Fills the colour of empty pixels from their neighbours (push-pull), so that filtering and mipmaps get no dark rim. */
function fillEmpty(px, w, h) {
  const levels = [{ w, h, d: new Float32Array(w * h * 4) }], d0 = levels[0].d; for (let i = 0; i < px.length; i += 4) { const a = px[i + 3] / 255; d0[i] = px[i] * a; d0[i + 1] = px[i + 1] * a; d0[i + 2] = px[i + 2] * a; d0[i + 3] = a; }
  while (levels.at(-1).w > 1 && levels.at(-1).h > 1) { const s = levels.at(-1), W = s.w >> 1, H = s.h >> 1, d = new Float32Array(W * H * 4); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (let c = 0; c < 4; c++) d[(y * W + x) * 4 + c] = s.d[(2 * y * s.w + 2 * x) * 4 + c] + s.d[(2 * y * s.w + 2 * x + 1) * 4 + c] + s.d[((2 * y + 1) * s.w + 2 * x) * 4 + c] + s.d[((2 * y + 1) * s.w + 2 * x + 1) * 4 + c]; levels.push({ w: W, h: H, d }); }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; if (px[i + 3] > 24) continue; for (let l = 1; l < levels.length; l++) { const s = levels[l], j = (Math.min(s.h - 1, y >> l) * s.w + Math.min(s.w - 1, x >> l)) * 4, a = s.d[j + 3]; if (a > 0.05) { px[i] = s.d[j] / a; px[i + 1] = s.d[j + 1] / a; px[i + 2] = s.d[j + 2] / a; break; } } }
}
const manifest = { name: spec.name, kind: spec.kind, cols: spec.cols, rows: spec.rows, frames: total, variants: spec.variants ?? 1, files: {} };
for (const k of ['kinds', 'sizes', 'motionScale', 'normalScale']) if (spec[k] !== undefined) manifest[k] = spec[k];
for (const [channel, pattern] of Object.entries(spec.channels)) {
  const src = (await sharp(frameFile(pattern, 0)).metadata()).width;
  for (const [label, size] of [['4k', 4096], ['2k', 2048]]) {
    const cell = size / spec.cols; if (cell > src) { console.log(`skip ${channel} ${label}: frames are ${src}px, ${cell}px needed`); continue; }
    const H = cell * spec.rows, sheet = Buffer.alloc(size * H * 4); let edge = 0;
    for (let i = 0; i < total; i++) {
      const { data } = await sharp(frameFile(pattern, i)).resize(cell, cell, { kernel: 'lanczos3' }).ensureAlpha().toColourspace('srgb').raw({ depth: 'uchar' }).toBuffer({ resolveWithObject: true });
      if (channel === 'a' || channel === 'color') { for (let x = 0; x < cell; x++) edge = Math.max(edge, data[x * 4 + 3], data[((cell - 1) * cell + x) * 4 + 3], data[x * cell * 4 + 3], data[(x * cell + cell - 1) * 4 + 3]); fillEmpty(data, cell, cell); }
      const ox = (i % spec.cols) * cell, oy = Math.floor(i / spec.cols) * cell; for (let y = 0; y < cell; y++) data.copy(sheet, ((oy + y) * size + ox) * 4, y * cell * 4, (y + 1) * cell * 4);
    }
    if (edge > 10) console.warn(`warning: ${channel} touches the frame edge (alpha ${edge}); it will be cut off`);
    const file = `${spec.name}.${channel}.${label}.webp`; let img = sharp(sheet, { raw: { width: size, height: H, channels: 4 } }); if (['normal', 'orm', 'motion'].includes(channel)) img = img.removeAlpha();
    const info = await img.webp({ quality: spec.quality ?? 90, alphaQuality: 100, exact: true, smartSubsample: true, lossless: !!spec.lossless?.includes(channel), effort: 4 }).toFile(path.join(OUT, file)); (manifest.files[label] ??= {})[channel] = file; console.log(file, `${size}x${H}`, `${(info.size / 1e6).toFixed(2)} MB`);
  }
}
const want = Object.keys(spec.channels).length; for (const l of Object.keys(manifest.files)) if (Object.keys(manifest.files[l]).length !== want) delete manifest.files[l];
fs.writeFileSync(path.join(OUT, `${spec.name}.json`), JSON.stringify(manifest, null, 1)); console.log(`${spec.name}.json sizes: ${Object.keys(manifest.files).join(', ')}`);
