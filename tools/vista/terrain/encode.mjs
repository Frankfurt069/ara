// node tools/vista/terrain/encode.mjs [near_color far_data ...] : PNG maps of bake.py -> public/vista/terrain/*.ktx2 (UASTC, zstd, all mips)
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import sharp from 'sharp'; import { encode } from '../../compress/basis.mjs';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..'), src = process.env.ARA_TERRAIN_WORK ?? '/tmp/claude-0/s/922367658858/scratchpad/work/vista-terrain/build', all = ['near_color', 'near_data', 'far_color', 'far_data', 'detail'], names = process.argv.slice(2); sharp.concurrency(1);
for (const n of names.length ? names : all) {
  const t = Date.now(), { data, info } = await sharp(path.join(src, n + '.png'), { limitInputPixels: false }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const file = await encode({ data, width: info.width, height: info.height }, { mode: 'uastc', effort: 1, rdo: process.env.RDO === '0' ? 0 : /color/.test(n) ? 0.9 : 1.4, srgb: /color/.test(n), wrap: true });
  fs.writeFileSync(path.join(root, 'public/vista/terrain', n + '.ktx2'), file); console.log(n, info.width, info.height, (file.length / 1048576).toFixed(2), 'MB', Date.now() - t, 'ms');
}
