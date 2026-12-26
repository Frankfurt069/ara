// node tools/maps/gerbergasse/models.mjs <work folder of models.py> [glb|props.color|...]   Packs the props: meshopt geometry, atlases as KTX2 for PC and small WebP for phones.
import fs from 'node:fs'; import path from 'node:path'; import sharp from 'sharp'; import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions'; import { meshopt, prune, weld } from '@gltf-transform/functions'; import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import { encode } from '../../compress/basis.mjs';
const [work, only = ''] = process.argv.slice(2), out = path.resolve(import.meta.dirname, '../../../public/maps/gerbergasse/props'); fs.mkdirSync(out, { recursive: true });
if (!only || only === 'glb') {
  await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]); const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder }), doc = await io.read(`${work}/props.raw.glb`);
  const seen = new Set(), UNUSED = /^(coffeecart|display|gate|hammer2)/; for (const n of doc.getRoot().listNodes()) if (UNUSED.test(n.getName())) n.dispose(); for (const n of doc.getRoot().listNodes()) { const [a, b] = n.getName().split('.'); n.setName(b && b.length < 3 ? `${a}.${b}` : a); if (seen.has(n.getName())) throw new Error('twice: ' + n.getName()); seen.add(n.getName()); }
  await doc.transform(prune({ keepAttributes: true }), weld(), meshopt({ encoder: MeshoptEncoder, level: 'high', quantizePosition: 14, quantizeTexcoord: 14, quantizeNormal: 10 })); await io.write(`${out}/props.glb`, doc); console.log('glb', (fs.statSync(`${out}/props.glb`).size / 1e6).toFixed(2), 'MB');
}
const x = (quality) => ({ mode: 'xubc7', quality, effort: 2, wrap: false }), HOW = { color: { srgb: true, ...x(62) }, normal: { normal: true, ...x(58) }, orm: { mode: 'etc1s', quality: 200, effort: 1, wrap: false } };
// The encoder stops at 4096 x 4096, so the large atlas becomes two pictures: its upper half `props`, its lower half `props2`. ../../../src/map/maps/gerbergasse/dress/models.js splits the triangles alike.
for (const [atlas, from, top, w, h] of [['props', 'props', 0, 4096, 2048], ['props2', 'props', 2048, 4096, 2048], ['green', 'green', 0, 2048, 2048]]) for (const map of ['color', 'normal', 'orm']) {
  if (only && only !== `${atlas}.${map}`) continue; const cut = () => sharp(`${work}/${from}.${map}.png`).extract({ left: 0, top, width: w, height: h }), k = map === 'orm' && w > 2048 ? 2 : 1, f = `${out}/${atlas}.${map}`;
  await cut().resize(w / 4, h / 4).webp({ quality: map === 'normal' ? 82 : 78, alphaQuality: 90 }).toFile(`${f}.webp`);
  const data = await cut().resize(w / k, h / k, { kernel: 'lanczos3' }).ensureAlpha().raw().toBuffer(), t = Date.now(), file = await encode({ data, width: w / k, height: h / k }, HOW[map]); fs.writeFileSync(`${f}.ktx2`, file); console.log(atlas, map, w / k, (file.length / 1e6).toFixed(2), 'MB', Math.round((Date.now() - t) / 1000), 's');
}
