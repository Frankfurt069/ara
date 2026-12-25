// Stand-in pumps with their risers.
export function build(ctx, L) {
  const b = ctx.map.builder(), h = L.buildings.pumpenhaus;
  for (const p of h.pumps) {
    const matrix = ctx.map.place(p);
    b.cyl('paintTeal', [-1.6, 0.95, 0], [1, 0.95, 0], 0.5, { seg: 40, matrix }); b.cyl('steel', [1, 0.95, 0], [2.2, 0.95, 0], 0.28, { seg: 32, matrix }); b.box('concrete', 0.1, 0, 0, 4.4, 0.42, 1.5, { bevel: 0.06, matrix });
    b.cyl('rust', [1.8, 0.95, 0], [1.8, h.height, 0], 0.16, { matrix }); b.cyl('paintOchre', [1.8, 2, 0], [1.8, 2.12, 0], 0.3, { matrix });
  }
  return b.result();
}
