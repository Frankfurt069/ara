// The house itself, seen from inside: wall finishes, skirting, floors, ceilings (plaster, beams, hung panels), windows, door frames and leaves, stairs, balcony.
import * as THREE from 'three';
import { cut, pane } from '../../salzwerk/shapes.js';
import { radiator, doorHandle, wallSwitch } from '../../salzwerk/things.js';
import { leavesOf, leafMatrix } from '../../base/kontor.js';
import { rooms } from './plan.js';
const inside = ([x0, x1, z0, z1], x, z) => x > x0 && x < x1 && z > z0 && z < z1;

/** Faces of all walls that look into a room, split where walls meet: call({ room, w, axis, c, side, s0, s1 }); side is the direction the face looks to. */
export function faces(k, list, call) {
  const all = [...k.walls.map((w) => ({ w, outer: true })), ...k.partitions.map((w) => ({ w }))], mid = [(k.footprint[2] + k.footprint[3]) / 2, (k.footprint[0] + k.footprint[1]) / 2], floorOf = (w) => (w.y > 1 ? 1 : 0), q = 0.2 + k.lining;
  const ends = { x: [k.footprint[0] + q, k.footprint[1] - q], z: [k.footprint[2] + q, k.footprint[3] - q] };
  for (const { w, outer } of all) for (const side of outer ? [Math.sign((w.axis === 'x' ? mid[0] : mid[1]) - w.at)] : [-1, 1]) {
    const c = w.at + side * (w.t / 2 + (outer ? k.lining : 0)), at = new Set([w.from, w.to, ...ends[w.axis]]); for (const { w: v, outer: o } of all) if (!o && v.axis !== w.axis && floorOf(v) === floorOf(w)) { at.add(v.at - v.t / 2); at.add(v.at + v.t / 2); }
    if (w.axis === 'z') at.add(k.slabs[1].z0); const s = [...at].filter((v) => v >= w.from - 0.001 && v <= w.to + 0.001).sort((a, b) => a - b); let run = null;
    for (let i = 0; i + 1 < s.length; i++) { const m = (s[i] + s[i + 1]) / 2, p = w.axis === 'x' ? [m, c + side * 0.06] : [c + side * 0.06, m], room = s[i + 1] - s[i] < 0.005 ? null : list.find((r) => r.floor === floorOf(w) && r.rects.some((e) => inside(e, ...p))); if (run && run.room === room) { run.s1 = s[i + 1]; continue; } if (run) call(run); run = room ? { room, w, outer, axis: w.axis, c, side, s0: s[i], s1: s[i + 1] } : null; }
    if (run) call(run);
  }
}

