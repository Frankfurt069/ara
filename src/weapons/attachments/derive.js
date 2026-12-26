// Short and long barrels and large magazines, made at run time from the weapon's own finished parts (std_barrel, std_magazine): the plain middle
// section is stretched or shortened, the ends keep their shape. Same mesh, textures and finishes as the weapon, no download. All numbers in metres.
//   BARREL[gun]    kurz, lang: change of length; from, to: section that changes, measured from the seat of the barrel towards the muzzle (default: all but both ends)
//                lang_from: another start of the section for one of the two
//   MAGAZINE[gun]  add: how much longer; foot: height of the floor plate that keeps its shape; top: where the section ends below the socket; axis 'z' for tubes and flat magazines
import * as THREE from 'three';
const BARREL = {
  falk7: { kurz: -0.05, lang: 0.075 }, wespe9: { kurz: -0.018, lang: 0.06 }, brecher12: { kurz: -0.016, lang: 0.085 }, lanze338: { kurz: -0.19, lang: 0.09 }, amboss6: { kurz: -0.085, lang: 0.09 },
  dorn45: { lang: 0.022, from: -0.012, to: 0.002 }, keiler762: { kurz: -0.094, lang: 0.085, to: 0.305, lang_from: 0.247 }, natter57: { kurz: -0.024, lang: 0.075 }, marder308: { kurz: -0.075, lang: 0.09 }, hammer44: { kurz: -0.05, lang: 0.05 },
};
const MAGAZINE = {
  falk7: { add: 0.046, foot: 0.022, top: 0.02 }, wespe9: { add: 0.05, foot: 0.016, top: 0.02 }, brecher12: { add: 0.04, axis: 'z', from: -0.004, to: 0.001 }, lanze338: { add: 0.036, foot: 0.014, top: 0.028 }, amboss6: { add: 0.034, foot: 0.012, top: 0.018 },
  dorn45: { add: 0.03, foot: 0.011, top: 0.02, slope: -0.21 }, keiler762: { add: 0.045, foot: 0.02, top: 0.03 }, natter57: { add: 0.036, axis: 'z', from: 0.0, to: 0.0 }, marder308: { add: 0.05, foot: 0.016, top: 0.028 },
};
const NODE = { kurz: 'std_barrel', lang: 'std_barrel', gross: 'std_magazine' }, cache = new Map(), m = new THREE.Matrix4(), inv = new THREE.Matrix4(), v = new THREE.Vector3();
export const derives = (weapon, a) => !weapon.placeholder && weapon.view !== 'third' && !!NODE[a] && !!weapon.by[NODE[a]]?.children.length && (a === 'gross' ? !!MAGAZINE[weapon.id] : BARREL[weapon.id]?.[a] !== undefined);
/** Plain float copies of position and tangent frame in the space of the standard part, so that the vertices can be moved. */
function flatten(mesh, to) {
  const g = new THREE.BufferGeometry(), src = mesh.geometry, p = src.attributes.position, out = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(to).toArray(out, i * 3); }
  for (const n in src.attributes) if (n !== 'position') g.setAttribute(n, src.attributes[n]); g.setAttribute('position', new THREE.BufferAttribute(out, 3)); g.setIndex(src.index); return g;
}
const smooth = (t) => Math.min(1, Math.max(0, t));
function bend(geos, kind, id, node) {
  const box = new THREE.Box3(); for (const g of geos) box.union(new THREE.Box3().setFromBufferAttribute(g.attributes.position));
  if (kind !== 'gross') { // along the bore; -z is the muzzle
    const B = BARREL[id], d = B[kind], from = B[kind + '_from'] ?? B.from ?? 0.012, to = B.to ?? -box.min.z - node.tip - 0.012; for (const g of geos) { const a = g.attributes.position; for (let i = 0; i < a.count; i++) a.setZ(i, a.getZ(i) - d * smooth((-a.getZ(i) - from) / (to - from))); } return;
  }
  const M = MAGAZINE[id]; if (M.axis === 'z') { for (const g of geos) { const a = g.attributes.position; for (let i = 0; i < a.count; i++) if (id === 'natter57') a.setZ(i, a.getZ(i) + M.add * smooth((a.getZ(i) - box.min.z - 0.05) / (box.max.z - box.min.z - 0.1))); else a.setZ(i, a.getZ(i) - M.add * smooth((-a.getZ(i) - M.from) / (M.to - M.from))); } return; }
  // Direction of the lower part: middle line of the magazine between two heights.
  const lo = box.min.y + M.foot, hi = -M.top, mid = (y) => { let a = 1, b = -1; for (const g of geos) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) if (Math.abs(p.getY(i) - y) < 0.012) { a = Math.min(a, p.getZ(i)); b = Math.max(b, p.getZ(i)); } } return (a + b) / 2; }, h = Math.min(0.05, (hi - lo) * 0.6), slope = M.slope ?? (mid(lo + 0.012 + h) - mid(lo + 0.012)) / h;
  const dy = M.add / Math.hypot(1, slope), dz = dy * slope; for (const g of geos) { const a = g.attributes.position; for (let i = 0; i < a.count; i++) { const k = smooth((hi - a.getY(i)) / (hi - lo)); a.setY(i, a.getY(i) - dy * k); a.setZ(i, a.getZ(i) - dz * k); } }
}
/** Group in the frame of the socket, which lies where the standard part has its pivot. */
export function derive(weapon, a) {
  const std = weapon.by[NODE[a]], meshes = [], key = `${weapon.id}|${a}`, o = new THREE.Group(); std.updateWorldMatrix(true, true); inv.copy(std.matrixWorld).invert(); std.traverse((x) => { if (x.isMesh) meshes.push(x); });
  const seat = a === 'gross' ? null : { neck: weapon.baseOf('sock_muzzle').sub(weapon.place(std).pos), end: weapon.baseOf('muzzle').sub(weapon.place(std).pos) };
  if (!cache.has(key)) { const geos = meshes.map((x) => flatten(x, m.multiplyMatrices(inv, x.matrixWorld))), tip = seat ? Math.max(0, -seat.neck.z - 0) : 0, back = new THREE.Box3(); for (const g of geos) back.union(new THREE.Box3().setFromBufferAttribute(g.attributes.position)); bend(geos, a, weapon.id, { tip: Math.max(0.004, -back.min.z - tip) }); for (const g of geos) { g.computeBoundingBox(); g.computeBoundingSphere(); } cache.set(key, geos); }
  cache.get(key).forEach((g, i) => { const n = new THREE.Mesh(g, meshes[i].material); n.name = `housing_${i}`; Object.assign(n.userData, { material: meshes[i].userData.material }); n.renderOrder = meshes[i].renderOrder; o.add(n); });
  if (seat) for (const [n, p] of [['sock_muzzle', seat.neck], ['muzzle', seat.end]]) { const e = new THREE.Object3D(); e.name = n; e.position.copy(p); e.position.z -= BARREL[weapon.id][a]; o.add(e); } return o;
}
