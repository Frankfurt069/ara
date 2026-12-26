// node tools/maps/hallenbad/models.mjs <folder with the Poly Haven models>   -> public/maps/hallenbad/models/<id>.glb: one mesh per material, reduced, meshopt, small WebP pictures.
import fs from 'node:fs'; import path from 'node:path'; import sharp from 'sharp'; import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, flatten, join, weld, simplify, prune, textureCompress, meshopt, clearNodeTransform, dequantize } from '@gltf-transform/functions'; import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
// id: [triangles, edge of the pictures, only nodes that match, name of the result]
const LIST = [
  ['cement_bag', 420, 1024], ['hand_truck', 3600, 512], ['plastic_monobloc_chair_01', 1700, 512], ['metal_office_desk', 3000, 1024], ['plastic_crate_02', 900, 512], ['lifebuoy', 1500, 512], ['WetFloorSign_01', 228, 512], ['trashbag', 1300, 512], ['cardboard_box_01', 500, 1024],
  ['metal_toolbox', 2200, 512], ['industrial_pastic_container', 900, 512], ['plastic_broom', 1500, 512], ['medical_box', 1500, 512], ['korean_fire_extinguisher_01', 2400, 512], ['television_02', 1200, 512], ['wheelchair_01', 5000, 1024], ['SchoolChair_01', 1100, 512], ['wooden_ladder', 2600, 1024],
  ['bleach_bottle', 300, 512], ['wooden_bucket_01', 1500, 512], ['desk_lamp_arm_01', 1500, 512], ['bench_vice_01', 1800, 512], ['Barrel_01', 1600, 1024], ['portable_welding_cart', 6000, 1024],
  ['fern_02', 1700, 1024, /_a$/, 'fern_a'], ['fern_02', 1000, 1024, /_c$/, 'fern_b'], ['grass_medium_01', 700, 512, /mid_b/, 'grass'], ['weed_plant_02', 1300, 512, /_a_/, 'weed_a'], ['weed_plant_02', 1300, 512, /_c_/, 'weed_b'], ['nettle_plant', 1100, 1024, /tall_a/, 'nettle'], ['dry_branches_medium_01', 900, 1024, /_a$/, 'branches'],
];
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]); const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const out = path.resolve(import.meta.dirname, '../../../public/maps/hallenbad/models'); fs.mkdirSync(out, { recursive: true }); let sum = 0;
for (const [id, want, edge, only, name = id] of LIST) try {
  const doc = await io.read(`${process.argv[2]}/${id}/${id}.gltf`), root = doc.getRoot(); if (only) for (const n of root.listNodes()) if (n.getMesh() && !only.test(n.getName())) n.dispose();
  for (const a of root.listAnimations()) a.dispose(); for (const s of root.listSkins()) s.dispose(); for (const m of root.listMeshes()) for (const p of m.listPrimitives()) for (const k of p.listSemantics()) if (/JOINTS|WEIGHTS|TEXCOORD_[1-9]|COLOR|TANGENT/.test(k)) p.setAttribute(k, null);
  await doc.transform(flatten(), dedup(), prune()); for (const n of root.listNodes()) if (n.getMesh()) { if (only) n.setTranslation([0, n.getTranslation()[1], 0]); clearNodeTransform(n); } await doc.transform(join({ keepNamed: false }), weld());
  const count = () => root.listMeshes().reduce((s, m) => s + m.listPrimitives().reduce((q, p) => q + (p.getIndices()?.getCount() ?? p.getAttribute('POSITION').getCount()) / 3, 0), 0), had = count();
  if (had > want) await doc.transform(simplify({ simplifier: MeshoptSimplifier, ratio: want / had, error: only ? 0.08 : 0.04 }));
  await doc.transform(prune(), textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [edge, edge], quality: 82 }), meshopt({ encoder: MeshoptEncoder, level: 'medium' })); const f = `${out}/${name}.glb`; await io.write(f, doc); const kb = fs.statSync(f).size / 1024; sum += kb; console.log(name, had, '>', Math.round(count()), Math.round(kb), 'KB');
} catch (e) { console.log(id, 'FAILED', e.message); }
console.log(Math.round(sum / 1024 * 10) / 10, 'MB');
