// node tools/assets/supply_crate.mjs <poly haven models folder>   -> public/models/equipment/supply/crate.glb
// Wooden crate with a lid of its own (node "lid") and two ammunition boxes inside (node "load"). Poly Haven, CC0: wooden_military_crate, ammo_box.
import { NodeIO, Document } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions'; import { weld, simplify, textureCompress, meshopt, flatten, join, prune, dedup, mergeDocuments, dequantize } from '@gltf-transform/functions'; import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer'; import sharp from 'sharp'; import fs from 'node:fs';
const src = process.argv[2], out = 'public/models/equipment/supply'; fs.mkdirSync(out, { recursive: true }); await MeshoptEncoder.ready; await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
const read = async (id, ratio) => { const d = await io.read(`${src}/${id}/${id}.gltf`); await d.transform(weld(), simplify({ simplifier: MeshoptSimplifier, ratio, error: 0.0015 })); return d; };
const crate = await read('wooden_military_crate', 0.22), box = await read('ammo_box', 0.5); await box.transform(flatten(), join({ keepNamed: false }), prune());
const named = (d, n) => d.getRoot().listNodes().find((x) => x.getName() === n); const load = named(box, box.getRoot().listNodes().find((n) => n.getMesh()).getName()); load.setName('load');
named(crate, 'wooden_military_crate').setName('crate'); named(crate, 'wooden_military_crate_lid').setName('lid'); const latch = crate.getRoot().listNodes().find((n) => /latch/.test(n.getName())); latch.setName('latch');
mergeDocuments(crate, box); const root = crate.getRoot(), scene = root.listScenes()[0]; for (const s of root.listScenes().slice(1)) { for (const n of s.listChildren()) scene.addChild(n); s.dispose(); }
const buffer = root.listBuffers()[0]; for (const a of root.listAccessors()) a.setBuffer(buffer); for (const b of root.listBuffers().slice(1)) b.dispose();
for (const m of root.listMaterials()) m.setName(/ammo/.test(m.getName()) ? 'nachschub_munition' : 'nachschub_kiste');
await crate.transform(dedup(), prune(), textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [1024, 1024], quality: 82 }), meshopt({ encoder: MeshoptEncoder, level: 'medium' })); await io.write(`${out}/crate.glb`, crate);
let t = 0; for (const m of root.listMeshes()) for (const p of m.listPrimitives()) t += p.getIndices().getCount() / 3; console.log(t, 'triangles', root.listNodes().map((n) => [n.getName(), n.getTranslation().map((x) => +x.toFixed(2)), !!n.getMesh()]), fs.statSync(`${out}/crate.glb`).size);
