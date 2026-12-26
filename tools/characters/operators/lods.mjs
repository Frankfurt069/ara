// node tools/characters/operators/lods.mjs [operator ...]   WORK/raw/<operator>.glb (one mesh per part) -> WORK/pack/op_<operator>.glb (desktop: lod0, lod1, lod2) and op_<operator>_m.glb (phone: lod1, lod2).
// One mesh per material and level, named <cloth|head|gear>_lod<n>, one skin. The levels come from meshoptimizer: vertices are only left out, never moved, so weights, seams and normals stay exact.
import { mkdirSync, statSync } from 'node:fs'; import { Document, NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { dedup, quantize, reorder, weld } from '@gltf-transform/functions'; import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
const SRC = process.env.ARA_OPERATORS_SRC ?? '/tmp/claude-0/s/922367658858/scratchpad/work/operators', W = process.env.ARA_OPERATORS_WORK ?? `${SRC}/assemble/build`, OUT = `${W}/pack`;
await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready]); mkdirSync(OUT, { recursive: true }); const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
// triangles of a whole man per level and how they are shared out; what is not named takes part in `gear`
const LEVELS = { lod1: { cloth: 6100, head: 2300, eyes: 160, lashes: 0, tufts: 0, drape: 900, gear: 4300 }, lod2: { cloth: 1750, head: 420, eyes: 24, lashes: 0, tufts: 0, drape: 250, gear: 1420 },
  m1: { cloth: 2600, head: 800, eyes: 60, lashes: 0, tufts: 0, drape: 380, gear: 2050 }, m2: { cloth: 900, head: 200, eyes: 0, lashes: 0, tufts: 0, drape: 120, gear: 640 } };
const SMALL = { lod2: ['helmet_pads', 'headset_cable', 'watch', 'glove_guard'], m1: ['helmet_pads', 'watch', 'headset_cable'], m2: ['helmet_pads', 'headset_cable', 'watch', 'glove_guard', 'headset_arm'] };
const SEM = [['POSITION', 3, Float32Array], ['NORMAL', 3, Float32Array], ['TEXCOORD_0', 2, Float32Array], ['COLOR_0', 3, Float32Array], ['JOINTS_0', 4, Uint16Array], ['WEIGHTS_0', 4, Float32Array]];

