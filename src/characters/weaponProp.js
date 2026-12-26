// Weapon in the hands of a soldier: the light model of the weapon with its hand points, else a plain stand-in.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { buildWeapon } from '../weapons/attachments/index.js';
const cache = new Map(), V = THREE.Vector3;
let standInMesh = null;
const points = (o = {}) => ({ hand_r: new V(0, -0.045, 0.01), hand_l: new V(0, 0.018, -0.27), muzzle: new V(0, 0.05, -0.6), butt: new V(0, 0.03, 0.27), ...o });

function standIn() {
  if (standInMesh) return standInMesh.clone();
  const box = (x, y, z, px, py, pz, rx = 0) => new RoundedBoxGeometry(x, y, z, 2, 0.006).rotateX(rx).translate(px, py, pz), tube = (r, l, y, z) => { const g = new THREE.CylinderGeometry(r, r, l, 14).rotateX(Math.PI / 2).translate(0, y, z).toNonIndexed(); return g; };
  const g = mergeGeometries([box(0.044, 0.07, 0.22, 0, 0.045, -0.06), box(0.05, 0.052, 0.25, 0, 0.05, -0.29), box(0.034, 0.10, 0.042, 0, -0.045, 0.02, -0.3), box(0.026, 0.17, 0.058, 0, -0.06, -0.105, 0.16), box(0.034, 0.04, 0.13, 0, 0.045, 0.11), box(0.04, 0.115, 0.05, 0, 0.02, 0.215), box(0.036, 0.05, 0.075, 0, 0.102, -0.07), tube(0.011, 0.26, 0.055, -0.52), tube(0.016, 0.07, 0.055, -0.64)].map((x) => (x.index ? x.toNonIndexed() : x)));
  standInMesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x24262a, roughness: 0.46, metalness: 0.55 })); standInMesh.castShadow = true; return standInMesh.clone();
}
/** The light version of the finished model, put together like the one in the hand (src/weapons/attachments). null while only a stand-in exists. */
function load(ctx, id) {
  if (!cache.has(id)) cache.set(id, buildWeapon(ctx, id, { view: 'third' }).then(async (w) => { if (w.placeholder) return null; const p = points(w.points()); if (ctx.mobile) (await import('../mobile/shapes.js')).oneMesh(w.root); return { scene: w.root, points: p }; }).catch((e) => { console.warn(`[characters] weapon ${id}`, e); return null; }));
  return cache.get(id);
}
/** Puts a weapon into c.socket and sets c.weaponPoints. Shows the stand-in until (or unless) the real model arrives. */
export function equip(ctx, c, id) {
  if (c.weaponId === id) return; c.weaponId = id; const show = (o, p) => { c.socket.clear(); c.socket.add(o); c.weapon = o; c.weaponPoints = p; };
  show(ctx.mobile ? new THREE.Group() : standIn(), points()); load(ctx, id).then((w) => { if (c.weaponId !== id) return; if (w) show(w.scene.clone(true), w.points); else if (ctx.mobile) show(standIn(), points()); }); // phones: the stand-in would need a shader of its own in the middle of a match
}
export const preload = (ctx, id) => load(ctx, id);
