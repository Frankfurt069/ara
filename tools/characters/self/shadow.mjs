// node tools/characters/self/shadow.mjs [triangles=5200]
// Builds public/models/player/shadow.glb: the whole soldier "a" as one thin skinned mesh. Only the sun sees it (src/player/body), so it has no normals and no UVs.
// Run it again after the soldier in public/models/characters changed visibly. The bones are matched by name in the game.
import { NodeIO } from '@gltf-transform/core'; import { prune } from '@gltf-transform/functions'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder, MeshoptSimplifier as S } from 'meshoptimizer'; import fs from 'node:fs';
const root = new URL('../../../public/models/', import.meta.url).pathname, want = +(process.argv[2] ?? 5200); await S.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const base = await io.read(`${root}characters/body_a.glb`), nodes = (d) => d.getRoot().listNodes(), skinned = (d) => nodes(d).filter((n) => n.getMesh() && n.getSkin());
const skin = skinned(base)[0].getSkin(), order = new Map(skin.listJoints().map((j, i) => [j.getName(), i])), pos = [], joints = [], weights = [], index = [], seen = new Map();
// share: how many of the triangles a part may keep
const SHARE = { body_a: 0.24, uniform_a: 0.36, boots_a: 0.12, gear_a: 0.18, headgear_a: 0.1 };
for (const [file, share] of Object.entries(SHARE)) {
  const doc = file === 'body_a' ? base : await io.read(`${root}characters/${file}.glb`), first = pos.length / 3, tri = []; seen.clear();
  for (const n of skinned(doc)) {
    if (n.getName() === 'eyes' || n.getMesh().getName() === 'eyes') continue; const map = n.getSkin().listJoints().map((j) => order.get(j.getName()) ?? 0);
    for (const p of n.getMesh().listPrimitives()) {
      const P = p.getAttribute('POSITION'), J = p.getAttribute('JOINTS_0'), W = p.getAttribute('WEIGHTS_0'), to = [], a = [], b = [], c = [];
      for (let i = 0; i < P.getCount(); i++) {
        P.getElement(i, a); const key = a.map((v) => Math.round(v * 5000)).join(); let k = seen.get(key);
        if (k === undefined) { k = pos.length / 3; seen.set(key, k); J.getElement(i, b); W.getElement(i, c); pos.push(...a); joints.push(...b.map((x) => map[x])); weights.push(...c); } to.push(k);
      }
      const I = p.getIndices(); for (let i = 0; i < I.getCount(); i += 3) { const t = [0, 1, 2].map((d) => to[I.getScalar(i + d)]); if (t[0] !== t[1] && t[1] !== t[2] && t[0] !== t[2]) tri.push(...t.map((x) => x - first)); }
    }
  }
  const local = new Float32Array(pos.slice(first * 3)), goal = Math.round(want * share) * 3; let r = new Uint32Array(tri);
  for (const flags of [['Prune'], ['Prune', 'Permissive']]) { try { const [x] = S.simplify(new Uint32Array(tri), local, 3, goal, 0.08, flags); if (x.length < r.length) r = x; } catch { /* older version without this flag */ } if (r.length <= goal * 1.15) break; }
  if (r.length > goal * 1.3 && S.simplifySloppy) { const [x] = S.simplifySloppy(new Uint32Array(tri), local, 3, null, goal, 0.03); if (x.length > goal * 0.4) r = x; }
  console.log(file, tri.length / 3, '->', r.length / 3); for (const x of r) index.push(x + first);
}
const used = new Map(), P = [], J = [], W = [], I = index.map((v) => { let k = used.get(v); if (k === undefined) { k = used.size; used.set(v, k); P.push(...pos.slice(v * 3, v * 3 + 3)); J.push(...joints.slice(v * 4, v * 4 + 4)); W.push(...weights.slice(v * 4, v * 4 + 4)); } return k; });
const buffer = base.getRoot().listBuffers()[0], acc = (type, array) => base.createAccessor().setType(type).setArray(array).setBuffer(buffer);
for (const n of skinned(base).slice(1)) n.dispose(); const mesh = base.createMesh('self shadow').addPrimitive(base.createPrimitive().setIndices(acc('SCALAR', new Uint16Array(I))).setAttribute('POSITION', acc('VEC3', new Float32Array(P))).setAttribute('JOINTS_0', acc('VEC4', new Uint8Array(J))).setAttribute('WEIGHTS_0', acc('VEC4', new Float32Array(W))).setMaterial(base.createMaterial('self shadow')));
skinned(base)[0].setName('self_shadow').setMesh(mesh); await base.transform(prune()); fs.mkdirSync(`${root}player`, { recursive: true }); await io.write(`${root}player/shadow.glb`, base); console.log(I.length / 3, 'triangles', used.size, 'vertices', fs.statSync(`${root}player/shadow.glb`).size, 'bytes');
