// node src/fx/explosion/tools/encode.mjs <folder with png> [name or name:webp|2k|4k ...]   blast.*.png and marks.*.png -> public/fx/explosion/<name>.<4k|2k>.ktx2 and .2k.webp
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { createRequire } from 'node:module';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..'), sharp = createRequire(root + '/package.json')('sharp'), { encode } = await import(root + '/tools/compress/basis.mjs'), out = root + '/public/fx/explosion/', src = process.argv[2]; fs.mkdirSync(out, { recursive: true });
const KINDS = { 'blast.a': { quality: 82 }, 'blast.b': { quality: 82 }, 'blast.c': null, 'marks.color': { quality: 80, srgb: true }, 'marks.normal': { quality: 85, normal: true }, 'marks.orm': { quality: 60 } }, only = process.argv.slice(3), wants = (n, size) => !only.length || only.includes(n) || only.includes(`${n}:${size}`);
const put = (f, b) => { fs.writeFileSync(out + f + '.tmp', b); fs.renameSync(out + f + '.tmp', out + f); console.log(f, (b.length / 1048576).toFixed(2), 'MB'); };
for (const [name, how] of Object.entries(KINDS)) {
  if (only.length && !only.some((o) => o.split(':')[0] === name)) continue; const file = `${src}/${name}.png`, { width } = await sharp(file).metadata(), at = (w) => sharp(file).resize(w, null, { kernel: 'cubic' });
  if (!how) { put(`${name}.2k.webp`, await sharp(file).webp({ lossless: true, effort: 6 }).toBuffer()); continue; }
  if (wants(name, 'webp')) put(`${name}.1k.webp`, await at(1024).webp({ quality: 86, alphaQuality: 92, smartSubsample: true }).toBuffer());
  for (const [label, w] of [['2k', 2048], ['4k', 4096]]) { if (w > width || (w === 4096 && !['blast.a', 'marks.color'].includes(name)) || !wants(name, label)) continue; const { data, info } = await at(w).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); put(`${name}.${label}.ktx2`, Buffer.from(await encode({ data, width: info.width, height: info.height }, { mode: 'xubc7', effort: 3, wrap: false, ...how }))); }
}
