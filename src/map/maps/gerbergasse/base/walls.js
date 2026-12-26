// Outer and inner walls, closed houses, garden walls. Simple version until parts/walls.js exists; the forms are in blockout/houses.js.
import * as THREE from 'three';
import { materials } from '../blockout/materials.js';
import { bodyOf, front, dressFront, windowAt, buildWall } from '../blockout/houses.js';
const mid = (a, b) => (a + b) / 2;

export async function build(ctx, L) {
  materials(ctx); const b = ctx.map.builder(), B = L.bounds, houses = Object.values(L.buildings);
  const inside = (r, x, z) => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1, rect = ([x0, x1, z0, z1]) => ({ x0, x1, z0, z1 }), shut = [...L.blocks, ...houses.filter((h) => h.walls).map((h) => rect(h.footprint))];
  const free = (x, z) => x > B.x0 && x < B.x1 && z > B.z0 && z < B.z1 && !shut.some((r) => inside(r, x, z));

  for (const w of L.perimeter) { buildWall(b, w); if (w.mat === 'fieldstone') for (const [from, to] of gaps(w)) cap(b, w, from, to); }
  for (const h of houses) {
    const [x0, x1, z0, z1] = h.footprint; if (h.skirt) { const t = 0.5; for (const [a, c, e, f] of [[x0, x1, z0, z0], [x0, x1, z1, z1], [x0, x0, z0, z1], [x1, x1, z0, z1]]) b.box('fieldstone', mid(a, c), -0.9, mid(e, f), c - a + t, 0.915, f - e + t, { bevel: 0, collide: true }); }
    for (const w of h.walls ?? []) { const [x0, x1, z0, z1] = h.footprint, inside = (w.axis === 'x' ? mid(z0, z1) : mid(x0, x1)) > w.at ? 1 : -1; buildWall(b, w, { trim: w.mat === 'planks' ? 'timber' : 'sandstone', inside, lining: w.upper ? null : h.lining, foot: w.y ? null : 'fieldstone' }); openings(b, w, h); }
    for (const w of h.partitions ?? []) buildWall(b, w, { trim: 'timber' });
    // The house over the arch: windows above, a rounded opening below.
    if (h.arch) { const k = { ...rect(h.footprint), h: h.height, front: 'ns', floors: 2, level: 0.75 }; for (const s of ['n', 's']) { dressFront(b, { ...k, fach: false }, s, free, L.groundY, { from: 1 }); arch(b, front(k, s), h.arch); } }
  }
  L.blocks.forEach((k, i) => {
    const y = k.y ?? -0.8, r = bodyOf(k, B); b.colliderBox(mid(k.x0, k.x1), y, mid(k.z0, k.z1), k.x1 - k.x0, k.h - y, k.z1 - k.z0, 'concrete');
    b.box(k.mat, mid(r.x0, r.x1), y, mid(r.z0, r.z1), r.x1 - r.x0, k.h - y, r.z1 - r.z0, { bevel: 0, collide: false }); for (const side of k.front) dressFront(b, k, side, free, L.groundY, { seed: i });
  });
  return b.result();
}

function* gaps(w) { let cur = w.from; for (const [a, c, lo] of w.openings) { if (a - cur > 0.05) yield [cur, a]; if (lo > 0.1) yield [a, c]; cur = c; } if (w.to - cur > 0.05) yield [cur, w.to]; }
// Cover stones on a garden wall.
function cap(b, w, from, to) { const l = to - from + 0.06, c = mid(from, to), t = w.t + 0.14; b.box('sandstone', w.axis === 'x' ? c : w.at, w.y + w.h, w.axis === 'x' ? w.at : c, w.axis === 'x' ? l : t, 0.09, w.axis === 'x' ? t : l, { bevel: 0.025, collide: false }); }
// Shutters beside real openings; a storey that is only a front gets dark panes, so that nobody looks into an empty shell.
function openings(b, w, h) {
  const [x0, x1, z0, z1] = h.footprint, side = w.axis === 'x' ? (Math.abs(w.at - z0) < 0.1 ? 'n' : 's') : Math.abs(w.at - x0) < 0.1 ? 'w' : 'e', f = front({ x0: x0 - w.t / 2, x1: x1 + w.t / 2, z0: z0 - w.t / 2, z1: z1 + w.t / 2 }, side), c = w.axis === 'x' ? mid(x0, x1) : mid(z0, z1), sign = side === 's' || side === 'w' ? 1 : -1;
  for (const [a, e, lo, hi, kind] of w.openings) { if (kind !== 'window') continue; const m = f.m.clone(); windowAt(b, m, sign * (mid(a, e) - c), w.y + lo, e - a, hi - lo, { pane: w.facade ? 'pane' : null, sill: false, shutters: w.mat === 'brick' ? null : w.mat === 'planks' ? 'timber' : 'shutter' }); }
}
function arch(b, f, { y, rise }) {
  const w = f.width / 2, s = new THREE.Shape(); s.moveTo(-w, y + 0.02); s.lineTo(w, y + 0.02); s.lineTo(w, y - rise); s.absellipse(0, y - rise, w, rise - 0.1, 0, Math.PI, false); s.lineTo(-w, y + 0.02);
  b.add('fieldstone', new THREE.ExtrudeGeometry(s, { depth: 0.45, bevelEnabled: false, curveSegments: 20 }), { matrix: f.m.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, -0.4)), collide: false });
}
