// Garden walls and parapets of rubble with single coping stones, gate piers and the leaves that somebody left open.
import { pose } from '../../../builder.js';
import { frame, mid, rnd, reseed, smooth, vary } from './shapes.js';
import { leaf } from './rooms.js';
export function gardenWall({ b, L, plain }, w, i) {
  reseed(500 + i); const X = w.axis === 'x', c = mid(w.from, w.to), W = w.to - w.from, t = w.t, y = w.y, h = w.h, spans = []; let cur = -W / 2; const holes = w.openings.map(([a, e, lo, hi, kind]) => X ? [a - c, e - c, lo, hi, kind] : [c - e, c - a, lo, hi, kind]).sort((p, q) => p[0] - q[0]); for (const [a, e] of holes) { spans.push([cur, a]); cur = e; } spans.push([cur, W / 2]);
  for (const s of [1, -1]) { // both faces; u runs along the wall in the frame of each face
    const F = frame(b, X ? pose(c, y, w.at + s * t / 2, 0, s > 0 ? 0 : Math.PI, 0) : pose(w.at + s * t / 2, y, c, 0, s * Math.PI / 2, 0), plain); for (const [p, q] of spans) { const [a, e] = s > 0 ? [p, q] : [-q, -p]; if (e - a < 0.03) continue; const low = y < 0 && L.groundY(...(X ? [c + mid(p, q), w.at + s * (t / 2 + 0.3)] : [w.at + s * (t / 2 + 0.3), c - mid(p, q)])) - y;
      F.skin(w.mat, { u0: a, u1: e, v0: Math.min(-0.02, low < -0.5 ? 0 : low - 0.05), v1: h, cutsV: [0.35, 0.8, h - 0.35], dirt: (u, v) => 0.95 - 0.75 * smooth(0, 0.8, v) + 0.35 * smooth(h - 0.4, h, v), shade: (u, v) => 0.74 + 0.26 * smooth(0, 0.4, v) }); }
  }
  const F = frame(b, X ? pose(c, y, w.at, 0, 0, 0) : pose(w.at, y, c, 0, Math.PI / 2, 0), plain);
  for (const [a, e] of spans) { if (e - a < 0.05) continue; const n = plain ? 1 : Math.max(1, Math.round((e - a) / 0.62)); let u = a - 0.02; const cuts = Array.from({ length: n }, () => rnd(0.75, 1.25)), sum = cuts.reduce((p, q) => p + q, 0); for (const k of cuts) { const L0 = (e - a + 0.04) * k / sum; F.put('sandstone', u + L0 / 2, h - 0.005 + rnd(-0.006, 0.006), -t / 2 - 0.06, L0 - 0.012, 0.1, t + 0.12, { c: 0.022, open: false, k: 0.2, tint: vary([0.86, 0.85, 0.82, 0.5], 0.1), ry: rnd(-0.012, 0.012), rz: rnd(-0.008, 0.008) }); u += L0; }
    for (const [u0, s] of [[a, 1], [e, -1]]) { if (Math.abs(u0) > W / 2 - 0.02) continue; const m = plain ? 1 : Math.max(2, Math.round(h / 0.34)); for (let j = 0; j < m; j++) F.put('sandstone', u0 + s * (j % 2 ? 0.14 : 0.2), j * h / m, -t / 2 - 0.025, j % 2 ? 0.29 : 0.41, h / m - 0.006, t + 0.05, { c: 0.014, open: false, k: 0.14, tint: [0.9, 0.88, 0.85, 0.3] }); } }
  for (const [a, e, , hi, kind] of holes) { F.put('sandstone', mid(a, e), -0.1, -t / 2, e - a, 0.115, t, { c: 0.012, open: false, tint: [0.75, 0.74, 0.72] }); if (kind !== 'gate') continue; const wide = (e - a) / 2; for (const s of [-1, 1]) { const u = s < 0 ? a : e; if (Math.abs(u + s * wide) > W / 2 + 0.25) continue; leaf(F.sub(pose(u + s * 0.03, 0.06, t / 2 + 0.05, 0, -s * rnd(0.03, 0.1), 0)), wide, Math.min(hi, 2.1) - 0.15, s, 'brown'); } }
}
