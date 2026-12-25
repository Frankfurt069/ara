// Stand-in interior of the Siedehalle: columns, trusses, pans, catwalk, stairs.
export function build(ctx, L) {
  const b = ctx.map.builder(), h = L.buildings.siedehalle, { xs, columnZ, trussY: [lo, hi], z0, z1 } = h.frames, cz = (z0 + z1) / 2, len = z1 - z0 - 0.4;
  for (const x of xs) {
    for (const z of columnZ) { b.box('rust', x, 0, z, 0.1, lo, 0.36, { bevel: 0.008 }); for (const s of [-1, 1]) b.box('rust', x, 0, z + s * 0.19, 0.34, lo, 0.03, { bevel: 0.008 }); b.box('concrete', x, 0, z, 0.8, 0.35, 0.8, { bevel: 0.05 }); }
    b.box('rust', x, lo - 0.1, cz, 0.2, 0.2, len, { collide: false, bevel: 0.01 }); b.box('rust', x, hi - 0.1, cz, 0.2, 0.2, len, { collide: false, bevel: 0.01 });
    const n = 9, s = len / n; for (let i = 0; i < n; i++) { const a = cz - len / 2 + i * s; b.cyl('rust', [x, lo, a], [x, hi, a + s / 2], 0.045, { collide: false, seg: 10 }); b.cyl('rust', [x, hi, a + s / 2], [x, lo, a + s], 0.045, { collide: false, seg: 10 }); }
  }
  for (const p of h.pans) {
    b.box('rust', p.x, p.y, p.z, p.w, 0.1, p.d); for (const s of [-1, 1]) { b.box('rust', p.x, p.y, p.z + s * p.d / 2, p.w + 0.1, p.rim, 0.08); b.box('rust', p.x + s * p.w / 2, p.y, p.z, 0.08, p.rim, p.d); }
    b.box('salt', p.x, p.y + 0.1, p.z, p.w - 0.2, 0.35, p.d - 0.2, { bevel: 0.1 }); for (const dx of [-3, 0, 3]) b.box('brickOld', p.x + dx, 0, p.z, 0.6, p.y, p.d - 0.4);
  }
  for (const c of h.catwalks) {
    b.box('steel', (c.x0 + c.x1) / 2, c.y - 0.1, (c.z0 + c.z1) / 2, c.x1 - c.x0, 0.1, c.z1 - c.z0); for (const [axis, at, from, to] of c.rails) b.railing('steel', axis, at, from, to, c.y);
    for (const x of xs) b.cyl('steel', [x, 0, c.z1 - 0.15], [x, c.y - 0.1, c.z1 - 0.15], 0.07);
  }
  h.stairs.forEach((s) => b.stairs(s)); return b.result();
}
