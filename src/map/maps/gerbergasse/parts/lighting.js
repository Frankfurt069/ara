// Lamps with their fixtures: cast iron street lamps, wooden lanterns on brackets, enamel shades under the ceilings. Only the ones that still burn have a light, never with a shadow.
import { materials } from '../blockout/materials.js';
import { lighting } from '../../shared/blockout.js';
import { models } from '../dress/models.js';
import { kit } from '../dress/recipes.js';
import * as THREE from 'three';
export async function build(ctx, L) {
  materials(ctx); const M = await models(ctx), b = ctx.map.builder(), W = kit(b, new THREE.Matrix4(), M, !!ctx.mobile, 77), quiet = { shadow: false };
  if (!M.has('streetlamp')) throw new Error('the models of the Gerbergasse are missing');
  const rects = [...L.blocks.map((k) => [k.x0, k.x1, k.z0, k.z1]), ...Object.values(L.buildings).filter((h) => h.walls).map((h) => [h.footprint[0] - 0.2, h.footprint[1] + 0.2, h.footprint[2] - 0.2, h.footprint[3] + 0.2])];
  for (const l of L.lamps) {
    const on = l.intensity ? 'glow' : 'lampglass';
    if (l.kind === 'post') { const y = L.groundY(l.x, l.z), s = (l.y + 0.1 - y) / 3.87; W.model('streetlamp', l.x, y, l.z, 0.2, s, { tint: [1.25, 1.35, 1.3] }); W.lathe('lampglass', [[0, 0], [0.05, 0.02], [0.06, 0.09], [0.03, 0.15], [0, 0.16]], l.x, y + 3.36 * s, l.z, { seg: 10, ...quiet }); continue; }
    if (l.kind === 'wall') { // towards the nearest wall
      let best = [9, 0, -1]; for (const [x0, x1, z0, z1] of rects) for (const [d, nx, nz] of [[Math.abs(l.x - x0) + (l.z > z0 && l.z < z1 ? 0 : 9), 1, 0], [Math.abs(l.x - x1) + (l.z > z0 && l.z < z1 ? 0 : 9), -1, 0], [Math.abs(l.z - z0) + (l.x > x0 && l.x < x1 ? 0 : 9), 0, 1], [Math.abs(l.z - z1) + (l.x > x0 && l.x < x1 ? 0 : 9), 0, -1]]) if (d < best[0]) best = [d, nx, nz];
      const [d, nx, nz] = best, wx = l.x + nx * d, wz = l.z + nz * d, out = 0.34, x = wx - nx * out, z = wz - nz * out, y = l.y; W.cyl('castiron', [wx, y + 0.1, wz], [wx - nx * (out + 0.06), y + 0.1, wz - nz * (out + 0.06)], 0.013); W.cyl('castiron', [wx, y - 0.22, wz], [wx - nx * out * 0.85, y + 0.09, wz - nz * out * 0.85], 0.009); W.wood(wx - nx * 0.01, y - 0.28, wz - nz * 0.01, nx ? 0.025 : 0.09, 0.45, nz ? 0.025 : 0.09, { mat: 'castiron' });
      W.model('lantern', x, y - 0.45, z, nx ? Math.PI / 2 : 0, 1.05); W.cyl('castiron', [x, y + 0.04, z], [x, y + 0.1, z], 0.007); W.lathe('cheese', [[0, 0], [0.035, 0], [0.035, 0.11], [0, 0.12]], x, y - 0.4, z, { seg: 8, ...quiet }); continue; }
    W.cyl('castiron', [l.x, l.y - 0.05, l.z], [l.x, l.y + 0.45, l.z], 0.009, { seg: 6, ...quiet });
    if (l.kind === 'hanging') { W.model('lantern', l.x, l.y - 0.5, l.z, 0.4, 1.1); W.lathe(on, [[0, 0], [0.035, 0.01], [0.04, 0.07], [0, 0.11]], l.x, l.y - 0.4, l.z, { seg: 10, ...quiet }); continue; }
    W.lathe('enamel', [[0.215, -0.005], [0.22, 0], [0.205, 0.03], [0.12, 0.09], [0.055, 0.13], [0.045, 0.2], [0, 0.21]], l.x, l.y - 0.24, l.z, quiet); W.lathe('enamelin', [[0.05, 0.115], [0.115, 0.08], [0.2, 0.024], [0.213, -0.003]], l.x, l.y - 0.24, l.z, quiet); W.lathe(on, [[0, 0], [0.032, 0.012], [0.036, 0.05], [0.018, 0.1]], l.x, l.y - 0.26, l.z, { seg: 12, ...quiet });
  }
  const r = b.result(lighting(ctx, L)); M.flush(r.batches); return r;
}