export function shell(ctx, L, b, t, glass) {
  const k = L.buildings.kontor, list = rooms(k), rnd = ctx.map.random('kontor shell'), by = Object.fromEntries(list.map((r) => [r.id, r])), T = 0.3;
  // a flat face on a wall; `out` metres in front of it
  const face = (f, m, s0, s1, y0, y1, out = 0) => { const c = f.c + f.side * out, P = (s, y) => (f.axis === 'x' ? [s, y, c] : [c, y, s]), turn = f.axis === 'x' ? f.side > 0 : f.side < 0; b.quad(m, turn ? [P(s0, y0), P(s1, y0), P(s1, y1), P(s0, y1)] : [P(s1, y0), P(s0, y0), P(s0, y1), P(s1, y1)]); };
  // a strip along a wall: from `back` behind the face to `out` in front of it
  const strip = (f, m, s0, s1, y0, y1, out, { back = 0.006, wood = false, ...o } = {}) => { const a = f.c - f.side * back, e = f.c + f.side * out, [x0, x1, z0, z1] = f.axis === 'x' ? [s0, s1, Math.min(a, e), Math.max(a, e)] : [Math.min(a, e), Math.max(a, e), s0, s1]; return (wood && !b.plain ? b.board : b.box)(m, (x0 + x1) / 2, y0, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, { bevel: 0.004, ...o }); };
  const open = (w) => ({ ...w, openings: w.openings });
  const place = (f, s, y, out = 0) => (f.axis === 'x' ? b.at(s, y, f.c + f.side * out, f.side > 0 ? 0 : Math.PI) : b.at(f.c + f.side * out, y, s, (f.side * Math.PI) / 2));

  faces(k, list, (f) => {
    const { room: r, w, s0, s1 } = f, bottom = r.id === 'well' ? k.upperY : r.y - 0.02, high = r.id === 'stairs' ? k.upperY : r.panels ? r.panels + 0.25 : r.top, tile = r.tile;
    if (tile) { cut(open(w), s0, s1, bottom, r.y + tile[0], (a, e, lo, hi) => face(f, tile[1], a, e, lo, hi, 0.012)); cut(open(w), s0, s1, r.y + tile[0], high, (a, e, lo, hi) => face(f, r.wall, a, e, lo, hi)); cut(open(w), s0, s1, r.y + tile[0], r.y + tile[0] + 0.02, (a, e, lo, hi) => hi - lo > 0.015 && strip(f, 'koEnamel', a, e, lo, hi, 0.02)); }
    else cut(open(w), s0, s1, bottom, high, (a, e, lo, hi) => face(f, r.wall, a, e, lo, hi));
    if (r.panels) cut(open(w), s0, s1, high, r.top, (a, e, lo, hi) => face(f, 'swConcrete', a, e, lo, hi));
    if (r.skirt) cut(open(w), s0, s1, r.y, r.y + 0.1, (a, e, lo, hi) => { strip(f, r.skirt, a, e, lo, hi, 0.018, { wood: r.skirt === 'swOak', bevel: 0.006 }); if (r.skirt === 'swOak' && !b.plain) strip(f, r.skirt, a + 0.005, e - 0.005, lo, lo + 0.024, 0.0355, { back: -0.0045, wood: true, bevel: 0.006 }); }, 0.06);
    if (r.cornice && !b.plain) { strip(f, 'swWhite', s0, s1, r.top - 0.09, r.top, 0.09, { bevel: 0.03 }); strip(f, 'swWhite', s0, s1, r.top - 0.17, r.top - 0.085, 0.045, { bevel: 0.02 }); cut(open(w), s0, s1, r.y + 2.72, r.y + 2.75, (a, e, lo, hi) => strip(f, 'swOak', a, e, lo, hi, 0.022, { wood: true })); }
    if (r.wainscot) { const H = r.wainscot; cut(open(w), s0, s1, r.y, r.y + H, (a, e, lo, hi) => { // panelling: boards in frames
      a += 0.0045; e -= 0.0045;
      if (hi - lo < 0.15) return; if (b.plain) return strip(f, 'swVeneer', a, e, lo, hi, 0.02); const n = Math.max(1, Math.round((e - a) / 0.62)), q = (e - a) / n; for (let i = 0; i < n; i++) strip(f, 'swVeneer', a + i * q + 0.03, a + (i + 1) * q - 0.03, lo + 0.1, hi - 0.03, 0.01, { wood: true, bevel: 0 }); for (let i = 0; i <= n; i++) strip(f, 'swVeneer', Math.max(a, a + i * q - 0.035), Math.min(e, a + i * q + 0.035), lo + 0.1, hi - 0.02, 0.0245, { wood: true }); if (hi > r.y + H - 0.01) strip(f, 'swVeneer', a, e, hi - 0.03, hi + 0.012, 0.036, { wood: true, bevel: 0.007 }); }, 0.06); }
    for (const o of w.openings) if (o[4] === 'window' && f.outer && (o[0] + o[1]) / 2 > s0 && (o[0] + o[1]) / 2 < s1) window(f, o);
  });

  // ---------------------------------------------------------------- windows: frame, four casements, handles, sill, reveals, radiator below
  function window(f, [a, e, lo, hi]) {
    const { w, room: r } = f, y0 = w.y + lo, y1 = w.y + hi, bar = (s0, s1, u0, u1, d = 0.04, o) => b.along(w.axis, 'swWhite', s0, s1, u0, u1, w.at - d, w.at + d, { bevel: 0.006, ...o }), m = (a + e) / 2, h = (y0 + y1) / 2, F = 0.05, deep = [w.at + f.side * 0.035, f.c];
    bar(a, a + F, y0, y1); bar(e - F, e, y0, y1); bar(a + F, e - F, y1 - F, y1); bar(a + F, e - F, y0, y0 + F); bar(m - 0.0375, m + 0.0375, y0 + F, y1 - F); bar(a + F, m - 0.0375, h - 0.036, h + 0.036); bar(m + 0.0375, e - F, h - 0.036, h + 0.036);
    const quilt = (s0, s1, u0, u1, m2) => b.along(w.axis, m2, s0, s1, u0, u1, deep[0], deep[1] + f.side * 0.0, { bevel: 0, shadow: false });
    quilt(a, a + 0.012, y0, y1, r.tile && lo < r.tile[0] ? 'koTile' : 'swPlaster'); quilt(e - 0.012, e, y0, y1, r.tile ? 'koTile' : 'swPlaster'); quilt(a + 0.012, e - 0.012, y1 - 0.012, y1, 'swPlaster');
    b.along(w.axis, 'swWhite', a - 0.06, e + 0.06, y0 - 0.004, y0 + 0.028, deep[0], f.c + f.side * 0.06, { bevel: 0.01 }); strip(f, 'swWhite', a - 0.03, e + 0.03, y0 - 0.115, y0 - 0.004, 0.034, { bevel: 0.006 });
    for (const [s0, s1, d] of [[a + F, m - 0.0375, 1], [m + 0.0375, e - F, -1]]) for (const [u0, u1, low] of [[y0 + F, h - 0.036, 1], [h + 0.036, y1 - F, 0]]) {
      const C = 0.034, q = 0.026, x = f.side * 0.018; if (!b.plain) { const c = (p0, p1, v0, v1) => b.along(w.axis, 'swWhite', p0, p1, v0, v1, w.at + x - q, w.at + x + q, { bevel: 0 }); c(s0, s0 + C, u0, u1); c(s1 - C, s1, u0, u1); c(s0 + C, s1 - C, u0, u0 + C); c(s0 + C, s1 - C, u1 - C, u1); }
      const v = rnd(), state = v < 0.05 ? 'gone' : v < 0.1 ? 'shards' : v < 0.2 ? 'broken' : 'whole', P = (s, y) => (w.axis === 'x' ? [s, y, w.at] : [w.at, y, s]); if (state === 'gone') { strip({ ...f, c: w.at }, 'swCarton', s0 + C - 0.02, s1 - C + 0.02, u0 + C - 0.02, u1 - C + 0.02, 0.004, { back: 0.002, bevel: 0 }); } else pane(glass, P, s0 + C, s1 - C, u0 + C, u1 - C, b.plain ? 'whole' : state, rnd);
      if (low && !b.plain) { const g = place({ ...f, c: w.at }, d > 0 ? s1 - 0.02 : s0 + 0.02, h - 0.3, 0.044); g.box('swBrass', 0, -0.03, 0.003, 0.02, 0.07, 0.006, { bevel: 0.002 }); g.cyl('swBrass', [0, 0, 0], [0, 0, 0.03], 0.006); g.box('swBrass', 0, -0.085, 0.03, 0.012, 0.095, 0.01, { bevel: 0.004 }); }
    }
    const busy = k.furniture.some(([, fl, x, z, turn, fw, , fd]) => { const s = Math.abs(Math.sin(turn)) > 0.7, hw = (s ? fd : fw) / 2, hd = (s ? fw : fd) / 2; return fl === r.floor && (w.axis === 'x' ? Math.abs(x - m) < hw + 0.5 && Math.abs(z - f.c) < hd + 0.25 : Math.abs(z - m) < hd + 0.5 && Math.abs(x - f.c) < hw + 0.25); });
    if (!busy && !['well', 'stairs', 'archive'].includes(r.id)) radiator(place(f, m, r.y), b.plain ? 6 : 12, { mat: r.floor ? 'swWhite' : 'swCream' });
    if (!b.plain && ['office', 'drawing', 'meeting', 'front', 'wages'].includes(r.id) && rnd() < 0.75) blind(f, a, e, y0, y1, r.id === 'meeting' ? rnd(0.25, 0.8) : rnd(0.12, 0.6));
  }
  function blind(f, a, e, y0, y1, down) { // venetian blind in front of the reveal, a few slats torn
    const g = place(f, (a + e) / 2, y1 + 0.02, 0.012), w = e - a + 0.04; g.box('swAlu', 0, 0, 0.025, w, 0.045, 0.05, { bevel: 0.004 }); const n = Math.round(((y1 - y0) * down) / 0.026), lean = rnd() < 0.3 ? rnd(-0.05, 0.05) : 0;
    for (let i = 0; i < n; i++) { const k2 = i > n - 7 ? (i - (n - 7)) * 0.021 : 0, y = -0.02 - i * 0.026 + k2, q = rnd() < 0.04 ? rnd(-0.12, 0.12) : lean * (i / n); g.box('swCream', 0, y, 0.026, w - 0.02, 0.0012, 0.025, { rotX: 0.55 + rnd(-0.05, 0.05), rotZ: q, bevel: 0, shadow: i % 2 === 0 }); }
    const end = -0.02 - n * 0.026 + 0.12; g.box('swAlu', 0, end - 0.012, 0.026, w - 0.02, 0.012, 0.022, { rotZ: lean }); for (const s of [-1, 1]) g.cyl('swPaper', [s * (w / 2 - 0.2), 0, 0.026], [s * (w / 2 - 0.2), end, 0.026], 0.0012, { seg: 4 }); g.cyl('swPaper', [w / 2 - 0.09, 0, 0.055], [w / 2 - 0.09, -0.85, 0.055], 0.002, { seg: 4 });
  }

  // ---------------------------------------------------------------- floors and ceilings
  const flat = (m, [x0, x1, z0, z1], y, up) => b.quad(m, up ? [[x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]] : [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]], { shadow: !up });
  for (const r of list) { if (r.floorMat) for (const e of r.rects) { flat(r.floorMat, e, r.y, true); if (r.floor) flat('swConcrete', e, r.y - 0.03, false); } for (const e of r.rects) if (r.id !== 'stairs') flat(r.panels ? 'swConcrete' : r.ceil, e, r.top, false); else flat(r.ceil, [e[0], e[1], k.slabs[1].z0, e[3]], r.top, false); if (r.panels) for (const e of r.rects) hung(r, e); }
  function hung(r, [x0, x1, z0, z1]) { // panels of 62.5 cm in a grid of rails, some lost
    const G = 0.625, y = r.y + (r.floor ? r.panels - k.upperY : r.panels - 0), Y = r.floor ? r.panels : r.panels, w = 0.024; if (b.plain) return flat('swPanel', [x0, x1, z0, z1], Y, false); void y;
    const xs = [x0], zs = [z0]; for (let v = Math.ceil((x0 + 0.05) / G) * G; v < x1 - 0.05; v += G) xs.push(v); xs.push(x1); for (let v = Math.ceil((z0 + 0.05) / G) * G; v < z1 - 0.05; v += G) zs.push(v); zs.push(z1);
    const hole = (x, z) => Math.sin(x * 1.7 + r.id.length) * Math.sin(z * 2.3 + 1) > 1 - r.gone * 3.2 || rnd() < r.gone * 0.3;
    for (let i = 0; i + 1 < xs.length; i++) for (let j = 0; j + 1 < zs.length; j++) { const X = (xs[i] + xs[i + 1]) / 2, Z = (zs[j] + zs[j + 1]) / 2, sx = xs[i + 1] - xs[i] - 0.013, sz = zs[j + 1] - zs[j] - 0.013; if (!hole(X, Z)) { b.box('swPanel', X, Y, Z, sx, 0.016, sz, { bevel: 0 }); continue; }
      if (rnd() < 0.24) { const a = rnd(0.25, 1); b.box('swPanel', xs[i] + 0.02 + Math.sin(a) * sx / 2, Y - Math.cos(a) * sx / 2 - sx / 2, Z, 0.016, sx, sz * 0.96, { bevel: 0, rotZ: a }); } else debris(X + rnd(-0.2, 0.2), r.y, Z + rnd(-0.2, 0.2)); b.cyl('swSteel', [xs[i], Y, zs[j]], [xs[i], r.top, zs[j]], 0.002, { seg: 4 }); }
    for (const v of xs.slice(1, -1)) b.box('swWhite', v, Y - 0.0055, (z0 + z1) / 2, w, 0.034, z1 - z0, { bevel: 0, shadow: false }); for (const v of zs.slice(1, -1)) for (let i = 0; i + 1 < xs.length; i++) b.box('swWhite', (xs[i] + xs[i + 1]) / 2, Y - 0.005, v, xs[i + 1] - xs[i] - w, 0.032, w, { bevel: 0, shadow: false });
    for (const [cx, cz, lx, lz] of [[(x0 + x1) / 2, z0 + 0.012, x1 - x0, w], [(x0 + x1) / 2, z1 - 0.012, x1 - x0, w], [x0 + 0.012, (z0 + z1) / 2, w, z1 - z0 - 0.05], [x1 - 0.012, (z0 + z1) / 2, w, z1 - z0 - 0.05]]) b.box('swWhite', cx, Y - 0.0105, cz, lx, 0.0145, lz, { bevel: 0, shadow: false });
    for (const z of [z0 + 0.5, z0 + 0.62, z1 - 0.9]) b.cyl('swPlastic', [x0, r.top - 0.05, z], [x1, r.top - 0.05, z], 0.011, { seg: 6 }); const lz = z1 - 0.45; b.cyl('galvanisedOld', [x0, r.top - 0.17, lz], [x1, r.top - 0.17, lz], 0.07, { seg: 14 });
  }
  function debris(x, y, z) { // a panel broken on the floor: pieces lie flat, white dust around them
    if (k.furniture.some(([, fl, fx, fz, turn, fw, , fd]) => { const q = Math.abs(Math.sin(turn)) > 0.7; return (y > 1) === !!fl && Math.abs(x - fx) < (q ? fd : fw) / 2 + 0.6 && Math.abs(z - fz) < (q ? fw : fd) / 2 + 0.6; })) return;
    const n = 2 + Math.floor(rnd(0, 3)); for (let i = 0; i < n; i++) { const w = rnd(0.12, 0.42), d = rnd(0.1, 0.36), a = rnd(0, 6.2), r = rnd(0.05, 0.32); b.box('swPanel', x + Math.cos(a) * r, y + 0.0045 + i * 0.0205, z + Math.sin(a) * r, w, 0.015, d, { rotY: rnd(0, 6), rotX: i ? rnd(-0.04, 0.04) : 0, bevel: 0 }); } for (let i = 0; i < 9; i++) { const s = rnd(0.012, 0.04), a = rnd(0, 6.2), r = rnd(0.2, 0.6); b.box('swPanel', x + Math.cos(a) * r, y, z + Math.sin(a) * r, s, s * 0.4, s * 0.8, { rotY: rnd(0, 6), bevel: 0, shadow: false }); }
  }
  // beams below the ceilings that show their plaster; they rest on the walls
  const beam = (x0, x1, z0, z1, y, h) => b.span('swCeil', x0, x1, y - h, y + 0.01, z0, z1, { bevel: 0.012 });
  for (const x of [17.6, 21]) { beam(x - 0.14, x + 0.14, -25.53, x === 21 ? -18.2 : -18.27, by.hall.top, 0.26); } beam(23.9, 27.93, -17.24, -16.96, by.hall.top, 0.26); beam(23.86, 24.14, -20.43, -14.28, by.hall.top, 0.27);
  for (const x of [17.6, 20.9]) beam(x - 0.14, x + 0.14, -31.72, -25.67, by.archive.top, 0.26); for (const x of [26.9, 29.7]) { beam(x - 0.14, x + 0.14, -31.72, -24.37, by.lab.top, 0.26); beam(x - 0.14, x + 0.14, -24.23, -20.57, by.samples.top, 0.26); }
  for (const x of [26.9, 29.7]) beam(x - 0.16, x + 0.16, -31.72, -22.07, by.drawing.top, 0.34); for (const x of [30.7, 34.2]) beam(x - 0.16, x + 0.16, -21.93 - (x > 33 ? 0.6 : 0), -18.67, by.landing.top, 0.34); beam(23.9, 24.22, -21.93, -14.28, by.front.top, 0.34); beam(32.67, 37.72, -22.76, -22.44, by.landing.top, 0.34); beam(32.67, 37.72, -27.3, -27, by.well.top, 0.34);

  // ---------------------------------------------------------------- frames of doors, hatch, counter, glazed wall; leaves
  const fine = (w) => (w.y > 1 ? 'swWhite' : 'swGrey');
  for (const w of k.partitions) for (const [a, e, lo, hi, kind] of w.openings) {
    const y0 = w.y + lo + (lo ? 0 : (w.y > 1 ? 0 : k.floorY)), y1 = w.y + hi, m = kind === 'counter' || kind === 'hatch' ? 'swOak' : fine(w), J = 0.034, D = w.t / 2 + 0.006, put = (s0, s1, u0, u1, d0, d1, o) => (m === 'swOak' && !b.plain ? (x0, x1, z0, z1) => b.board(m, (x0 + x1) / 2, u0, (z0 + z1) / 2, x1 - x0, u1 - u0, z1 - z0, { bevel: 0.004 }) : (x0, x1, z0, z1) => b.span(m, x0, x1, u0, u1, z0, z1, { bevel: 0.004, ...o }))(...(w.axis === 'x' ? [s0, s1, w.at + d0, w.at + d1] : [w.at + d0, w.at + d1, s0, s1]));
    put(a, a + J, y0, y1, -D, D); put(e - J, e, y0, y1, -D, D); put(a + J, e - J, y1 - J, y1, -D, D); if (lo) put(a - 0.02, e + 0.02, y0 - 0.005, y0 + J, -D - (kind === 'glazed' ? 0.03 : 0.012), D + (kind === 'glazed' ? 0.03 : 0.012));
    if (kind === 'door' || kind === 'flap' || kind === 'portal') { for (const s of [-1, 1]) { const f0 = s * (w.t / 2 - 0.003), f1 = s * (w.t / 2 + 0.019), [d0, d1] = [Math.min(f0, f1), Math.max(f0, f1)]; put(a - 0.062, a + 0.018, y0, y1 + 0.06, d0, d1); put(e - 0.018, e + 0.062, y0, y1 + 0.06, d0, d1); put(a + 0.018, e - 0.018, y1 - 0.018, y1 + 0.06, d0, d1); }
      if (kind === 'door') { put(a + J, a + J + 0.012, y0, y1 - J, -0.02, 0.02); put(e - J - 0.012, e - J, y0, y1 - J, -0.02, 0.02); } const sill = [a + J, e - J, y0 - 0.01, (w.y > 1 ? k.upperY : by.hall.y) + 0.012]; b.along(w.axis, w.y > 1 ? 'swOak' : 'swChecker', ...sill, w.at - w.t / 2 - 0.01, w.at + w.t / 2 + 0.01, { bevel: 0.005 }); }
    else for (const s of [-1, 1]) { const f0 = s * (w.t / 2 - 0.003), f1 = s * (w.t / 2 + 0.017), [d0, d1] = [Math.min(f0, f1), Math.max(f0, f1)]; put(a - 0.05, a + 0.016, y0 + (lo ? J : 0), y1 + 0.05, d0, d1); put(e - 0.016, e + 0.05, y0 + (lo ? J : 0), y1 + 0.05, d0, d1); put(a + 0.016, e - 0.016, y1 - 0.016, y1 + 0.05, d0, d1); }
    if (kind === 'glazed') { const n = 4, q = (e - a) / n; for (let i = 1; i < n; i++) put(a + i * q - 0.02, a + i * q + 0.02, y0 + J, y1 - J, -0.03, 0.03); put(a + J, e - J, y0 + 0.86, y0 + 0.9, -0.028, 0.028); for (let i = 0; i < n; i++) for (const [u0, u1] of [[y0 + J, y0 + 0.86], [y0 + 0.9, y1 - J]]) pane(glass, (s, y) => (w.axis === 'x' ? [s, y, w.at] : [w.at, y, s]), a + i * q + 0.02, a + (i + 1) * q - 0.02, u0, u1, !b.plain && i === 2 && u0 > y0 + 0.5 ? 'shards' : 'whole', rnd); }
  }
  for (const { w, from, to, leaf, wide, top } of leavesOf(k)) {
    const f = b.frame(leafMatrix(w, from, to, leaf, k.lining)), y0 = w.y > 1 ? (w.t > 0.3 ? 0.025 : 0.022) : 0.045, H = top - 0.045 - (w.y > 1 ? 0 : 0.02), outer = leaf.look === 'outer', half = leaf.look === 'half', m = outer ? (w.y > 1 ? 'swWhite' : 'swTeal') : w.y > 1 ? 'swVeneer' : 'swCream', bar = (x0, x1, u0, u1, d = 0.02) => (m === 'swVeneer' && !b.plain ? f.board(m, (x0 + x1) / 2, u0, 0, x1 - x0, u1 - u0, d * 2, { bevel: 0.003 }) : f.box(m, (x0 + x1) / 2, u0, 0, x1 - x0, u1 - u0, d * 2, { bevel: 0.004 })), S = outer ? 0.095 : 0.115;
    const W = wide - 0.03, rail = outer ? 0.72 : 0.86; bar(0, S, y0, H); bar(W - S, W, y0, H); bar(S, W - S, y0, y0 + 0.2); bar(S, W - S, rail, rail + (outer ? 0.1 : 0.15)); bar(S, W - S, H - 0.12, H); bar(S - 0.004, W - S + 0.004, y0 + 0.196, rail + 0.004, 0.008);
    const u0 = rail + (outer ? 0.1 : 0.15), u1 = H - 0.12; if (outer || half) { const mm = (u0 + u1) / 2; bar(S, W - S, mm - 0.016, mm + 0.016, 0.014); for (const [v0, v1, n] of [[u0, mm - 0.016, 0], [mm + 0.016, u1, 1]]) pane(glass, (s, y) => new THREE.Vector3(s, y, 0).applyMatrix4(f.matrix).toArray(), S, W - S, v0, v1, b.plain ? 'whole' : rnd() < 0.18 ? 'shards' : rnd() < 0.2 ? 'broken' : 'whole', rnd); } else bar(S - 0.004, W - S + 0.004, u0 - 0.004, u1 + 0.004, 0.008);
    if (b.plain) continue; for (const s of [1, -1]) { const d = f.at(W - 0.058, 1.05, s * 0.02, s > 0 ? 0 : Math.PI); if (outer) { d.box('swSteel', 0, -0.24, 0.0025, 0.05, 0.5, 0.005, { bevel: 0.002 }); d.pipe('swSteel', [[0, -0.2, 0], [0, -0.2, 0.06], [0, 0.22, 0.06], [0, 0.22, 0]], 0.011, { bend: 0.03 }); f.box('swAlu', W / 2, y0 + 0.02, s * 0.0205, W - 0.14, 0.17, 0.009); } else doorHandle(d, { side: s > 0 ? -1 : 1, mat: w.y > 1 ? 'swBrass' : 'swAlu' }); }
    for (const y of [0.25, H * 0.55, H - 0.22]) f.cyl(w.y > 1 ? 'swBrass' : 'swSteel', [-0.008, y, -0.012], [-0.008, y + 0.11, -0.012], 0.009);
  }
  // thresholds and frames of the outer doors
  for (const w of k.walls) for (const [a, e, lo, hi, kind] of w.openings) if (kind === 'door') { const side = Math.sign((w.axis === 'x' ? -23 : 26) - w.at), i = w.at + side * (0.2 + k.lining), y = w.upper ? k.upperY : k.floorY, m = w.upper ? 'swWhite' : 'swTeal', deep = [w.at + side * 0.05, i + side * 0.012]; b.along(w.axis, 'swConcrete', a, e, y - 0.05, y + 0.014, w.at - side * 0.27, i + side * 0.01, { bevel: 0.008 });
    b.along(w.axis, m, a, a + 0.04, y, w.y + hi, ...deep, { bevel: 0.005 }); b.along(w.axis, m, e - 0.04, e, y, w.y + hi, ...deep, { bevel: 0.005 }); b.along(w.axis, m, a + 0.04, e - 0.04, w.y + hi - 0.04, w.y + hi, ...deep, { bevel: 0.005 }); for (const [s0, s1, u0, u1] of [[a - 0.07, a + 0.02, y, w.y + hi + 0.07], [e - 0.02, e + 0.07, y, w.y + hi + 0.07], [a + 0.02, e - 0.02, w.y + hi - 0.02, w.y + hi + 0.07]]) b.along(w.axis, m, s0, s1, u0, u1, i - side * 0.004, i + side * 0.024, { bevel: 0.006 }); }
  // light switches with their conduits beside the doors
  if (!b.plain) for (const [axis, c, side, s, r, socket] of [['x', -25.52, 1, 22.1, 'hall'], ['x', -17.18, -1, 31.1, 'corridor'], ['x', -20.42, 1, 27.6, 'corridor'], ['z', 20.92, -1, -15.9, 'wages'], ['x', -25.68, -1, 20.4, 'archive'], ['z', 24.08, 1, -27.9, 'lab', 1], ['x', -22.08, -1, 19.1, 'office'], ['z', 24.08, 1, -23.4, 'drawing'], ['z', 20.92, -1, -17.1, 'boss'], ['z', 27.12, -1, -19.4, 'front'], ['x', -18.52, 1, 29.6, 'meeting'], ['x', -18.68, -1, 35.4, 'landing']]) wallSwitch(place({ axis, c, side }, s, by[r].y + 1.12, by[r].tile ? 0.012 : 0), { socket: !!socket, up: (by[r].panels ?? by[r].top) - by[r].y - 1.12 });

  stairs(ctx, k, b, by, rnd); balcony(k, b);
  return { rooms: by, place, strip };
}

