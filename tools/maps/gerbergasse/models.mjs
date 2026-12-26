// node tools/maps/gerbergasse/models.mjs <work folder of models.py> [glb|props.color|...]   Packs the props: meshopt geometry, atlases as KTX2 for PC and small WebP for phones.
import fs from 'node:fs'; import path from 'node:path'; import sharp from 'sharp'; import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions'; import { meshopt, prune, weld } from '@gltf-transform/functions'; import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import { encode } from '../../compress/basis.mjs';
const [work, only = ''] = process.argv.slice(2), out = path.resolve(import.meta.dirname, '../../../public/maps/gerbergasse/props'); fs.mkdirSync(out, { recursive: true });
if (!only) throw new Error('say glb, lo or <atlas>.<map>');
if (only === 'glb' || only === 'lo') { // lo: about a third of the triangles, for phones and for what is far away
  await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]); const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder }), small = only === 'lo', doc = await io.read(`${work}/props.raw.glb`);
  const seen = new Set(), UNUSED = /^(coffeecart|display|gate|hammer2)/; for (const n of doc.getRoot().listNodes()) if (UNUSED.test(n.getName()) || (small && /^(fern|grass|weeds|nettles|flowers|pottedplant)/.test(n.getName()))) n.dispose(); for (const n of doc.getRoot().listNodes()) { const [a, b] = n.getName().split('.'); n.setName(b && b.length < 3 ? `${a}.${b}` : a); if (seen.has(n.getName())) throw new Error('twice: ' + n.getName()); seen.add(n.getName()); }
  await doc.transform(prune({ keepAttributes: true }), weld(), ...(small ? [thin] : []), meshopt({ encoder: MeshoptEncoder, level: 'high', quantizePosition: 14, quantizeTexcoord: 14, quantizeNormal: 10 })); const file = `${out}/props${small ? '.lo' : ''}.glb`; await io.write(file, doc); console.log(only, (fs.statSync(file).size / 1e6).toFixed(2), 'MB');
}
// Fewer triangles across the seams of the picture too, as long as the place in the atlas hardly moves.
function thin(doc) {
  for (const mesh of doc.getRoot().listMeshes()) for (const p of mesh.listPrimitives()) {
    const pos = p.getAttribute('POSITION'), uv = p.getAttribute('TEXCOORD_0'), nor = p.getAttribute('NORMAL'), n = pos.getCount(), P = new Float32Array(pos.getArray()), A = new Float32Array(n * 5), e = [], idx = new Uint32Array(p.getIndices().getArray());
    for (let i = 0; i < n; i++) { uv.getElement(i, e); A[i * 5] = e[0]; A[i * 5 + 1] = e[1]; nor.getElement(i, e); A.set(e.slice(0, 3), i * 5 + 2); }
    const aim = Math.max(80, Math.floor(idx.length / 3 * 0.22)) * 3; const [out] = MeshoptSimplifier.simplifyWithAttributes(idx, P, 3, A, 5, [6, 6, 0.15, 0.15, 0.15], null, Math.min(aim, idx.length), 0.06, ['Permissive', 'Prune']); if (out.length) p.getIndices().setArray(new Uint32Array(out));
  }
}
const x = (quality) => ({ mode: 'xubc7', quality, effort: 2, wrap: false }), HOW = { color: { srgb: true, ...x(62) }, normal: { normal: true, ...x(58) }, orm: { mode: 'etc1s', quality: 200, effort: 1, wrap: false } };
// The encoder stops at 4096 x 4096, so the large atlas becomes two pictures: its upper half `props`, its lower half `props2`. ../../../src/map/maps/gerbergasse/dress/models.js splits the triangles alike.
for (const [atlas, from, top, w, h] of [['props', 'props', 0, 4096, 2048], ['props2', 'props', 2048, 4096, 2048], ['green', 'green', 0, 2048, 2048]]) for (const map of ['color', 'normal', 'orm']) {
  if (only && only !== `${atlas}.${map}`) continue; const cut = () => sharp(`${work}/${from}.${map}.png`).extract({ left: 0, top, width: w, height: h }), k = map === 'orm' && w > 2048 ? 2 : 1, f = `${out}/${atlas}.${map}`;
  await cut().resize(w / 4, h / 4).webp({ quality: map === 'normal' ? 82 : 78, alphaQuality: 90 }).toFile(`${f}.webp`);
  const data = await cut().resize(w / k, h / k, { kernel: 'lanczos3' }).ensureAlpha().raw().toBuffer(), t = Date.now(), file = await encode({ data, width: w / k, height: h / k }, HOW[map]); fs.writeFileSync(`${f}.ktx2`, file); console.log(atlas, map, w / k, (file.length / 1e6).toFixed(2), 'MB', Math.round((Date.now() - t) / 1000), 's');
}
