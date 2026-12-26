// Roofs, dormers, chimneys, and the roofscape of the town behind the houses with the tower of the old church. What is solid comes from base/roofs.js.
import { pose } from '../../../builder.js';
import { materials } from '../blockout/materials.js';
import { build as base } from '../base/roofs.js';
import { bones } from '../arch/skeleton.js';
import { bodyOf } from '../blockout/houses.js';
import { frame, reseed, rnd } from '../arch/shapes.js';
import { roof, chimney } from '../arch/roof.js';
import { styleOf } from '../arch/styles.js';
import { JETTY } from '../arch/house.js';
import { town } from '../arch/town.js';
export async function build(ctx, L) {
  materials(ctx); const colliders = await bones(ctx, L, base), b = ctx.map.builder(), plain = !!ctx.mobile, tones = [[1, 1, 1], [1.12, 0.94, 0.86], [0.86, 0.84, 0.86], [1.05, 1.02, 0.96], [0.94, 0.86, 0.8]], walk = (p) => (p.x > L.bounds.x0 && p.x < L.bounds.x1 && p.z > L.bounds.z0 && p.z < L.bounds.z1 ? L.groundY(p.x, p.z) : 0);
  let n = 0; for (const [name, h] of Object.entries(L.buildings)) {
    reseed(900 + n); for (const g of h.gables ?? []) { const [x0, x1, z0, z1] = h.footprint, t = h.arch ? 0 : 0.2, r = { x0: x0 - t, x1: x1 + t, z0: z0 - t, z1: z1 + t }; roof(b, { ...r, y: g.y, rise: g.rise, ridge: h.ridge, seen: h.arch ? 'ns' : 'nsew', wall: name === 'gerberei' ? 'planks' : h.tone, tone: tones[(n + 1) % 5], loft: name === 'gerberei', plain, ground: h.arch ? null : walk, dormers: name === 'gasthaus' ? { side: 'e', count: 3 } : null });
      if (name !== 'gerberei' && !h.arch) { const X = h.ridge === 'x', cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; chimney(b, X ? x0 + 1.6 : cx - 0.9, g.y + g.rise * 0.45, X ? cz - 0.6 : z0 + 3.2, g.y + g.rise + 0.9, { plain, pots: 3 }); if (name === 'gasthaus') chimney(b, cx + 0.5, g.y + g.rise * 0.6, z1 - 3.4, g.y + g.rise + 0.8, { plain }); } }
    n++;
  }
  // The open drying roof of the tannery: a low roof of shingles on posts with braces.
  const dry = L.buildings.trockendach; if (dry) { const [x0, x1, z0, z1] = dry.footprint; roof(b, { x0, x1, z0, z1, y: 2.32, rise: 0.8, ridge: 'x', over: 0.3, verge: 0.25, wall: 'planks', tone: tones[2], loft: true, plain, gutters: false }); }
  L.blocks.forEach((k, i) => {
    reseed(700 + i); const r = bodyOf(k, L.bounds), st = styleOf(k, i); if (k.gate) { battlement(b, r, k, plain); return; }
    const jut = k.fach ? JETTY : 0, q = { x0: r.x0 - (k.front.includes('w') && r.x0 === k.x0 ? jut : 0), x1: r.x1 + (k.front.includes('e') && r.x1 === k.x1 ? jut : 0), z0: r.z0 - (k.front.includes('n') && r.z0 === k.z0 ? jut : 0), z1: r.z1 + (k.front.includes('s') && r.z1 === k.z1 ? jut : 0) }, X = r.ridge === 'x', span = X ? q.z1 - q.z0 : q.x1 - q.x0, rise = Math.min(4, span * 0.42), side = X ? (k.front.includes('s') ? 's' : 'n') : k.front.includes('e') ? 'e' : 'w';
    roof(b, { ...q, y: k.h, rise, ridge: r.ridge, seen: k.front, wall: k.mat, tone: tones[i % 5], fach: k.fach, plain, ground: k.mat === 'planks' ? null : walk, dormers: st.dormers && rise > 1.7 ? { side, count: st.dormers } : null, dormerStyle: { frame: st.frame } });
    if (k.mat === 'planks') return; const cx = (r.x0 + r.x1) / 2 + (X ? (i % 2 ? 1 : -1) * (r.x1 - r.x0) * 0.24 : 0.7), cz = (r.z0 + r.z1) / 2 + (X ? 0.7 : (i % 2 ? 1 : -1) * (r.z1 - r.z0) * 0.24), top = k.h + rise; chimney(b, cx, top - 1.5, cz, top + rnd(0.7, 1.1), { plain, turn: X ? 0 : Math.PI / 2, pots: 1 + (i % 3) });
  });
  town(b, plain); return b.result({ colliders });
}
/** Flat top of the closed gates: a parapet with a stone plate. */
function battlement(b, r, k, plain) { const F = frame(b, pose((r.x0 + r.x1) / 2, 0, r.z0, 0, Math.PI, 0), plain), w = r.x1 - r.x0; F.put('brickOld', 0, k.h, -0.36, w, 0.55, 0.34, { c: 0.01 }); F.put('sandstone', 0, k.h + 0.55, -0.42, w + 0.1, 0.1, 0.48, { c: 0.02, open: false }); }