function stairs(ctx, k, b, by, rnd) {
  const [s] = k.stairs, n = Math.round(s.height / 0.18), rise = s.height / n, go = s.run / n, y = by.stairs.y, x0 = s.x - s.width / 2 + 0.002, x1 = s.x + s.width / 2, slope = Math.atan2(s.height, s.run), end = s.z + s.run, P = (z) => ((z - s.z) / s.run) * s.height;
  for (let i = 0; i < n; i++) { const top = (i + 1) * rise, z = s.z + i * go, last = i === n - 1; b.board('swOak', (x0 + x1 - 0.05) / 2, top - 0.04, z + go / 2 - 0.018 + (last ? 0.0 : 0), x1 - x0 - 0.05, 0.04, go + 0.034, { bevel: 0.008 }); b.box('swCream', (x0 + x1 - 0.05) / 2, i ? top - rise : 0.01, z + 0.008, x1 - x0 - 0.054, rise - 0.038 - (i ? 0 : 0.01), 0.018, { bevel: 0 }); if (!b.plain) { b.box('swAlu', (x0 + x1 - 0.05) / 2, top - 0.0005, z - 0.012, x1 - x0 - 0.12, 0.005, 0.042, { bevel: 0 }); b.box('swRubber', (x0 + x1 - 0.05) / 2, top + 0.0035, z - 0.01, x1 - x0 - 0.13, 0.0053, 0.022, { bevel: 0 }); } }
  // string board on the open side and along the wall, plaster below, boarded cupboard under the high end
  const L = Math.hypot(s.run, s.height), mid = s.z + s.run / 2, my = s.height / 2, sloping = (m, x, up, w, h, len = L, o = {}) => b.box(m, x, my + up, mid, w, h, len, { rotX: -slope, bevel: 0.006, ...o });
  sloping('swOak', x1 - 0.028, -0.08, 0.05, 0.3, L + 0.12); sloping('swOak', x0 + 0.004, -0.02, 0.02, 0.3, L);
  const tri = (x, m, side) => { const N = 9; for (let i = 0; i < N; i++) { const a = s.z + (i * s.run) / N, e = a + s.run / N, ha = Math.max(0.0, P(a) - 0.06), he = P(e) - 0.06; b.quad(m, [[x, 0.01, e], [x, 0.01, a], [x, Math.max(ha, 0.011), a], [x, he, e]]); } }; tri(x1 - 0.035, 'swOffice'); b.box('swBlack', x1 - 0.028, y, (s.z + 0.35 + end) / 2, 0.02, 0.1, s.run - 0.45, { bevel: 0.004 });
  const back = end - 0.095; b.quad('swOffice', [[x0, 0.01, back], [x1 - 0.03, 0.01, back], [x1 - 0.03, 3.12, back], [x0, 3.12, back]]); // end under the landing, with the door of the broom cupboard
  const c = b.at(33.55, y, back); for (const [x, w] of [[-0.44, 0.07], [0.44, 0.07]]) c.box('swGrey', x, 0, 0.01, w, 2.02, 0.03, { bevel: 0.004 }); c.box('swGrey', 0, 1.95, 0.01, 0.81, 0.07, 0.03, { bevel: 0.004 }); for (let i = 0; i < 6; i++) c.board('swTimber', -0.338 + i * 0.1352, 0.02, 0.004, 0.133, 1.92, 0.018, { bevel: 0.003 }); for (const h of [0.3, 1.62]) c.board('swTimber', 0, h, 0.02, 0.78, 0.12, 0.018, { bevel: 0.003 }); if (!b.plain) { c.box('swSteel', 0.3, 0.98, 0.03, 0.16, 0.04, 0.006, { bevel: 0.002 }); c.box('swBrass', 0.34, 0.93, 0.042, 0.045, 0.055, 0.018, { bevel: 0.004 }); }
  // balustrade: flat steel, two bars on every tread, oak handrail
  const rail = (p, q, m = 'swOak') => { const A = new THREE.Vector3(...p), B = new THREE.Vector3(...q), d = B.clone().sub(A), l = d.length(), M = new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), d.normalize())).setPosition(A.add(B).multiplyScalar(0.5)); b.board(m, 0, -0.022, 0, 0.056, 0.044, l, { bevel: 0.016, matrix: M }); b.box('swBlack', 0, -0.03, 0, 0.034, 0.008, l, { bevel: 0, matrix: M }); };
  const rx = x1 - 0.028, H = 0.98; rail([rx, P(s.z - 0.12) + H + 0.05, s.z - 0.12], [rx, s.height + H, end - 0.1]);
  const post = (x, y0, z, h, d = 0.018) => b.box('swBlack', x, y0, z, d, h, d, { bevel: d > 0.03 ? 0.006 : 0.003 }); post(rx, y, s.z - 0.1, H + 0.0, 0.06); post(rx, k.upperY, end - 0.02, 1.0, 0.06);
  if (!b.plain) for (let i = 0; i < n; i++) for (const q of [0.25, 0.75]) { const z = s.z + (i + q) * go; post(rx, P(z) - 0.02, z, H + 0.015); } else for (let i = 0; i < 5; i++) { const z = s.z + (i + 0.5) * s.run / 5; post(rx, P(z), z, H); }
  const e0 = rx, e1 = k.footprint[1] - 0.2 - k.lining, ez = k.slabs[1].z0 + 0.03; rail([e0, k.upperY + 1, ez], [e1, k.upperY + 1, ez]); for (let x = e0 + 0.12; x < e1 - 0.03; x += b.plain ? 0.6 : 0.118) post(x, k.upperY + 0.04, ez, 0.95); b.box('swBlack', (e0 + e1) / 2, k.upperY + 0.06, ez, e1 - e0, 0.012, 0.03, { bevel: 0 });
  // edge of the landing, nosing
  b.board('swOak', (32.68 + e1) / 2, k.upperY - 0.3, k.slabs[1].z0 - 0.013, e1 - 32.68, 0.295, 0.022, { bevel: 0.004 }); b.box('swAlu', (32.68 + e1) / 2, k.upperY + 0.0005, k.slabs[1].z0 + 0.004, e1 - 32.7, 0.004, 0.045, { bevel: 0 });
  // handrail on the wall side
  if (!b.plain) { const wx = x0 + 0.06; b.cyl('swBlack', [wx, P(s.z + 0.1) + 0.95, s.z + 0.1], [wx, P(end - 0.2) + 0.95, end - 0.2], 0.019, { seg: 12 }); for (let i = 0; i < 6; i++) { const z = s.z + 0.4 + i * 1.28; b.pipe('swBlack', [[x0 - 0.02, P(z) + 0.87, z], [wx, P(z) + 0.87, z], [wx, P(z) + 0.94, z]], 0.007, { bend: 0.02 }); } }
}

