// Stand-in conveyor bridge: deck, belt, rollers, lattice, supports, both stairs.
export function build(ctx, L) {
  const b = ctx.map.builder(), f = L.foerderbruecke, { y, x0, x1, z, width } = f, cx = (x0 + x1) / 2, len = x1 - x0;
  b.box('steel', cx, y - 0.12, z, len, 0.12, width); b.box('woodDark', cx, y + 0.1, f.beltZ, len, 0.05, f.beltWidth);
  for (let x = x0 + 0.5; x < x1; x += 0.9) b.cyl('steel', [x, y + 0.06, f.beltZ - 0.55], [x, y + 0.06, f.beltZ + 0.55], 0.05, { collide: false, seg: 12 });
  for (const r of f.railZ) {
    for (let x = x0; x < x1; x += 2) { b.cyl('rust', [x, y, r], [x, y + 1.1, r], 0.04, { collide: false, seg: 8 }); b.cyl('rust', [x, y, r], [x + 2, y + 1.1, r], 0.028, { collide: false, seg: 8 }); }
    b.box('rust', cx, y + 1.08, r, len, 0.08, 0.08, { collide: false }); b.box('rust', cx, y - 0.4, r, len, 0.3, 0.14); b.colliderBox(cx, y, r, len, 1.15, 0.08, 'metal', { only: 'move' });
  }
  for (const x of f.supports) for (const s of [z - 1.2, z + 1.2]) { b.box('rust', x, 0, s, 0.3, y - 0.12, 0.3); b.box('concrete', x, 0, s, 0.9, 0.4, 0.9, { bevel: 0.06 }); }
  f.stairs.forEach((s) => b.stairs(s)); return b.result();
}
