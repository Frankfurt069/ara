// Upper floors, stairs, railings, posts. Simple version until parts/floors.js exists.
import { materials } from '../blockout/materials.js';
import { floors } from '../../shared/blockout.js';
export async function build(ctx, L) {
  materials(ctx); const r = floors(ctx, L), b = ctx.map.builder();
  for (const h of Object.values(L.buildings)) for (const [x, z, y0, y1] of h.posts ?? []) b.box('timber', x, y0, z, 0.18, y1 - y0, 0.18, { bevel: 0.015 });
  // Beams under the open ceilings.
  for (const h of Object.values(L.buildings)) if (h.floorY != null) for (const s of h.slabs) { const y = (s.y ?? h.upperY) - (s.t ?? 0.3); if (s.t || s.x1 - s.x0 < 3) continue; for (let x = s.x0 + 0.6; x < s.x1; x += 1.2) b.box('timber', x, y - 0.16, (s.z0 + s.z1) / 2, 0.14, 0.16, s.z1 - s.z0, { bevel: 0, collide: false }); }
  const own = b.result(); for (const [k, v] of own.batches) r.batches.set(k, [...(r.batches.get(k) ?? []), ...v]); return { ...r, colliders: [...r.colliders, ...own.colliders] };
}
