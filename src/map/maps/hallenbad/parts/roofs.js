// Roofs seen from below: ribbed ceiling of the hall with the long glass roof over the basin, half of its panes gone, and the painted ceilings of the annexes.
import { bench, pane } from '../shapes.js';
import { glazing } from './windows.js';
export const LIGHT = { x0: -8.15, x1: 8.15, z0: -3.7, z1: 3.3, up: 0.62, ridge: 1.95 };
export function build(ctx, L) {
  const b = bench(ctx), h = L.buildings.halle, rnd = b.random('roof'), { x0, x1, z0, z1, up, ridge } = LIGHT, clear = [], dark = [];
  for (const r of h.roofs) {
    const t = r.t ?? 0.3, hall = r.y === h.height, slab = (a, c, e, f) => { b.span('concreteDark', a, c, r.y + 0.02, r.y + t, e, f); b.span(hall ? 'hbPaint' : 'hbCeil', a + 0.02, c - 0.02, r.y - 0.012, r.y + 0.03, e + 0.02, f - 0.02, { shadow: false }); };
    if (!hall) { slab(r.x0, r.x1, r.z0 + 0.012, r.z1); continue; } // its edge ends inside the wall of the tower, not in the same plane
    slab(r.x0, r.x1, r.z0, z0); slab(r.x0, r.x1, z1, r.z1); slab(r.x0, x0, z0, z1); slab(x1, r.x1, z0, z1);
    // Ribs of the ceiling between the frames
    for (let x = r.x0 + 1.05; x < r.x1 - 0.5; x += 1.05) { if (h.frames.some((f) => Math.abs(f.x - x) < 0.35)) continue; const open = x > x0 - 0.1 && x < x1 + 0.1; for (const [e, f] of open ? [[r.z0 + 0.5, z0], [z1, r.z1 - 0.5]] : [[r.z0 + 0.5, r.z1 - 0.5]]) b.span('hbPaint', x - 0.07, x + 0.07, r.y - 0.26, r.y, e, f, { bevel: 0.012 }); }
    // Upstand around the glass
    for (const z of [z0, z1]) b.span('hbForm', x0 - 0.18, x1 + 0.18, r.y - 0.34, r.y + up, z - 0.09, z + 0.09, { bevel: 0.015 }); for (const x of [x0, x1]) b.span('hbForm', x - 0.09, x + 0.09, r.y - 0.334, r.y + up - 0.006, z0 + 0.08, z1 - 0.08, { bevel: 0.015 });
  }
  // Glass roof: steel sprossen from the eaves to the ridge, two panes each
  const Y = h.height + up, top = h.height + ridge, zm = (z0 + z1) / 2, half = (z1 - z0) / 2, n = 20, step = (x1 - x0) / n, slope = Math.atan2(top - Y, half), len = Math.hypot(top - Y, half), m = 'paintGrey';
  b.span(m, x0, x1, top - 0.09, top + 0.05, zm - 0.05, zm + 0.05, { bevel: 0.01 });
  for (const s of [-1, 1]) {
    const at = (x, d, k = 0) => { const f = d / len; return [x, Y + (top - Y) * f + k * Math.cos(slope), zm + s * half * (1 - f) + s * k * Math.sin(slope)]; };
    b.box(m, (x0 + x1) / 2, (Y + top) / 2 - 0.13, zm + s * half / 2, x1 - x0, 0.1, 0.06, { rotX: s * slope }); b.span(m, x0, x1, Y - 0.02, Y + 0.05, zm + s * half - 0.05, zm + s * half + 0.05);
    for (let i = 0; i <= n; i++) { const x = x0 + i * step, p = at(x, len / 2); b.box(m, x, p[1] - 0.05, p[2], i % 5 ? 0.035 : 0.07, i % 5 ? 0.06 : 0.12, len, { rotX: s * slope }); }
    for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) {
      const mossy = rnd() < 0.3, r = rnd(), state = mossy ? (r < 0.75 ? 'whole' : 'broken') : r < 0.34 ? 'gone' : r < 0.62 ? 'shards' : r < 0.78 ? 'broken' : 'whole'; if (state === 'gone') continue;
      pane(mossy ? dark : clear, (x, d) => at(x, d, 0.035), x0 + i * step + 0.02, x0 + (i + 1) * step - 0.02, j * len / 2 + 0.02, (j + 1) * len / 2, state, rnd);
    }
  }
  for (const x of [x0, x1]) { clear.push([[x, Y, z0], [x, Y, z1], [x, top, zm]]); b.span(m, x - 0.03, x + 0.03, Y, top, zm - 0.03, zm + 0.03); }
  // Gutter inside the south windows, rain pipe down the frame beside the leak
  b.pipe('paintGrey', [[2.6, h.height, -7.4], [2.6, 0.02, -7.4]], 0.055, { seg: 10 });
  return b.done({ objects: [glazing(ctx, clear, { name: 'hallenbad roof glass' }), glazing(ctx, dark, { name: 'hallenbad roof glass, overgrown', dark: true })] });
}
