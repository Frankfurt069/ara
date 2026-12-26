// Weapon in the hands of a soldier: the light model of the weapon with its hand points, never a stand-in.
import * as THREE from 'three';
import { buildWeapon } from '../weapons/attachments/index.js';
const cache = new Map(), V = THREE.Vector3;
const points = (o = {}) => ({ hand_r: new V(0, -0.045, 0.01), hand_l: new V(0, 0.018, -0.27), muzzle: new V(0, 0.05, -0.6), butt: new V(0, 0.03, 0.27), ...o });

/** The light version of the finished model, put together like the one in the hand (src/weapons/attachments). null while only a stand-in exists. */
function load(ctx, id) {
  if (!cache.has(id)) cache.set(id, buildWeapon(ctx, id, { view: 'third' }).then(async (w) => { if (w.placeholder) return null; const p = points(w.points()); if (ctx.mobile) (await import('../mobile/shapes.js')).oneMesh(w.root); return { scene: w.root, points: p }; }).catch((e) => { console.warn(`[characters] weapon ${id}`, e); return null; }).then((w) => { if (!w) cache.delete(id); return w; }));
  return cache.get(id);
}
/** Puts a weapon into c.socket and sets c.weaponPoints. The hands stay empty until the real model arrives; a failed load is tried again. */
export function equip(ctx, c, id) {
  if (c.weaponId === id) return; c.weaponId = id; const show = (o, p) => { c.socket.clear(); c.socket.add(o); c.weapon = o; c.weaponPoints = p; };
  show(new THREE.Group(), points()); const get = (n) => load(ctx, id).then((w) => { if (c.weaponId !== id) return; if (w) show(w.scene.clone(true), w.points); else if (n < 8) setTimeout(() => get(n + 1), 3000); }); get(0);
}
export const preload = (ctx, id) => load(ctx, id);
