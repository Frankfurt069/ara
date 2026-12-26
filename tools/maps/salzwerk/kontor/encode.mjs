// tools/test/heavy.sh node tools/maps/salzwerk/kontor/encode.mjs <folder of papers.py>   papers as WebP 1K (lower tiers, phones) and KTX2 2K (high), places into src/map/parts/kontor/papers.json
import fs from 'node:fs'; import path from 'node:path'; import sharp from 'sharp'; import { encode } from '../../../compress/basis.mjs';
const [work] = process.argv.slice(2), root = path.resolve(import.meta.dirname, '../../../..'), pub = `${root}/public/maps/salzwerk/kontor`; fs.mkdirSync(pub, { recursive: true }); fs.mkdirSync(`${root}/src/map/parts/kontor`, { recursive: true });
await sharp(`${work}/papers.png`).resize(1024, 1024, { kernel: 'lanczos3' }).webp({ quality: 82, effort: 5, smartSubsample: true }).toFile(`${pub}/papers.webp`);
const data = await sharp(`${work}/papers.png`).flip().ensureAlpha().raw().toBuffer(); fs.writeFileSync(`${pub}/papers.2k.ktx2`, await encode({ data, width: 2048, height: 2048 }, { srgb: true, mode: 'xubc7', quality: 40, effort: 1 }));
fs.copyFileSync(`${work}/papers.json`, `${root}/src/map/parts/kontor/papers.json`); console.log(fs.readdirSync(pub).map((f) => `${f} ${fs.statSync(`${pub}/${f}`).size}`).join(', '));
