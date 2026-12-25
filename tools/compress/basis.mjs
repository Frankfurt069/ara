// Thin wrapper around the Basis Universal 2 encoder (WASM, npm ktx2-encoder; install once with `npm install --prefix tools/compress`).
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'node_modules/ktx2-encoder/dist/basis/');
let pending;
async function load() {
  if (!fs.existsSync(dir)) throw new Error('encoder missing: npm install --prefix tools/compress');
  const m = await (await import(dir + 'basis_encoder.js')).default({ wasmBinary: fs.readFileSync(dir + 'basis_encoder.wasm'), print() {}, printErr() {} }); m.initializeBasis(); return m;
}
export const basis = () => (pending ??= load());

/**
 * RGBA bytes -> KTX2 with a full mip chain.
 * recipe.mode: 'xubc7' BC7 blocks chosen by rate/distortion and entropy coded, native on every desktop GPU; quality 1..100
 *              'uastc' any GPU, readable by the stock three.js transcoder; rdo 0 = off, about 1 = strong
 *              'etc1s' smallest files, visible blocks on busy detail; quality 1..255
 */
export async function encode({ data, width, height }, { mode, quality = 75, effort = 3, rdo = 1, srgb = false, normal = false, wrap = true, mips = true }) {
  const m = await basis(), F = m.basis_tex_format, e = new m.BasisEncoder();
  try {
    e.setCreateKTX2File(true); if (!e.setSliceSourceImage(0, new Uint8Array(data.buffer, data.byteOffset, data.byteLength), width, height, m.ldr_image_type.cRGBA32.value)) throw new Error('source refused');
    if (mode === 'xubc7') e.setFormatModeAndQualityEffort(F.cXUBC7.value, quality, effort, true);
    else if (mode === 'uastc') { e.setFormatMode(F.cUASTC_LDR_4x4.value); e.setPackUASTCFlags(effort); if (rdo) { e.setRDOUASTC(true); e.setRDOUASTCQualityScalar(rdo); } e.setKTX2UASTCSupercompression(true); }
    else if (mode === 'etc1s') { e.setFormatMode(F.cETC1S.value); e.setQualityLevel(quality); e.setETC1SCompressionLevel(effort); }
    else throw new Error('unknown mode ' + mode);
    e.setPerceptual(srgb); e.setKTX2AndBasisSRGBTransferFunc(srgb);
    // Colour is averaged in linear light, normals are made unit length again, tiles are filtered across their edges.
    e.setMipGen(mips); e.setMipSRGB(srgb); e.setMipRenormalize(normal); e.setMipWrapping(wrap);
    const out = new Uint8Array(Math.max(4 << 20, width * height * 2)), n = e.encode(out); if (!n) throw new Error('encoder failed'); return out.slice(0, n);
  } finally { e.delete(); }
}

/** What the graphics card gets: BC7 blocks of one mip level, or RGBA when asked. */
export async function transcode(file, level = 0, target = 'cTFBC7_RGBA') {
  const m = await basis(), f = new m.KTX2File(new Uint8Array(file));
  try {
    if (!f.isValid() || !f.startTranscoding()) throw new Error('not a readable KTX2 file');
    const format = m.transcoder_texture_format[target].value, info = f.getImageLevelInfo(level, 0, 0), data = new Uint8Array(f.getImageTranscodedSizeInBytes(level, 0, 0, format));
    if (!f.transcodeImage(data, level, 0, 0, format, 0, -1, -1)) throw new Error('transcoding failed');
    return { data, width: info.origWidth, height: info.origHeight, levels: f.getLevels(), srgb: f.isSRGB() };
  } finally { f.close(); f.delete(); }
}
