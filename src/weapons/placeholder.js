// Stand-in meshes built from data.js "shape" until public/models/weapons/<id>.glb exists. Same node names as the contract.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
let mats = null;
function materials(assets) {
  if (mats) return mats; const t = (n, o) => assets?.texture?.(`textures/Metal063/${n}.webp`, o) ?? null;
  const base = { normalMap: t('normal'), roughnessMap: t('orm'), normalScale: new THREE.Vector2(0.4, 0.4) };
  mats = { metal: new THREE.MeshStandardMaterial({ ...base, color: 0x23262a, metalness: 0.85, roughness: 0.75 }), polymer: new THREE.MeshStandardMaterial({ ...base, color: 0x1b1c1a, metalness: 0, roughness: 1 }) }; return mats;
}
const box = (w, h, d, x, y, z, rx = 0, r = 0.004) => { const g = new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.2, h / 2.2, d / 2.2)); if (rx) g.rotateX(rx); g.translate(x, y, z); return g; };
const tube = (r, len, y, z) => { const g = new THREE.CylinderGeometry(r, r, len, 28, 1).toNonIndexed(); g.rotateX(Math.PI / 2); g.translate(0, y, z); return g; };
export function buildPlaceholder(def, assets) {
  const m = materials(assets), s = def.shape, n = def.nodes, root = new THREE.Group(), [bw, bh, bl] = s.body, y = n.bolt[1], front = s.pistol ? -0.13 : -bl * 0.62, metal = [], poly = [];
  const add = (name, geos, mat, at = [0, 0, 0]) => { const list = geos.filter(Boolean); if (!list.length) return; const g = mergeGeometries(list.map((q) => (q.index ? q.toNonIndexed() : q))), o = new THREE.Mesh(g, mat); o.name = name; o.position.set(...at); root.add(o); return o; };
  poly.push(box(0.03, 0.105, 0.045, 0, -0.03, 0.012, -0.28, 0.01));
  if (s.pistol) metal.push(box(bw * 0.9, 0.02, bl * 0.8, 0, 0.038, -0.05)); else {
    metal.push(box(bw, bh, bl, 0, y - 0.005, front + bl / 2, 0, 0.007), box(bw * 0.45, 0.012, bl + s.guard * 0.8, 0, y + bh / 2, front + bl / 2 - s.guard * 0.4));
    poly.push(box(bw * 0.95, bh * 0.75, s.guard, 0, y - 0.006, front - s.guard / 2, 0, 0.012), box(0.034, 0.05, s.stock, 0, y - 0.012, front + bl + s.stock / 2, 0, 0.012), box(0.036, 0.11, 0.03, 0, y - 0.03, front + bl + s.stock, 0, 0.01));
    const len = -n.muzzle[2] + front; metal.push(tube(0.0095, len, y, front - len / 2), tube(0.014, 0.05, y, n.muzzle[2] + 0.03));
  }
  metal.push(box(0.006, 0.006, 0.05, 0, 0.012, -0.045, 0, 0.002)); add('body', metal, m.metal); add('grip', poly, m.polymer);
  add('bolt', [s.pistol ? box(bw, bh, bl, 0, 0, -0.005) : box(0.012, 0.018, 0.06, bw / 2, 0, 0)], m.metal, n.bolt); add('trigger', [box(0.007, 0.024, 0.006, 0, -0.008, 0, 0.25, 0.002)], m.metal, n.trigger);
  if (s.mag) add('magazine', [box(...s.mag, 0, s.pistol ? 0 : -s.mag[1] / 2 + 0.02, 0, s.pistol ? -0.28 : 0.1, 0.005)], m.metal, n.magazine);
  const ay = n.aim[1], z0 = s.pistol ? 0.06 : front + bl * 0.55, base = y + (s.pistol ? 0.017 : bh / 2);
  if (s.scope) { const r = new THREE.CylinderGeometry(0.021, 0.021, 0.22, 32, 1, true).toNonIndexed(); r.rotateX(Math.PI / 2); r.translate(0, ay, 0); const o = add('sight', [r, box(0.014, ay - base, 0.02, 0, (ay + base) / 2 - 0.018, -0.05)], m.metal.clone(), [0, 0, z0 - 0.02]); o.material.side = THREE.DoubleSide; }
  else { const h = ay - base, zf = s.pistol ? -0.09 : front - s.guard + 0.02; add('sight', [box(0.004, h, 0.008, -0.009, base + h / 2, z0, 0, 0.001), box(0.004, h, 0.008, 0.009, base + h / 2, z0, 0, 0.001), box(0.003, h, 0.004, 0, base + h / 2, zf, 0, 0.001)], m.metal); }
  return root;
}
