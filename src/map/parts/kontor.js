// The Kontor: offices of the salt works, left in a hurry. Collision comes from base/kontor.js and the layout; this is the picture. shell.js: house, furniture.js: pieces of the layout, dress.js: what lies around.
// Two floors, each with its house and its things. Only what can be seen is drawn: the things while the camera is near, the other floor not at all from inside a room (but from the stairs and from outside).
import * as THREE from 'three';
import { bench, writing } from '../salzwerk/shapes.js';
import { models } from '../salzwerk/models.js';
import { finishes, sheets, meshesOf } from './kontor/finish.js';
import { shell } from './kontor/shell.js';
import { KINDS } from './kontor/furniture.js';
import { dress } from './kontor/dress.js';
export async function build(ctx, L) {
  finishes(ctx); const k = L.buildings.kontor, SPLIT = k.upperY - 0.13, house = bench(ctx, 'kontor house'), inner = bench(ctx, 'kontor'), panes = [], scans = [models(ctx), models(ctx)], at = new THREE.Matrix4();
  const t = { p: sheets(ctx), s: writing(ctx), rnd: ctx.map.random('kontor things'), m: { at: scans[0].at, size: scans[0].size, put(id, M, o) { const y = o?.parent ? at.multiplyMatrices(o.parent, M).elements[13] : M.elements[13]; scans[y > SPLIT ? 1 : 0].put(id, M, o); return this; } } };
  const rooms = shell(ctx, L, house, t, panes);
  for (const [kind, floor, x, z, turn, w, h, d] of k.furniture) KINDS[kind](inner.at(x, floor ? k.upperY : k.floorY + 0.006, z, turn), w, h, d, t);
  dress(ctx, L, inner, t, rooms);
  const group = (name, ...list) => { const g = new THREE.Group(); g.name = name; g.add(...list); return g; }, walls = meshesOf(ctx, house, 'kontor house', SPLIT).map((l, i) => group(`kontor house ${i}`, ...l)), found = await Promise.all(scans.map((s) => s.objects())), things = meshesOf(ctx, inner, 'kontor', SPLIT).map((l, i) => group(`kontor things ${i}`, ...l, ...found[i])), print = group('kontor print', t.p.mesh(), t.s.mesh('kontor'));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(panes.flat(2), 3)); g.computeVertexNormals(); const glass = new THREE.Mesh(g, ctx.map.material('swGlass')); glass.name = 'kontor glass'; glass.renderOrder = 3; glass.matrixAutoUpdate = false;
  const [x0, x1, z0, z1] = k.footprint, FAR = ctx.mobile ? 9 : 22, well = k.slabs[1].x0 - 1.2; let near = true;
  const update = () => {
    const p = ctx.camera?.position; if (!p) return; const d = Math.hypot(Math.max(x0 - p.x, 0, p.x - x1), Math.max(z0 - p.z, 0, p.z - z1)); near = d < FAR + (near ? 1 : 0);
    // inside a room, away from the stairs: the other floor is behind the slab. Outside at ground level only the ceilings upstairs show in the windows.
    const inside = p.x > x0 && p.x < x1 && p.z > z0 && p.z < z1 && p.x < well, up = p.y > SPLIT; walls[0].visible = !(inside && up); walls[1].visible = !(inside && !up); things[0].visible = near && walls[0].visible; things[1].visible = near && walls[1].visible && (up || d < 0.01 || p.y > 2.6); print.visible = near;
  };
  return house.done({ objects: [...walls, glass, ...things, print], batches: new Map(), update });
}
