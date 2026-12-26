// The plan of the ground and its materials, made once for all outdoor parts (ground, verladestrasse, kai, kristallhof), whichever of them is built first.
import { plan } from './plan.js';
import { mask } from './mask.js';
import { outside } from './surface.js';
const made = new WeakMap();
export function open(ctx, L) { const key = ctx.map.materials; if (!made.has(key)) { const P = plan(L, ctx.map.random('salzwerk open ground')); made.set(key, { P, ...outside(ctx, ctx.mobile ? null : mask(L, P)) }); } return made.get(key); }
// Fewer draw calls on computers. Materials seen only in small things give way to a near one; what has few triangles becomes one mesh for all outdoor parts, the rest is culled in cells of 60 m; bits without shadow join a mesh that casts one.
const LIKE = { swAlu: 'galvanisedOld', swPlastic: 'swWhite', swBrass: 'swOchre', swCream: 'swWhite', swSteel: 'steel', swBlue: 'swGrey', swLampOff: 'swWhite' }, FLAT = /^(outPaint|swGlass|outYard|outStreet|swTar|swShadow)$/, size = (list) => list.reduce((s, g) => s + g.attributes.position.count / 3, 0);
export function thrift(b) {
  if (b.plain) return b; const all = new Map(), total = new Map(), put = (key, list) => all.set(key, [...(all.get(key) ?? []), ...list]), name = (key) => { const m = key.split('|')[0]; return LIKE[m] ?? m; };
  for (const [key, list] of b.batches) total.set(name(key), (total.get(name(key)) ?? 0) + size(list));
  for (const [key, list] of b.batches) { const [, i, k, cast] = key.split('|'), m = name(key), flat = FLAT.test(m); put(total.get(m) < 5000 ? `${m}|a|a|${flat ? 0 : 1}` : `${m}|c${Math.floor(i / 2)}|c${Math.floor(k / 2)}|${flat ? 0 : cast}`, list); }
  for (const [key, list] of [...all]) if (key.endsWith('|0') && !FLAT.test(key.split('|')[0]) && size(list) < 4000) { all.delete(key); put(`${key.slice(0, -1)}1`, list); } b.batches = all; return b;
}
