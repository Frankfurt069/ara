// The boiling hall. Brine from the pump house was boiled down in two riveted pans over gas fires, raked out, drained and carried by belt to the bridge. Shut from one shift to the next: salt in the pans, a full tub on the hoist, the log book open.
// Pictures: siedehalle/{kit,frame,pans,works}.js. Collision: that of base/ without the columns, plus boxes for what stands here.
import { build as base } from '../base/siedehalle.js';
import { bench, writing } from '../salzwerk/shapes.js';
import { models } from '../salzwerk/models.js';
import { build as frame } from './siedehalle/frame.js';
import { build as pans, heapCollider } from './siedehalle/pans.js';
import { shell, gates, drain, hoist, steam, control, conveyor, tools, stock, above } from './siedehalle/works.js';
import { oneCell, lightBolts } from './siedehalle/kit.js';

export async function build(ctx, L) {
  const h = L.buildings.siedehalle, b = bench(ctx, 'siedehalle'), m = models(ctx), text = writing(ctx), Y = h.floorY; b.random = b.at(0).random; lightBolts(b);
  const solid = (x, y, z, w, tall, d, only) => b.colliderBox(x, y, z, w, tall, d, 'metal', { only });
  const glass = [...shell(ctx, L, b), ...frame(ctx, L, b)]; pans(ctx, L, b, text); gates(b, L, solid); hoist(b, L, text); steam(b, L); control(b, m, L, text, solid); conveyor(b, L, solid); tools(b, m, L, text, solid); stock(b, m, L, text, solid); above(b, m, L, text);
  drain(b, 'x', -36, -16, -16.6, Y + 0.006); drain(b, 'z', -22.9, -17.2, -26.3, Y + 0.006);
  // collision of the columns, burners, fans, flues and salt heaps
  for (const x of h.frames.xs) for (const z of h.frames.columnZ) { b.colliderBox(x, 0, z, 0.8, 0.35, 0.8, 'concrete'); solid(x, 0.35, z, 0.29, 8.5, 0.27); }
  h.pans.forEach((p, k) => { const e = p.x - p.w / 2; b.colliderBox(e - 0.35, 0, p.z, 0.52, 1.05, 2.54, 'brick'); solid(e - 0.68, 0.15, p.z, 0.16, 0.75, 1.96); solid(e - 0.54, 0, p.z + 1.62, 0.6, 0.66, 0.6); const x = p.x + (k ? -1.3 : 1.9), z = p.z - p.d / 2 - 0.47; b.colliderBox(x, 0, z, 0.8, 0.68, 0.8, 'brick'); solid(x, 0.68, z, 0.42, 5.4, 0.42); b.collider(heapCollider(p, k), 'salt'); });
  const st = h.stairs[0], c = h.catwalks[0]; b.colliderBox((st.x + st.width / 2 + c.x1) / 2, c.y, c.rails[0][1], c.x1 - st.x - st.width / 2, 1.05, 0.05, 'metal', { only: 'move' });
  const plain = base(ctx, { ...L, buildings: { ...L.buildings, siedehalle: { ...h, frames: { ...h.frames, columnZ: [] } } } }).colliders;
  oneCell(b, -26, -20); return b.done({ objects: [...glass, ...await m.objects(), text.mesh('siedehalle')], colliders: [...plain, ...b.colliders] });
}
