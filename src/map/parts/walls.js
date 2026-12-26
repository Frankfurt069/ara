// Facades of the Salzwerk: the plain walls from base plus what makes them buildings: buttresses, cornices, rain pipes, window bars. Nothing here blocks a way or a shot.
import { build as base } from '../base/walls.js';
export function build(ctx, L) {
  const plain = base(ctx, L); if (ctx.mobile) return plain;
  const b = ctx.map.builder(), rnd = ctx.map.random('facades'), free = { collide: false }, { x0, x1, z0, z1 } = L.bounds, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  // u runs along the wall, out away from its middle line, side = the direction that is looked at
  const put = (w, mat, u, y, out, len, h, deep, o = {}) => w.axis === 'x' ? b.box(mat, u, y, w.at + out, len, h, deep, { ...free, ...o }) : b.box(mat, w.at + out, y, u, deep, h, len, { ...free, ...o });
  const clear = (w, u, half) => (w.openings ?? []).every(([a, e]) => u + half < a - 0.15 || u - half > e + 0.15);
  const pipe = (w, u, side) => { const o = side * (w.t / 2 + 0.09), at = (y) => w.axis === 'x' ? [u, y, w.at + o] : [w.at + o, y, u]; b.cyl('steel', at(w.y + 0.12), at(w.y + w.h - 0.05), 0.055, { ...free, seg: 10 }); for (let y = 0.8; y < w.h; y += 1.9) put(w, 'steel', u, w.y + y, side * (w.t / 2 + 0.05), 0.15, 0.05, 0.12, { bevel: 0 }); };
  for (const w of L.perimeter) if (w.to - w.from > 30) {
    const side = w.axis === 'x' ? Math.sign(cz - w.at) : Math.sign(cx - w.at), n = Math.round((w.to - w.from) / 5.2), face = side * w.t / 2;
    for (let i = 0; i <= n; i++) { const u = Math.min(w.to - 0.4, Math.max(w.from + 0.4, w.from + ((w.to - w.from) * i) / n)); put(w, w.mat, u, w.y, face + side * 0.08, 0.52, w.h - 0.35, 0.16, { bevel: 0 }); put(w, 'concrete', u, w.y + w.h - 0.35, face + side * 0.1, 0.62, 0.13, 0.24, { bevel: 0 }); put(w, 'concreteDark', u, w.y - 0.12, face + side * 0.11, 0.6, 0.62, 0.22, { bevel: 0 }); if (i % 3 === 1) pipe(w, u + 0.55, side); }
    put(w, w.mat, (w.from + w.to) / 2, w.y + w.h - 0.62, face + side * 0.04, w.to - w.from, 0.2, 0.08, { bevel: 0 });
  }
  for (const h of Object.values(L.buildings)) {
    const [fx0, fx1, fz0, fz1] = h.footprint; for (const w of h.walls) {
      const side = w.axis === 'x' ? Math.sign(w.at - (fz0 + fz1) / 2) : Math.sign(w.at - (fx0 + fx1) / 2), brick = /brick/.test(w.mat), face = side * w.t / 2;
      for (const [a, e, low, top, kind] of w.openings ?? []) {
        if (kind !== 'window') continue; const wide = e - a, high = top - low, cols = brick ? Math.max(3, Math.round(wide / 0.62)) : 2, rows = brick ? Math.max(2, Math.round(high / 0.75)) : 2, mat = brick ? 'steel' : 'woodDark', thick = brick ? 0.035 : 0.055;
        for (let i = 1; i < cols; i++) if (!brick || rnd() > 0.06) put(w, mat, a + (wide * i) / cols, w.y + low, 0, thick, high, 0.05, { bevel: 0 });
        for (let i = 1; i < rows; i++) put(w, mat, (a + e) / 2, w.y + low + (high * i) / rows - thick / 2, 0, wide, thick, 0.045, { bevel: 0 });
      }
      if (w.upper) continue;
      if (brick) { const n = Math.max(2, Math.round((w.to - w.from) / 4.4)); for (let i = 0; i <= n; i++) { const u = Math.min(w.to - 0.26, Math.max(w.from + 0.26, w.from + ((w.to - w.from) * i) / n)); if (clear(w, u, 0.26)) put(w, w.mat, u, w.y, face + side * 0.06, 0.5, w.h - 0.12, 0.12, { bevel: 0 }); } put(w, w.mat, (w.from + w.to) / 2, w.y + w.h - 0.5, face + side * 0.05, w.to - w.from, 0.22, 0.1, { bevel: 0 }); if (clear(w, w.from + 0.8, 0.12)) pipe(w, w.from + 0.8, side); }
    }
  }
  const more = b.result(); const batches = new Map(plain.batches); for (const [key, list] of more.batches) batches.set(key, [...(batches.get(key) ?? []), ...list]); return { ...plain, batches };
}
