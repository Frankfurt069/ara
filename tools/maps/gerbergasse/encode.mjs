// node tools/maps/gerbergasse/encode.mjs <work folder of textures.py> [--seconds 80]
// 2K and 4K pictures of the map as KTX2 (BC7 on the card), stored upside down like all loose textures of the game.
// blockout/materials.js (LARGE) says which files exist. Needs `npm install --prefix tools/compress`. Runs again where it stopped.
import fs from 'node:fs'; import path from 'node:path'; import sharp from 'sharp'; import { encode } from '../../compress/basis.mjs';
const [work, , seconds = 80] = process.argv.slice(2), out = path.resolve(import.meta.dirname, '../../../public/maps/gerbergasse/textures'), t0 = Date.now();
const x = (quality) => ({ mode: 'xubc7', quality, effort: 2 }), HOW = { color: { srgb: true, ...x(60) }, normal: { normal: true, ...x(62) }, orm: { mode: 'etc1s', quality: 230, effort: 1 } };
let left = 0; const jobs = [];
for (const set of fs.readdirSync(work).sort()) for (const map of ['color', 'normal', 'orm']) { const src = path.join(work, set, `${map}.png`); if (!fs.existsSync(src)) continue; const { width } = await sharp(src).metadata(); for (const s of [2048, 4096]) if (s <= width && !(s > 2048 && map === 'orm')) jobs.push([set, map, src, s]); }
jobs.sort((a, b) => a[3] - b[3]);
for (const [set, map, src, s] of jobs) {
  const f = path.join(out, set, `${map}.${s / 1024}k.ktx2`); if (fs.existsSync(f) && fs.statSync(f).mtimeMs > fs.statSync(src).mtimeMs) continue; if ((Date.now() - t0) / 1000 > seconds) { left++; continue; }
  const data = await sharp(src).flip().resize(s, s, { kernel: 'lanczos3' }).ensureAlpha().raw().toBuffer(), t = Date.now(), file = await encode({ data, width: s, height: s }, HOW[map]); fs.writeFileSync(f, file); console.log(set, map, s, (file.length / 1e6).toFixed(2), 'MB', Math.round((Date.now() - t) / 1000), 's');
}
console.log(left, 'left');
