// Stand-in pipes on the west wall and the lamp fixtures of layout.lamps.
export function build(ctx, L) {
  const b = ctx.map.builder(), o = { collide: false };
  for (const y of [3.2, 3.6]) b.cyl('rust', [-43.55, y, -33], [-43.55, y, 33], 0.12, o);
  for (const { kind, x, y, z, dir } of L.lamps) {
    if (kind === 'post') { const g = L.groundY(x, z), [dx, dz] = dir; b.cyl('steel', [x, g, z], [x, y - 0.05, z], 0.07); b.lathe('steel', x, g, z, [[0, 0], [0.17, 0], [0.17, 0.05], [0.1, 0.1], [0.1, 1], [0.07, 1.1]], o); b.cyl('steel', [x, y - 0.08, z], [x + dx * 1.7, y + 0.1, z + dz * 1.7], 0.04, o); b.box('steel', x + dx * 1.9, y + 0.02, z + dz * 1.9, dx ? 0.7 : 0.28, 0.1, dz ? 0.7 : 0.28, { ...o, bevel: 0.04 }); }
    else { b.lathe('paintGrey', x, y - 0.1, z, [[0, 0.3], [0.06, 0.3], [0.08, 0.2], [0.26, 0.02], [0.27, 0], [0.24, 0], [0.06, 0.16], [0, 0.17]], o); b.cyl('steel', [x, y + 0.2, z], [x, kind === 'hall' ? 8.9 : y + 0.3, z], 0.015, { ...o, seg: 8 }); }
  }
  return b.result();
}
