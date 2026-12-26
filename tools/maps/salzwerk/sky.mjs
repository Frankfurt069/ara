// tools/test/heavy.sh node tools/maps/salzwerk/sky.mjs <workDir of sky.py>   public/maps/salzwerk/sky/: sky.4k.ktx2 for strong cards, sky.webp (2048) for the others; public/hdri/salzwerk_light.hdr for the image light.
import fs from 'node:fs'; import sharp from 'sharp'; import { encode } from '../../compress/basis.mjs';
const W = process.argv[2], root = new URL('../../..', import.meta.url).pathname, out = `${root}public/maps/salzwerk/sky/`; fs.mkdirSync(out, { recursive: true });
await sharp(`${W}/sky.png`).resize(2048, 1024, { kernel: 'lanczos3' }).webp({ quality: 93, effort: 5, smartSubsample: true }).toFile(`${out}sky.webp`); fs.copyFileSync(`${W}/light.hdr`, `${root}public/hdri/salzwerk_light.hdr`);
const data = await sharp(`${W}/sky.png`).flip().ensureAlpha().raw().toBuffer(), b = await encode({ data, width: 4096, height: 2048 }, { srgb: true, mode: 'xubc7', quality: 62, effort: 2, mips: false }); fs.writeFileSync(`${out}sky.4k.ktx2`, b); console.log(b.length);
