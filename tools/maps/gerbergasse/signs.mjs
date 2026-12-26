// node tools/maps/gerbergasse/signs.mjs <signs.png of signs.py>  -> public/maps/gerbergasse/signs.2k.ktx2 (BC7 with alpha on the card, stored upside down like all loose textures).
import fs from 'node:fs'; import path from 'node:path'; import sharp from 'sharp'; import { encode } from '../../compress/basis.mjs';
const { data, info } = await sharp(process.argv[2]).flip().ensureAlpha().raw().toBuffer({ resolveWithObject: true }), out = path.resolve(import.meta.dirname, '../../../public/maps/gerbergasse/signs.2k.ktx2');
const file = await encode({ data, width: info.width, height: info.height }, { mode: 'xubc7', quality: 80, effort: 3, srgb: true, wrap: false }); fs.writeFileSync(out, file); console.log(info.width, (file.length / 1e6).toFixed(2), 'MB');
