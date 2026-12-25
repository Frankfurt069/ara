// Stand-in vehicles: size and collision are right, the real models replace them.
export function build(ctx, L) {
  const b = ctx.map.builder(), put = (kind, f) => L.propsOf('props_vehicles', kind).forEach((p) => f(ctx.map.place(p)));
  const wheel = (matrix, x, z, r, w = 0.28) => { b.cyl('concreteDark', [x, r, z - w / 2], [x, r, z + w / 2], r, { seg: 32, matrix, surface: 'fabric' }); b.cyl('steel', [x, r, z - w / 2 - 0.01], [x, r, z + w / 2 + 0.01], r * 0.55, { seg: 24, matrix, collide: false }); };
  put('truck', (matrix) => {
    b.box('steel', -0.1, 0.62, 0, 7.8, 0.22, 0.9, { matrix }); b.box('woodDark', -1.15, 1.02, 0, 5.7, 0.12, 2.4, { matrix, bevel: 0.01 }); b.box('paintGrey', 1.72, 1.1, 0, 0.08, 1.1, 2.4, { matrix });
    b.box('paintTeal', 2.95, 0.75, 0, 2.1, 1.15, 2.35, { matrix, bevel: 0.16 }); b.box('paintTeal', 2.75, 1.85, 0, 1.6, 0.95, 2.2, { matrix, bevel: 0.2 }); for (const x of [2.9, -1.2, -2.6]) for (const z of [-1.02, 1.02]) wheel(matrix, x, z, 0.48);
  });
  put('forklift', (matrix) => {
    b.box('paintOchre', -0.3, 0.3, 0, 1.8, 0.7, 1.15, { matrix, bevel: 0.1 }); b.box('paintOchre', -0.95, 0.95, 0, 0.55, 0.4, 1.1, { matrix, bevel: 0.12 }); for (const z of [-0.5, 0.5]) { b.box('steel', 0.65, 0.1, z * 0.7, 0.1, 2.1, 0.1, { matrix }); b.box('steel', 1.15, 0.08, z * 0.6, 1, 0.05, 0.13, { matrix, bevel: 0.01 }); b.cyl('steel', [0.45, 0.9, z], [0.1, 2.1, z], 0.03, { matrix }); b.cyl('steel', [-1, 1.2, z], [-0.9, 2.1, z], 0.03, { matrix }); }
    b.box('paintGrey', -0.4, 2.1, 0, 1.15, 0.05, 1.1, { matrix }); for (const [x, r] of [[0.35, 0.33], [-0.85, 0.27]]) for (const z of [-0.5, 0.5]) wheel(matrix, x, z, r, 0.2);
  });
  put('wagon', (matrix) => {
    b.box('steel', 0, 0.85, 0, 9, 0.28, 2.5, { matrix }); b.box('rust', 0, 1.13, 0, 8.6, 2.05, 2.6, { matrix, bevel: 0.04 }); b.box('metal', 0, 3.18, 0, 8.8, 0.14, 2.8, { matrix }); for (let x = -4; x <= 4; x += 1) for (const s of [-1, 1]) b.box('rust', x, 1.13, s * 1.33, 0.09, 2.05, 0.07, { matrix, bevel: 0.01, collide: false });
    for (const x of [-3, -1.9, 1.9, 3]) for (const z of [-0.74, 0.74]) wheel(matrix, x, z, 0.45, 0.12);
  });
  return b.result();
}
