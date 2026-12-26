// A whole map as plain blocks, straight from its layout. Every new map starts with it: base/<part>.js names one of these functions, and a finished
// parts/<part>.js replaces it. Collision comes from here as well, so a part may give back colliders: 'base' and draw only the picture.
import * as THREE from 'three';
import { heightOf } from './data.js';
const mid = (a, b) => (a + b) / 2;

/** Floors: one slab per area of layout.ground, ramps included, and the floors of the buildings. */
export function ground(ctx, L) {
  const b = ctx.map.builder(), deep = L.bottom - 0.6;
  for (const a of L.ground.areas) {
    const h = Math.max(a.y, a.y2 ?? a.y) - deep, g = new THREE.BoxGeometry(a.x1 - a.x0, h, a.z1 - a.z0).translate(mid(a.x0, a.x1), deep + h / 2, mid(a.z0, a.z1)), p = g.attributes.position;
    if (a.y2 != null) { for (let i = 0; i < p.count; i++) if (p.getY(i) > deep + 0.01) p.setY(i, heightOf(a, p.getX(i), p.getZ(i))); g.computeVertexNormals(); }
    b.add(a.mat, g);
  }
  for (const h of Object.values(L.buildings)) if (h.floorY != null) { const [x0, x1, z0, z1] = h.footprint; b.box(h.floorMat, mid(x0, x1), deep, mid(z0, z1), x1 - x0 - 0.3, h.floorY - deep, z1 - z0 - 0.3, { bevel: 0 }); }
  return b.result();
}

/** Outer walls, inner walls and the houses nobody can enter. */
export function walls(ctx, L) {
  const b = ctx.map.builder(); for (const w of [...L.perimeter, ...Object.values(L.buildings).flatMap((h) => [...(h.walls ?? []), ...(h.partitions ?? [])])]) b.wall(w);
  for (const k of L.blocks) { const y = k.y ?? -0.2; b.box(k.mat, mid(k.x0, k.x1), y, mid(k.z0, k.z1), k.x1 - k.x0, k.h - y, k.z1 - k.z0, { bevel: 0.03 }); if (k.top !== false) b.box('concrete', mid(k.x0, k.x1), k.h, mid(k.z0, k.z1), k.x1 - k.x0 + 0.3, 0.2, k.z1 - k.z0 + 0.3); }
  return b.result();
}

/** Upper floors, stairs, railings. */
export function floors(ctx, L) {
  const b = ctx.map.builder();
  for (const h of Object.values(L.buildings)) {
    for (const s of h.slabs ?? []) { const t = s.t ?? 0.3; b.box(s.mat ?? 'woodDark', mid(s.x0, s.x1), (s.y ?? h.upperY) - t, mid(s.z0, s.z1), s.x1 - s.x0, t, s.z1 - s.z0, { bevel: 0.01 }); }
    for (const s of h.stairs ?? []) b.stairs(s); for (const [axis, at, from, to, y] of h.rails ?? []) b.railing('steel', axis, at, from, to, y);
  }
  return b.result();
}

/** Flat roofs: buildings.*.roofs = [{ x0, x1, z0, z1, y, mat, t }]. */
export function roofs(ctx, L) {
  const b = ctx.map.builder(); for (const h of Object.values(L.buildings)) for (const r of h.roofs ?? []) b.box(r.mat ?? 'concrete', mid(r.x0, r.x1), r.y, mid(r.z0, r.z1), r.x1 - r.x0, r.t ?? 0.3, r.z1 - r.z0);
  return b.result();
}

const MATS = { fabric: 'dirt' };
/** Every prop as a block of its size. layout.kinds[kind] = [length, height, depth, material]; round: true makes a cylinder. */
export function props(ctx, L) {
  const b = ctx.map.builder();
  for (const p of L.props) { const [w, h, d, mat = 'concrete', shape] = L.kinds[p.kind], s = p.size ?? 1, y = L.groundY(p.x, p.z) + (p.y ?? 0), m = p.mat ?? MATS[mat] ?? mat; if (shape === 'round') b.cyl(m, [p.x, y, p.z], [p.x, y + h * s, p.z], w * s / 2, { seg: 28 }); else b.box(m, p.x, y, p.z, w * s, h * s, d * s, { rotY: p.rot, bevel: 0.04 }); }
  return b.result();
}

/** Plain point lights at layout.lamps; no shadows. */
export function lighting(ctx, L) {
  return { objects: L.lamps.filter((l) => l.intensity).map((l) => { const p = new THREE.PointLight(l.color ?? 0xffd9a8, l.intensity, l.range ?? 22, 2); p.position.set(l.x, l.y - 0.2, l.z); p.name = `lamp ${l.x},${l.z}`; return p; }) };
}
