// node pack.mjs '[[raw, out, triangleLimit], ...]'   Called by glb.py. Limit 0 = full detail. Otherwise the mesh is thinned to the limit with the same UVs (normals and UV
// borders weigh in, small loose parts go first). Then meshopt compression: 16-bit positions and UVs, 12-bit normals, so 4K textures and reflections stay exact.
import fs from 'node:fs'; import path from 'node:path'; import { NodeIO, Logger } from '@gltf-transform/core'; import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions'; import { quantize, reorder, prune, dedup } from '@gltf-transform/functions'; import { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer';
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready, MeshoptSimplifier.ready]); const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder }); const S = MeshoptSimplifier;
function thin(doc, limit) {
  const prims = doc.getRoot().listMeshes().flatMap((m) => m.listPrimitives()), total = prims.reduce((s, p) => s + p.getIndices().getCount() / 3, 0); if (total <= limit) return total; let sum = 0;
  for (const p of prims) {
    const idx = new Uint32Array(p.getIndices().getArray()), pos = new Float32Array(p.getAttribute('POSITION').getArray()), nor = p.getAttribute('NORMAL').getArray(), uv = p.getAttribute('TEXCOORD_0').getArray(), n = pos.length / 3, at = new Float32Array(n * 5); for (let i = 0; i < n; i++) { at.set([nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2], uv[i * 2], uv[i * 2 + 1]], i * 5); }
    const want = Math.floor((idx.length / 3) * (limit / total)) * 3; let best = idx;
    for (const [w, flags] of [[0.35, ['Prune']], [0.12, ['Prune', 'Permissive']], [0.03, ['Prune', 'Permissive']], [0, ['Prune', 'Permissive']]]) { const [r] = S.simplifyWithAttributes(idx, pos, 3, at, 5, [w, w, w, w * 3, w * 3], null, want, 0.05, flags); if (r.length < best.length) best = r; if (best.length <= want * 1.05) break; }
    if (best.length > want * 1.1) [best] = S.simplifySloppy(idx, pos, 3, null, want, 0.05);
    const map = new Int32Array(n).fill(-1); let k = 0; const ni = new Uint32Array(best.length); for (let i = 0; i < best.length; i++) { if (map[best[i]] < 0) map[best[i]] = k++; ni[i] = map[best[i]]; }
    for (const s of p.listSemantics()) { const a = p.getAttribute(s), src = a.getArray(), e = a.getElementSize(), o = new src.constructor(k * e); for (let i = 0; i < n; i++) if (map[i] >= 0) for (let c = 0; c < e; c++) o[map[i] * e + c] = src[i * e + c]; a.setArray(o); } p.getIndices().setArray(ni); sum += best.length / 3;
  } return sum;
}
for (const [raw, out, limit] of JSON.parse(process.argv[2])) {
  const doc = await io.read(raw); doc.setLogger(new Logger(Logger.Verbosity.ERROR)); const count = () => doc.getRoot().listMeshes().flatMap((m) => m.listPrimitives()).reduce((s, p) => s + p.getIndices().getCount() / 3, 0), was = count(); if (limit) thin(doc, limit); const names = doc.getRoot().listNodes().length;
  await doc.transform(reorder({ encoder: MeshoptEncoder, target: 'size' }), quantize({ quantizePosition: 16, quantizeNormal: 12, quantizeTexcoord: 16, quantizationVolume: 'mesh' })); doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  if (doc.getRoot().listNodes().length !== names) throw new Error('nodes were lost'); fs.mkdirSync(path.dirname(out), { recursive: true }); await io.write(out, doc); console.log(`${out}  ${was}${limit ? ` -> ${count()}` : ''} triangles, ${doc.getRoot().listMeshes().length} draws, ${(fs.statSync(out).size / 1048576).toFixed(2)} MB`);
}
