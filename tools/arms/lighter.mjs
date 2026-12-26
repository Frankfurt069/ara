// node tools/arms/lighter.mjs [ratio] [error]   Fewer triangles for public/models/arms/arms.glb (fabric, seams and knit are in the normal map). Run once after a new export of the arms.
import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions'; import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer'; import { reorder, quantize, getBounds } from '@gltf-transform/functions';
import { EXTMeshoptCompression } from '@gltf-transform/extensions';
const file = new URL('../../public/models/arms/arms.glb', import.meta.url).pathname, ratio = Number(process.argv[2] ?? 0.42), error = Number(process.argv[3] ?? 0.0009), out = process.argv[4] ?? file;
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]); const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder }), doc = await io.read(file);
for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) {
  const I = p.getIndices(), P = p.getAttribute('POSITION'), N = p.getAttribute('NORMAL'), n = P.getCount(); if (I.getCount() < 6000) continue; const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), v = [];
  for (let i = 0; i < n; i++) { P.getElement(i, v); pos.set(v.slice(0, 3), i * 3); N.getElement(i, v); nor.set(v.slice(0, 3), i * 3); }
  const [idx, e] = MeshoptSimplifier.simplifyWithAttributes(new Uint32Array(I.getArray()), pos, 3, nor, 3, [0.25, 0.25, 0.25], null, Math.floor((I.getCount() / 3) * ratio) * 3, error, ['Prune']); console.log(m.getName(), I.getCount() / 3, '->', idx.length / 3, 'relative error', e.toFixed(5)); I.setArray(new Uint32Array(idx));
}
await doc.transform(reorder({ encoder: MeshoptEncoder, target: 'size' })); doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE }); await io.write(out, doc);
