// The pump house: two sets that lifted brine from the well to the boiling hall, their board, a bench and the stores. Pictures: pumpenhaus/{pumps,room}.js, helpers of siedehalle/. Collision: own boxes and cylinders in the places of base/pumpenhaus.js.
import * as THREE from 'three';
import { bench as builder, writing } from '../salzwerk/shapes.js';
import { models } from '../salzwerk/models.js';
import { oneCell, lightBolts } from './siedehalle/kit.js';
import { pumpSet } from './pumpenhaus/pumps.js';
import { shell, header, board, doors, rail, bench, stock } from './pumpenhaus/room.js';

export async function build(ctx, L) {
  const h = L.buildings.pumpenhaus, b = builder(ctx, 'pumpenhaus'), m = models(ctx), text = writing(ctx), head = { x: h.pumps[0].x + 1.2, y: 3.5, r: 0.135 }; b.random = b.at(0).random; lightBolts(b);
  const solid = (x, y, z, w, tall, d, only) => b.colliderBox(x, y, z, w, tall, d, 'metal', { only }), round = (p, q, r) => { const f = new THREE.Vector3(...p), t = new THREE.Vector3(...q), d = t.clone().sub(f), l = d.length(); b.collider(new THREE.CylinderGeometry(r, r, l, 12), 'metal', { matrix: new THREE.Matrix4().compose(f.add(t).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), new THREE.Vector3(1, 1, 1)) }); };
  const glass = shell(ctx, L, b); h.pumps.forEach((p, k) => {
    pumpSet(b, b.at(p.x, h.floorY, p.z, p.rot), k, head); const { x, z } = p, y = 0.98; b.colliderBox(x + 0.1, h.floorY, z, 4.4, 0.42, 1.5, 'concrete'); solid(x + 0.05, 0.42, z, 4, 0.17, 0.95); round([x - 1.65, y, z], [x - 0.45, y, z], 0.37); round([x - 0.55, y, z], [x + 1.05, y, z], 0.18); round([x + 1.07, y, z], [x + 1.38, y, z], 0.42); round([x + 1.38, y, z], [x + 2.7, y, z], 0.17); round([x + 2.52, 0, z], [x + 2.52, y, z], 0.15); round([x + 1.95, y, z], [x + 1.95, 1.8, z], 0.12); round([x + 1.2, 1.1, z + 0.31], [x + 1.2, 3.6, z + 0.31], 0.15);
  });
  header(b, L, head); board(b, L, text, solid); doors(b, L, solid); rail(b, L); bench(b, m, L, text, solid); stock(b, m, L, text, solid);
  oneCell(b, -32, 23); return b.done({ objects: [...glass, ...await m.objects(), text.mesh('pumpenhaus')], colliders: b.colliders });
}
