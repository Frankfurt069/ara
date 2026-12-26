// Lamps with their fixtures: only the ones that still burn have a light, never with a shadow. Simple version until parts/lighting.js exists.
import { materials } from '../blockout/materials.js';
import { lighting } from '../../shared/blockout.js';
export async function build(ctx, L) {
  materials(ctx); const b = ctx.map.builder(), o = { collide: false, bevel: 0.01 };
  for (const l of L.lamps) {
    const on = l.intensity ? 'glow' : 'pane';
    if (l.kind === 'post') { b.cyl('steel', [l.x, L.groundY(l.x, l.z), l.z], [l.x, l.y - 0.5, l.z], 0.055, { collide: false }); b.cyl('steel', [l.x, L.groundY(l.x, l.z), l.z], [l.x, L.groundY(l.x, l.z) + 0.6, l.z], 0.1, { collide: false }); }
    if (l.kind === 'hanging' || l.kind === 'ceiling') b.cyl('steel', [l.x, l.y - 0.05, l.z], [l.x, l.y + 0.45, l.z], 0.012, { collide: false, seg: 6, shadow: false });
    if (l.kind === 'ceiling') { b.lathe('steel', l.x, l.y - 0.24, l.z, [[0.2, 0], [0.19, 0.02], [0.06, 0.15], [0.04, 0.22]], { collide: false, shadow: false }); b.lathe(on, l.x, l.y - 0.26, l.z, [[0, 0], [0.05, 0.02], [0.05, 0.1]], { collide: false, seg: 12, shadow: false }); }
    else { b.box(on, l.x, l.y - 0.46, l.z, 0.2, 0.34, 0.2, { ...o, shadow: false }); b.box('steel', l.x, l.y - 0.12, l.z, 0.32, 0.1, 0.32, o); b.box('steel', l.x, l.y - 0.5, l.z, 0.26, 0.04, 0.26, o); for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.box('steel', l.x + i * 0.11, l.y - 0.48, l.z + j * 0.11, 0.02, 0.38, 0.02, { ...o, bevel: 0, shadow: false }); }
  }
  return b.result(lighting(ctx, L));
}
