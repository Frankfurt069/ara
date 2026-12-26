// Stand-in roofs and the skyline outside the walls.
export function build(ctx, L) {
  const b = ctx.map.builder(), rnd = ctx.map.random('roofs'), { siedehalle: s, kontor: k, pumpenhaus: p } = L.buildings, r = s.roof;
  for (let i = 0; i < r.count; i++) if (!r.open.includes(i)) b.box('metal', (r.x0 + r.x1) / 2, r.y, r.z0 + (i + 0.5) * r.strip, r.x1 - r.x0, 0.08, r.strip, { rotX: rnd(-0.02, 0.02) });
  // Gable infill between the 9 m walls and the raised roof.
  for (const x of [s.footprint[0], s.footprint[1]]) b.box('metal', x, s.height, (s.footprint[2] + s.footprint[3]) / 2, 0.12, r.y - s.height, s.footprint[3] - s.footprint[2], { bevel: 0.01 });
  for (const [h, o] of [[k, 0.5], [p, 0.4]]) { const [x0, x1, z0, z1] = h.footprint, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0 + 2 * o, d = z1 - z0 + 2 * o; const sharp = { bevel: 0 }; /* one body: a groove between slab and parapet is thinner than a pixel from the yard */ b.box('concrete', cx, h.height, cz, w, 0.25, d, sharp); for (const q of [-1, 1]) { b.box('concrete', cx, h.height + 0.25, cz + q * (d / 2 - 0.13), w, 0.4, 0.26, sharp); b.box('concrete', cx + q * (w / 2 - 0.13), h.height + 0.25, cz, 0.26, 0.4, d - 0.52, sharp); } }
  const c = L.outside.chimney; b.lathe('brickOld', c.x, L.outside.apron.y, c.z, [[2.4, 0], [1.6, c.h - 1], [1.8, c.h - 0.6], [1.8, c.h + 0.4], [1.4, c.h + 0.4]], { collide: false });
  for (const o of L.outside.blocks) { b.box(o.mat, o.x, L.outside.apron.y, o.z, o.w, o.h, o.d, { collide: false }); b.box('concreteDark', o.x, o.h - 0.4, o.z, o.w + 0.8, 0.5, o.d + 0.8, { collide: false }); }
  return b.result();
}
