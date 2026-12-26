// Pitched tile roofs of all houses. Simple version until parts/roofs.js exists.
import { materials } from '../blockout/materials.js';
import { bodyOf, gable } from '../blockout/houses.js';
export async function build(ctx, L) {
  materials(ctx); const b = ctx.map.builder();
  for (const h of Object.values(L.buildings)) for (const g of h.gables ?? []) gable(b, g, h.ridge, h.tone === 'brick' ? 'planks' : h.tone, { collide: !!h.upperY });
  L.blocks.forEach((k, i) => {
    const r = bodyOf(k, L.bounds), e = 0.25; if (k.gate) { b.box('concrete', (r.x0 + r.x1) / 2, k.h, (r.z0 + r.z1) / 2, r.x1 - r.x0 + 0.2, 0.2, r.z1 - r.z0 + 0.2, { collide: false }); return; }
    const span = r.ridge === 'x' ? r.z1 - r.z0 : r.x1 - r.x0; gable(b, { x0: r.x0 - (r.ridge === 'x' ? 0 : e), x1: r.x1 + (r.ridge === 'x' ? 0 : e), z0: r.z0 - (r.ridge === 'x' ? e : 0), z1: r.z1 + (r.ridge === 'x' ? e : 0), y: k.h, rise: Math.min(4, span * 0.42) }, r.ridge, k.mat);
    // Chimney beside the ridge
    const cx = (r.x0 + r.x1) / 2 + (r.ridge === 'x' ? (i % 2 ? 1 : -1) * (r.x1 - r.x0) * 0.24 : 0.7), cz = (r.z0 + r.z1) / 2 + (r.ridge === 'x' ? 0.7 : (i % 2 ? 1 : -1) * (r.z1 - r.z0) * 0.24), top = k.h + Math.min(4, span * 0.42); b.box('brickOld', cx, top - 1.4, cz, 0.6, 2.2, 0.6, { bevel: 0.02, collide: false }); b.box('concrete', cx, top + 0.8, cz, 0.74, 0.1, 0.74, { bevel: 0.02, collide: false });
  });
  return b.result();
}
