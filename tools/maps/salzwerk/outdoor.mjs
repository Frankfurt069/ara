// tools/test/heavy.sh node tools/maps/salzwerk/outdoor.mjs <work folder of outdoor.py>   WebP 1K for lower tiers and phones, KTX2 2K for high, and src/map/parts/ground/sizes.json, which tells the texture library what exists.
import fs from 'node:fs'; import path from 'node:path'; import sharp from 'sharp'; import { encode } from '../../compress/basis.mjs';
const [work] = process.argv.slice(2), root = path.resolve(import.meta.dirname, '../../..'), dir = 'maps/salzwerk/textures', files = {}, WEBP = { color: 80, normal: 84, orm: 72 }, SETS = { aggregate: ['color', 'normal', 'orm'], street: ['color', 'normal', 'orm'], salt: ['color', 'normal', 'orm'], waves: ['normal'] };
const FINE = { aggregate: ['color', 'normal'], street: ['color', 'normal'] }; // salt is 0.8 m wide: 1K is already 1280 pixels per metre
const HOW = { color: { srgb: true, mode: 'xubc7', quality: 20, effort: 1 }, normal: { normal: true, mode: 'xubc7', quality: 20, effort: 1 }, orm: { mode: 'etc1s', quality: 160, effort: 1 } };
for (const [set, maps] of Object.entries(SETS)) for (const map of maps) {
  const src = `${work}/${set}/${map}.png`, name = `${dir}/${set}/${map}`, pub = `${root}/public/${name}`, { width: w } = await sharp(src).metadata(); fs.mkdirSync(path.dirname(pub), { recursive: true });
  await sharp(src).resize(1024, 1024, { kernel: 'lanczos3' }).webp({ quality: WEBP[map], effort: 5, smartSubsample: true }).toFile(`${pub}.webp`); files[name] = [[`${name}.webp`, 1024]];
  if (w === 2048 && FINE[set]?.includes(map)) { const data = await sharp(src).flip().ensureAlpha().raw().toBuffer(); fs.writeFileSync(`${pub}.2k.ktx2`, await encode({ data, width: w, height: w }, HOW[map])); files[name].push([`${name}.2k.ktx2`, w]); }
}
fs.writeFileSync(`${root}/src/map/parts/ground/sizes.json`, JSON.stringify(files, null, 1) + '\n');