function read(doc) {
  const names = [], parts = []; let skin0 = null;
  for (const node of doc.getRoot().listNodes()) {
    const mesh = node.getMesh(), skin = node.getSkin(); if (!mesh || !skin) continue; skin0 ??= skin; const [slot, label] = mesh.getName().split('~'); const map = skin.listJoints().map((j) => { const n = j.getName(); if (!names.includes(n)) names.push(n); return names.indexOf(n); });
    for (const p of mesh.listPrimitives()) {
      const n = p.getAttribute('POSITION').getCount(), a = {}; for (const [s, size, T] of SEM) { const x = p.getAttribute(s), v = new T(n * size), e = []; if (x) for (let i = 0; i < n; i++) { x.getElement(i, e); for (let k = 0; k < size; k++) v[i * size + k] = s === 'JOINTS_0' ? map[e[k]] : e[k]; } else if (s === 'COLOR_0') v.fill(1); a[s] = v; }
      const uv = a.TEXCOORD_0; let lo = 0, hi = 1; for (const x of uv) { lo = Math.min(lo, x); hi = Math.max(hi, x); } if (lo < -.01 || hi > 1.01) console.log('texture coordinates outside:', mesh.getName(), lo, hi); for (let i = 0; i < uv.length; i++) uv[i] = Math.min(1, Math.max(0, uv[i]));
      parts.push({ slot, label, n, a, index: new Uint32Array(p.getIndices().getArray()) });
    }
  }
  if (names.some((n, i) => skin0.listJoints()[i]?.getName() !== n)) throw new Error('joints differ'); return { parts, skin: skin0 };
}
/** normals 1, texture .4, occlusion .3: the outline first, then the shading, then the picture */
function less(p, want, level) {
  if (want >= p.index.length / 3) return p.index; if (want < 4) return new Uint32Array(0); const A = new Float32Array(p.n * 6); for (let i = 0; i < p.n; i++) A.set([...p.a.NORMAL.subarray(i * 3, i * 3 + 3), ...p.a.TEXCOORD_0.subarray(i * 2, i * 2 + 2), p.a.COLOR_0[i * 3]], i * 6);
  const far = /2/.test(level), k = far ? .25 : .6, w = [k, k, k, 2, 2, far ? .9 : .3], run = (flags, error) => MeshoptSimplifier.simplifyWithAttributes(p.index, p.a.POSITION, 3, A, 6, w, null, want * 3, error, flags)[0];
  let r = run(['Prune'], .2); if (r.length / 3 > want * 1.12) r = run(['Prune', 'Permissive'], 1); return r;
}
function write(out, skin, joints, parts, name, level) {
  const list = parts.map((p) => ({ p, index: p.want === undefined ? p.index : less(p, p.want, level) })).filter((x) => x.index.length); if (!list.length) return 0;
  const buffer = out.getRoot().listBuffers()[0], prim = out.createPrimitive(), total = list.reduce((s, x) => s + x.p.n, 0), index = []; let base = 0; for (const { p, index: ix } of list) { for (const i of ix) index.push(i + base); base += p.n; }
  const used = new Int32Array(total).fill(-1); let n = 0; for (const i of index) if (used[i] < 0) used[i] = n++;
  for (const [s, size, T] of SEM) { const v = new T(n * size); let at = 0; for (const { p } of list) { for (let i = 0; i < p.n; i++) { const j = used[at + i]; if (j >= 0) v.set(p.a[s].subarray(i * size, i * size + size), j * size); } at += p.n; } prim.setAttribute(s, out.createAccessor().setType({ 2: 'VEC2', 3: 'VEC3', 4: 'VEC4' }[size]).setArray(v).setBuffer(buffer)); }
  prim.setIndices(out.createAccessor().setType('SCALAR').setArray(n > 65535 ? new Uint32Array(index.map((i) => used[i])) : new Uint16Array(index.map((i) => used[i]))).setBuffer(buffer)); const slot = name.split('_')[0]; prim.setMaterial(out.getRoot().listMaterials().find((m) => m.getName() === `op${slot}`) ?? out.createMaterial(`op${slot}`));
  const node = out.createNode(name).setMesh(out.createMesh(name).addPrimitive(prim)).setSkin(skin); out.getRoot().listScenes()[0].addChild(node); return index.length / 3;
}
async function file(op, name, levels) {
  const out = await io.read(`${W}/raw/${op}.glb`), { parts, skin } = read(out); for (const n of out.getRoot().listNodes()) if (n.getMesh()) { for (const p of n.getMesh().listPrimitives()) { for (const s of [...p.listAttributes(), p.getIndices()]) s.dispose(); p.dispose(); } n.getMesh().dispose(); n.dispose(); } const report = [];
  for (const [level, shown] of levels) {
    const t = LEVELS[level], gear = parts.filter((p) => !(p.label in (t ?? {}))), rest = t ? gear.filter((p) => !SMALL[level]?.includes(p.label)) : [], all = rest.reduce((s, p) => s + (p.index.length / 3) ** .85, 0); let sum = 0, line = [];
    const same = (l) => parts.filter((q) => q.label === l).reduce((s, q) => s + q.index.length, 0);
    for (const p of parts) p.want = !t ? undefined : p.label in t ? Math.round(t[p.label] * p.index.length / same(p.label)) : rest.includes(p) ? Math.round(t.gear * (p.index.length / 3) ** .85 / all) : 0;
    for (const slot of ['cloth', 'head', 'gear']) { const n = write(out, skin, null, parts.filter((p) => p.slot === slot), `${slot}_lod${shown}`, level); sum += n; line.push(`${slot} ${Math.round(n)}`); } report.push(`lod${shown} ${Math.round(sum)} (${line.join(', ')})`);
  }
  for (const a of out.getRoot().listAccessors()) if (!a.listParents().some((x) => x.propertyType !== 'Root')) a.dispose();
  await out.transform(weld(), quantize({ quantizationVolume: 'scene', quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 14, quantizeWeight: 8, quantizeColor: 8 }), dedup({ keepUniqueNames: true }), reorder({ encoder: MeshoptEncoder }));
  out.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER }); await io.write(`${OUT}/${name}.glb`, out); console.log(name, statSync(`${OUT}/${name}.glb`).size >> 10, 'KB', report.join(' | '), 'skins', out.getRoot().listSkins().length);
}
const ask = process.argv.slice(2); for (const op of ask.length ? ask : ['leader', 'assault', 'heavy', 'scout']) { await file(op, `op_${op}`, [[null, 0], ['lod1', 1], ['lod2', 2]]); await file(op, `op_${op}_m`, [['m1', 1], ['m2', 2]]); }
