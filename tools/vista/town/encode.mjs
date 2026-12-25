// node tools/vista/town/encode.mjs <layerDir> : packs the PNG layers of atlas.py into public/vista/town/{color,aux}.ktx2 (UASTC texture arrays, zstd).
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import sharp from 'sharp';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..'), lib = path.join(root, 'tools/compress/node_modules/ktx2-encoder/dist/basis/');
const src = process.argv[2], basis = await (await import(lib + 'basis_encoder.js')).default({ wasmBinary: fs.readFileSync(lib + 'basis_encoder.wasm'), print() {}, printErr() {} }); basis.initializeBasis();
sharp.concurrency(1); fs.mkdirSync(path.join(root, 'public/vista/town'), { recursive: true });
for (const [name, srgb, size, rdo] of [['color', true, 512, 0.6], ['aux', false, 512, 1.2]]) {
  const files = fs.readdirSync(src).filter((f) => f.startsWith(name + '_')).sort(), e = new basis.BasisEncoder(), t = Date.now();
  e.setCreateKTX2File(true); e.setKTX2UASTCSupercompression(true); e.setFormatMode(basis.basis_tex_format.cUASTC_LDR_4x4.value); e.setPackUASTCFlags(1); e.setRDOUASTC(true); e.setRDOUASTCQualityScalar(rdo);
  e.setTexType(basis.basis_texture_type.cBASISTexType2DArray.value); e.setPerceptual(srgb); e.setMipSRGB(srgb); e.setKTX2AndBasisSRGBTransferFunc(srgb); e.setMipGen(true);
  for (const [i, f] of files.entries()) { const { data, info } = await sharp(path.join(src, f)).ensureAlpha().resize(size, size).raw().toBuffer({ resolveWithObject: true }); if (!e.setSliceSourceImage(i, new Uint8Array(data), info.width, info.height, basis.ldr_image_type?.cRGBA32?.value ?? 0)) throw new Error('slice ' + f); }
  const out = new Uint8Array(64 << 20), n = e.encode(out); if (!n) throw new Error('encode failed'); fs.writeFileSync(path.join(root, `public/vista/town/${name}.ktx2`), out.subarray(0, n)); e.delete(); console.log(name, files.length, 'layers', (n / 1048576).toFixed(2), 'MB', Date.now() - t, 'ms');
}
