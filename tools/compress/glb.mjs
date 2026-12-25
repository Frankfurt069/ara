// Compresses the pictures inside a GLB to KTX2.   node tools/compress/glb.mjs <in.glb> <out.glb> [maxEdge]
// The result needs the game's own loader: GLTFLoader.setKTX2Loader(ktx2Loader(renderer)) from src/core/compressed.js. Geometry stays as it is.
import path from 'node:path'; import fs from 'node:fs'; import sharp from 'sharp'; import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS, KHRTextureBasisu } from '@gltf-transform/extensions'; import { listTextureSlots } from '@gltf-transform/functions'; import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import { encode, transcode } from './basis.mjs'; import { TYPES } from './recipes.mjs';
const [from, to, max = 2048] = process.argv.slice(2), io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder }); await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
const doc = await io.read(from); let any = false;
for (const [i, t] of doc.getRoot().listTextures().entries()) {
  if (t.getMimeType() === 'image/ktx2') continue; const slots = listTextureSlots(t).join(' '), kind = /normal/i.test(slots) ? 'normal' : /(baseColor|emissive|sheenColor|specularColor)Texture/.test(slots) ? 'color' : 'orm';
  const m = await sharp(t.getImage()).metadata(), k = Math.min(1, max / Math.max(m.width, m.height)), w = Math.max(4, Math.round(m.width * k / 4) * 4), h = Math.max(4, Math.round(m.height * k / 4) * 4);
  const data = await sharp(t.getImage()).ensureAlpha().toColourspace('srgb').resize(w, h, { fit: 'fill' }).raw().toBuffer(), { steps, target, mean, ...flags } = TYPES[kind];
  // Models are seen from close up, so they skip the ETC1S step.
  const step = steps.filter((s) => s.mode !== 'etc1s').at(-1), file = await encode({ data, width: w, height: h }, { ...flags, ...step }); await transcode(file);
  const name = t.getName() || `${path.parse(t.getURI()).name || 'texture'}_${i}`; t.setName(name).setURI(name + '.ktx2').setImage(file).setMimeType('image/ktx2'); any = true; console.log(name, kind, `${w}x${h}`, `${step.mode}:${step.quality}`, (file.length / 1048576).toFixed(2) + ' MB');
}
if (any) doc.createExtension(KHRTextureBasisu).setRequired(true); await io.write(to, doc); console.log(to, (fs.statSync(from).size / 1048576).toFixed(2), '->', (fs.statSync(to).size / 1048576).toFixed(2), 'MB');