function balcony(k, b) {
  const c = k.balcony, w = c.x1 - c.x0, d = c.z1 - c.z0, mz = (c.z0 + c.z1) / 2, mx = (c.x0 + c.x1) / 2; b.box('swConcrete', mx, c.y - 0.2, mz, w, 0.2, d, { bevel: 0.015 }); b.box('swChecker', mx + 0.02, c.y - 0.002, mz, w - 0.16, 0.008, d - 0.16, { bevel: 0 });
  for (const z of [c.z0 + 0.35, mz, c.z1 - 0.35]) { b.box('paintTeal', mx, c.y - 0.32, z, w - 0.06, 0.12, 0.09, { bevel: 0.005 }); b.pipe('paintTeal', [[c.x0 + 0.25, c.y - 0.31, z], [c.x1 - 0.03, c.y - 1.2, z]], 0.035, { seg: 10 }); b.box('paintTeal', c.x1 - 0.012, c.y - 1.36, z, 0.02, 0.32, 0.16, { bevel: 0.003 }); if (!b.plain) for (const u of [-1.3, -1.12]) b.bolt('swSteel', [c.x1 - 0.022, c.y + u, z + 0.05], [-1, 0, 0], { r: 0.012 }); }
  const x = c.x0 + 0.04, run = (p, q) => { b.box('swTeal', (p[0] + q[0]) / 2, c.y + 1.03, (p[1] + q[1]) / 2, Math.abs(p[0] - q[0]) + 0.05, 0.03, Math.abs(p[1] - q[1]) + 0.05, { bevel: 0.008 }); b.box('swTeal', (p[0] + q[0]) / 2, c.y + 0.09, (p[1] + q[1]) / 2, Math.abs(p[0] - q[0]) + 0.02, 0.012, Math.abs(p[1] - q[1]) + 0.02, { bevel: 0 }); const l = Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]), n = Math.round(l / (b.plain ? 0.5 : 0.125)); for (let i = 1; i < n; i++) { const t = i / n; b.box('swTeal', p[0] + (q[0] - p[0]) * t, c.y + 0.1, p[1] + (q[1] - p[1]) * t, 0.012, 0.935, 0.012, { bevel: 0 }); } };
  run([x, c.z0 + 0.04], [x, c.z1 - 0.04]); run([x, c.z0 + 0.04], [c.x1, c.z0 + 0.04]); run([x, c.z1 - 0.04], [c.x1, c.z1 - 0.04]); for (const z of [c.z0 + 0.04, mz, c.z1 - 0.04]) b.box('swTeal', x, c.y, z, 0.04, 1.03, 0.04, { bevel: 0.005 });
}
