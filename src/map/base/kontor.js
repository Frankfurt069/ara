// Stand-in interior of the Kontor: partitions, upper floor, stairs, balcony, desks.
export function build(ctx, L) {
  const b = ctx.map.builder(), k = L.buildings.kontor, T = 0.3; k.partitions.forEach((w) => b.wall(w)); k.stairs.forEach((s) => b.stairs(s));
  for (const s of k.slabs) b.box('woodDark', (s.x0 + s.x1) / 2, k.upperY - T, (s.z0 + s.z1) / 2, s.x1 - s.x0, T, s.z1 - s.z0, { bevel: 0.01 });
  const [open, last] = k.slabs; b.railing('steel', 'z', open.x1, open.z0, last.z0, k.upperY); b.railing('steel', 'x', last.z0, 34.7, last.x1, k.upperY); b.railing('steel', 'x', last.z0, last.x0, 32.5, k.upperY, { step: 0.7 });
  const c = k.balcony; b.box('concrete', (c.x0 + c.x1) / 2, c.y - 0.2, (c.z0 + c.z1) / 2, c.x1 - c.x0, 0.2, c.z1 - c.z0); b.railing('steel', 'z', c.x0, c.z0, c.z1, c.y); for (const z of [c.z0, c.z1]) b.railing('steel', 'x', z, c.x0, c.x1, c.y);
  for (const [x, y, z, r] of k.desks) { b.box('wood', x, y + 0.72, z, 1.8, 0.05, 0.85, { rotY: r }); b.box('woodDark', x, y, z, 1.6, 0.72, 0.7, { rotY: r }); }
  return b.result();
}
