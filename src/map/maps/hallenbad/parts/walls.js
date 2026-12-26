// Walls with their finish: a concrete core and on each side what the room behind it had, tiles, plinths, oil paint, or nothing at all in the plant corridor.
// Doors have steel frames with hinges and thresholds; the leaves were taken out by the builders to get their barrows through.
import { bench, wallsOf, cut, mid } from '../shapes.js';
const TILE = 0.014, COAT = 0.006;
// room: [from, to, material, thickness], heights from the floor of the room. No entry: bare core.
const ROOMS = {
  Schwimmhalle: [[0, 0.15, 'tileTeal', TILE + 0.004], [0.15, 1.95, 'tileWhite', TILE], [1.95, 2.1, 'tileTeal', TILE + 0.004], [2.1, 9, 'tileWhite', TILE]],
  Umkleiden: [[0, 0.15, 'tileTeal', TILE + 0.004], [0.15, 2.1, 'tileWhite', TILE], [2.1, 9, 'hbPaint', COAT]],
  Duschen: [[0, 9, 'tileTeal', TILE]], Kassenhalle: [[0, 0.3, 'tileBrown', TILE + 0.004], [0.3, 9, 'hbPaint', COAT]], Galerie: [[0, 0.1, 'hbRubber', 0.012], [0.1, 9, 'hbDado', COAT]],
  Aufsicht: [[0, 1.5, 'tileWhite', TILE], [1.5, 1.65, 'tileTeal', TILE + 0.004], [1.65, 9, 'hbPaint', COAT]],
};
const BREAKS = { x: [-13, -9.6, -9.2, 0, 9.2, 9.6, 13, 16.1], z: [-8, -7.9, -0.7, 0.4, 8] };

export function build(ctx, L) {
  const b = bench(ctx), h = L.buildings.halle, [fx0, fx1, fz0, fz1] = h.footprint;
  for (const w of wallsOf(L)) {
    const { axis, at, from, to, y, t } = w, top = y + w.h, screen = w.t < 0.2 && w.h < 2.5;
    if (screen) { cap(b, w); continue; }
    const thinTeal = w.mat === 'tileTeal'; cut(w, from, to, y, top, (a, c, lo, hi) => b.along(axis, thinTeal ? 'tileTeal' : 'hbForm', a, c, lo, hi, at - t / 2, at + t / 2));
    const stops = [from, ...BREAKS[axis].filter((s) => s > from + 0.02 && s < to - 0.02), to];
    for (const s of [-1, 1]) for (let i = 0; i + 1 < stops.length; i++) {
      const c = mid(stops[i], stops[i + 1]), out = at + s * (t / 2 + 0.3), x = axis === 'x' ? c : out, z = axis === 'x' ? out : c; if (x < fx0 || x > fx1 || z < fz0 || z > fz1) continue; // outside: bare concrete
      const floor = y >= h.upperY - 0.01 ? h.upperY : 0, room = L.zoneAt(x, z, Math.max(y, floor) + 0.5), upstairs = floor > 0, bands = (room === 'Schwimmhalle' && (upstairs || y > 3)) || (upstairs && room !== 'Galerie') ? [[0, 9, 'hbPaint', COAT]] : ROOMS[room]; if (!bands || (thinTeal && room === 'Duschen')) continue;
      for (const [lo, hi, mat, depth] of bands) { const y0 = Math.max(y, floor + lo), y1 = Math.min(top, floor + hi); if (y1 <= y0) continue; cut(w, stops[i], stops[i + 1], y0, y1, (a, c, p, q) => b.along(axis, mat, a, c, p, q, at + s * t / 2, at + s * (t / 2 + depth), { shadow: false }), 0.02); }
    }
    for (const o of w.openings) if (o[4] === 'door') frame(b, w, o); else reveal(b, w, o);
  }
  return b.done();
}
// Tiled screens and stall walls: a steel profile around the edges, feet hidden behind a teal plinth.
function cap(b, w) {
  const { axis, at, from, to, y, h, t, mat } = w, tile = mat === 'plaster' ? 'hbPaint' : mat; b.along(axis, tile, from, to, y, y + h - 0.02, at - t / 2, at + t / 2);
  b.along(axis, 'hbSteel', from - 0.012, to + 0.012, y + h - 0.02, y + h, at - t / 2 - 0.006, at + t / 2 + 0.006, { bevel: 0.006 }); for (const s of [from, to]) b.along(axis, 'hbSteel', s - 0.006, s + 0.006, y, y + h - 0.024, at - t / 2 - 0.006, at + t / 2 + 0.006, { shadow: false });
}
function frame(b, { axis, at, y, t, outer }, [a, c, lo, hi]) {
  const d = t / 2, Y = y + lo, T = y + hi, m = 'paintGrey', put = (s0, s1, y0, y1, out, o) => b.along(axis, m, s0, s1, y0, y1, at - out, at + out, { bevel: 0.006, ...o });
  for (const [s, e] of [[a, -1], [c, 1]]) {
    put(...(e < 0 ? [s - 0.05, s + 0.004] : [s - 0.004, s + 0.05]), Y, T - 0.004, d + 0.055); put(...(e < 0 ? [s - 0.12, s - 0.05] : [s + 0.05, s + 0.12]), Y, T + 0.05, d + 0.03); put(...(e < 0 ? [s, s + 0.014] : [s - 0.014, s]), Y, T - 0.004, 0.03, { shadow: false }); // rubber stop
    if (!b.plain) for (const hy of [0.25, 1.15, hi - 0.25]) { const n = at + d + 0.07, p = (k) => (axis === 'x' ? [s + e * 0.035, Y + hy + k, n] : [n, Y + hy + k, s + e * 0.035]); if (e < 0) { b.cyl('hbSteel', p(-0.055), p(0.055), 0.011, { seg: 8, shadow: false }); b.cyl('hbSteel', p(0.058), p(0.07), 0.007, { seg: 6, shadow: false }); } }
  }
  put(a - 0.05, c + 0.05, T - 0.004, T + 0.05, d + 0.055); put(a - 0.12, c + 0.12, T + 0.05, T + 0.12, d + 0.03);
  if (lo < 0.02) b.along(axis, 'hbSteel', a, c, y - 0.01, y + 0.006, at - d * 0.55, at + d * 0.55, { shadow: false });
}
// Windows: plastered reveal, a sill of artificial stone inside, zinc outside. The frames come from parts/windows.js.
function reveal(b, { axis, at, y, t, outer }, [a, c, lo, hi]) {
  const d = t / 2, Y = y + lo, T = y + hi, skin = (s0, s1, y0, y1) => b.along(axis, 'hbPaint', s0, s1, y0, y1, at - d - 0.007, at + d + 0.007, { shadow: false });
  skin(a - 0.02, a + 0.012, Y, T - 0.012); skin(c - 0.012, c + 0.02, Y, T - 0.012); skin(a - 0.02, c + 0.02, T - 0.012, T + 0.02); b.along(axis, 'concrete', a - 0.06, c + 0.06, Y - 0.045, Y + 0.004, at - d - 0.07, at + d + 0.07, { bevel: 0.01 });
}
