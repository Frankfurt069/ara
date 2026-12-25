// Stand-in facades: perimeter and building shells straight from the wall lists.
export function build(ctx, L) {
  const b = ctx.map.builder();
  for (const w of [...L.perimeter, ...Object.values(L.buildings).flatMap((h) => h.walls)]) b.wall(w);
  for (const w of L.perimeter) if (w.to - w.from > 30) { const c = (w.from + w.to) / 2, l = w.to - w.from; if (w.axis === 'x') b.box('concrete', c, w.h, w.at, l, 0.14, w.t + 0.16); else b.box('concrete', w.at, w.h, c, w.t + 0.16, 0.14, l); }
  return b.result();
}
