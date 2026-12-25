// node src/core/tools/textureManifest.mjs     Run it after adding or removing files in public/textures.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import sharp from 'sharp';
import { keyOf } from '../assets/textureManifest.js';
const pub = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../public'), files = {};
const width = async (f) => { if (!f.endsWith('.ktx2')) return (await sharp(f).metadata()).width; const h = Buffer.alloc(24), fd = fs.openSync(f); fs.readSync(fd, h, 0, 24, 0); fs.closeSync(fd); return h.readUInt32LE(20); };
for (const f of fs.readdirSync(path.join(pub, 'textures'), { recursive: true }).map(String).sort()) {
  if (!/\.(webp|png|jpe?g|avif|ktx2)$/i.test(f)) continue; const rel = 'textures/' + f.split(path.sep).join('/');
  (files[keyOf(rel)] ??= []).push([rel, await width(path.join(pub, rel))]);
}
fs.writeFileSync(path.join(pub, 'textures/manifest.json'), JSON.stringify({ files }, null, 1)); console.log(Object.keys(files).length, 'textures,', Object.values(files).flat().length, 'files');
