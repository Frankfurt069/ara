// tools/test/heavy.sh node tools/maps/hallenbad/encode.mjs <work folder of textures.py> [seconds]     Runs again where it stopped.
// Each picture as WebP (1024 px, phones and low) and KTX2 (2048 and 4096 px, BC7 on the card, stored upside down like all loose textures of the game),
// plus textures/sizes.json, which surface/materials.js reads so that the texture library picks the size of the tier.
import fs from 'node:fs'; import path from 'node:path'; import sharp from 'sharp'; import { encode } from '../../compress/basis.mjs';
const [work, seconds = 80] = process.argv.slice(2), pub = path.resolve(import.meta.dirname, '../../../public'), dir = 'maps/hallenbad/textures', out = path.join(pub, dir), t0 = Date.now();
const x = (quality) => ({ mode: 'xubc7', quality, effort: 1 }), HOW = { color: { srgb: true, ...x(48) }, normal: { normal: true, ...x(50) }, orm: { mode: 'etc1s', quality: 220, effort: 1 }, exact: x(30) /* the glaze mask of the tiles needs clean channels */ }, WEBP = { color: 84, normal: 88, orm: 78 };
const older = (a, b) => !fs.existsSync(a) || fs.statSync(a).mtimeMs < fs.statSync(b).mtimeMs; let left = 0; const jobs = [], files = {};
for (const set of fs.readdirSync(work).sort()) for (const map of ['color', 'normal', 'orm']) {
  const src = path.join(work, set, `${map}.png`); if (!fs.existsSync(src)) continue; const { width } = await sharp(src).metadata(), name = `${dir}/${set}/${map}`; fs.mkdirSync(path.join(out, set), { recursive: true }); files[name] = [[`${name}.webp`, 1024]];
  if (older(path.join(pub, `${name}.webp`), src)) await sharp(src).resize(1024, 1024, { kernel: 'lanczos3' }).webp({ quality: WEBP[map], effort: 5, smartSubsample: true }).toFile(path.join(pub, `${name}.webp`));
  for (const s of [2048, 4096]) if (s <= width && !(s > 2048 && map === 'orm')) { files[name].push([`${name}.${s / 1024}k.ktx2`, s]); jobs.push([`${name}.${s / 1024}k.ktx2`, map === 'orm' && width > 2048 ? 'exact' : map, src, s]); }
}
for (const [name, map, src, s] of jobs.sort((a, b) => a[3] - b[3])) {
  const f = path.join(pub, name); if (!older(f, src)) continue; if ((Date.now() - t0) / 1000 > seconds) { left++; continue; }
  const data = await sharp(src).flip().resize(s, s, { kernel: 'lanczos3' }).ensureAlpha().raw().toBuffer(), t = Date.now(), file = await encode({ data, width: s, height: s }, HOW[map]); fs.writeFileSync(f, file); console.log(name, (file.length / 1e6).toFixed(2), 'MB', Math.round((Date.now() - t) / 1000), 's');
}
const there = Object.fromEntries(Object.entries(files).map(([k, l]) => [k, l.filter(([f]) => fs.existsSync(path.join(pub, f)))])); fs.writeFileSync(path.join(import.meta.dirname, '../../../src/map/maps/hallenbad/surface/sizes.json'), JSON.stringify(there)); console.log(left, 'left');
