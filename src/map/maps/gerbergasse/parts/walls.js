// All walls of the quarter at final quality. What is solid comes from base/walls.js, the picture from arch/.
import { materials } from '../blockout/materials.js';
import { build as base } from '../base/walls.js';
import { bones } from '../arch/skeleton.js';
import { closedHouse } from '../arch/house.js';
import { openHouse, archHouse } from '../arch/rooms.js';
import { gardenWall } from '../arch/garden.js';
import { nameBoards } from '../arch/signs.js';

export async function build(ctx, L) {
  materials(ctx); const colliders = await bones(ctx, L, base), b = ctx.map.builder(), B = L.bounds, houses = Object.entries(L.buildings), plain = !!ctx.mobile;
  const inside = (r, x, z) => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1, rect = ([x0, x1, z0, z1]) => ({ x0: x0 - 0.2, x1: x1 + 0.2, z0: z0 - 0.2, z1: z1 + 0.2 }), shut = [...L.blocks, ...houses.filter(([, h]) => h.walls).map(([, h]) => rect(h.footprint))];
  const at = { b, L, plain, signs: [], free: (x, z) => x > B.x0 && x < B.x1 && z > B.z0 && z < B.z1 && !shut.some((r) => inside(r, x, z)) };
  L.blocks.forEach((k, i) => closedHouse(at, k, i)); for (const [name, h] of houses) if (h.walls) openHouse(at, name, h); else if (h.arch) archHouse(at, h);
  for (const [i, w] of L.perimeter.entries()) gardenWall(at, w, i);
  const objects = await nameBoards(ctx, at.signs, L); return b.result({ colliders, objects });
}
