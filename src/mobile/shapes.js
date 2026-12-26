// Plain shapes for phones: the map builder makes boxes without rounded edges and pipes with fewer sides. Collision stays the same.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Builder, pose } from '../map/builder.js';
export function plainShapes() {
  const p = Builder.prototype, { box, cyl, lathe } = p; if (!box || p.plain) return; p.plain = true;
  p.box = function (mat, x, y, z, w, h, d, o = {}) {
    const r = Math.min(o.bevel ?? 0, w / 2.1, h / 2.1, d / 2.1), plain = { ...o, bevel: 0 }; if (r < 0.08) return box.call(this, mat, x, y, z, w, h, d, plain);
    const { rotX = 0, rotY = 0, rotZ = 0, matrix, bevel, ...rest } = o, m = pose(x, y + h / 2, z, rotX, rotY, rotZ); if (matrix) m.premultiply(matrix); // sacks stay soft, with a third of the triangles
    if (rest.collide !== false) this.collider(new THREE.BoxGeometry(w, h, d), rest.surface ?? this.materials.surface(mat), { matrix: m, only: rest.only });
    return this.add(mat, new RoundedBoxGeometry(w, h, d, 1, r), { ...rest, collide: false, matrix: m });
  };
  p.cyl = function (mat, a, b, r, o = {}) { return cyl.call(this, mat, a, b, r, { ...o, seg: Math.min(o.seg ?? 20, r < 0.03 ? 5 : r < 0.12 ? 7 : 12) }); };
  p.lathe = function (mat, x, y, z, profile, o = {}) { return lathe.call(this, mat, x, y, z, profile, { ...o, seg: Math.min(o.seg ?? 32, 14) }); };
}
/** The level comes as one mesh per material and 30 m cell. Small ones are joined over all cells: fewer draw calls, hardly more triangles. */
export function joinSmall(root, limit = 1600) {
  const groups = new Map(), size = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;
  root?.traverse((o) => {
    if (!o.isMesh || !o.userData.static || !o.name.startsWith('static ') || o.children.length || !o.visible || size(o.geometry) > limit) return;
    const key = [o.material.uuid, o.castShadow, o.parent.uuid, !!o.geometry.index, Object.keys(o.geometry.attributes).sort(), o.renderOrder].join('|'); if (!groups.has(key)) groups.set(key, []); groups.get(key).push(o);
  });
  for (const list of groups.values()) {
    if (list.length < 2) continue; const g = mergeGeometries(list.map((o) => o.geometry)), first = list[0]; if (!g) continue;
    first.parent.add(Object.assign(new THREE.Mesh(g, first.material), { name: `${first.name}+${list.length - 1}`, castShadow: first.castShadow, receiveShadow: first.receiveShadow, matrixAutoUpdate: false, userData: { static: true } }));
    for (const o of list) { o.removeFromParent(); o.geometry.dispose(); }
  }
}
/** A soldier's weapon as one mesh per material: magazine, stock and sights cost no draw calls of their own. Tiny sights and lamps are left out. */
export function oneMesh(root) {
  root.updateMatrixWorld(true); const back = root.matrixWorld.clone().invert(), groups = new Map(), all = [];
  const visit = (o) => { if (!o.visible || /^(kimme|punkt|schraeg|laser|licht)(:|$)/.test(o.name)) return; if (o.isMesh && !Array.isArray(o.material)) all.push(o); for (const c of o.children) visit(c); }; visit(root);
  for (const o of all) { const g = o.geometry.clone(), key = `${o.material.uuid}|${!!g.index}|${Object.keys(g.attributes).sort()}`; for (const [n, a] of Object.entries(g.attributes)) if (a.isInterleavedBufferAttribute || !(a.array instanceof Float32Array)) { const f = new Float32Array(a.count * a.itemSize); for (let i = 0; i < a.count; i++) for (let k = 0; k < a.itemSize; k++) f[i * a.itemSize + k] = a.getComponent(i, k); g.setAttribute(n, new THREE.BufferAttribute(f, a.itemSize)); } g.applyMatrix4(o.matrixWorld.clone().premultiply(back)); if (!groups.has(key)) groups.set(key, { m: o.material, list: [] }); groups.get(key).list.push(g); }
  const made = []; for (const { m, list } of groups.values()) { const g = list.length > 1 ? mergeGeometries(list) : list[0]; if (!g) return; const x = new THREE.Mesh(g, m); x.name = 'weapon'; made.push(x); }
  root.clear(); root.add(...made);
}
