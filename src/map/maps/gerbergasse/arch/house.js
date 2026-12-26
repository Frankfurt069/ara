// Houses nobody can enter: a body with real openings on every side towards the lanes, upper floors of timber framing that stand forward, corner stones, string courses, eaves.
import * as THREE from 'three';
import { pose } from '../../../builder.js';
import { bodyOf } from '../blockout/houses.js';
import { frame, block, mid, rnd, reseed, vary, smooth, clamp, PROFILE } from './shapes.js';
import { closedWindow, closedDoor, shopFront, gateLeaves, surround, PAINT } from './openings.js';
import { styleOf } from './styles.js';
const TURN = { s: 0, e: Math.PI / 2, n: Math.PI, w: -Math.PI / 2 }, NEXT = { s: ['w', 'e'], e: ['s', 'n'], n: ['e', 'w'], w: ['n', 's'] }; // left and right neighbour of a side, seen from outside
export const JETTY = 0.2, sideFrame = (b, r, side, plain) => { const ew = side === 'e' || side === 'w', at = { n: r.z0, s: r.z1, e: r.x1, w: r.x0 }[side]; return Object.assign(frame(b, pose(ew ? at : mid(r.x0, r.x1), 0, ew ? mid(r.z0, r.z1) : at, 0, TURN[side]), plain), { width: ew ? r.z1 - r.z0 : r.x1 - r.x0, side }); };
/** Sides that are visible get their corners grown by d. */
const grown = (r, front, d) => ({ ...r, x0: r.x0 - (front.includes('w') ? d : 0), x1: r.x1 + (front.includes('e') ? d : 0), z0: r.z0 - (front.includes('n') ? d : 0), z1: r.z1 + (front.includes('s') ? d : 0) });

/** ctx: { b, L, free(x, z), plain, signs: [] } */
export function closedHouse(ctx, k, i) {
  const { b, L, free, plain } = ctx, r = bodyOf(k, L.bounds), y0 = k.y ?? -0.8, st = styleOf(k, i); reseed(i + 40);
  const floors = k.floors ?? 1, first = k.use === 'Lohmühle' ? 1.1 : 3.05, up = (k.h - first) / Math.max(1, floors - 1), jut = k.fach ? JETTY : 0, wood = k.mat === 'planks';
  const place = (F, u, w = 0.5) => new THREE.Vector3(u, 0, w).applyMatrix4(F.m), ground = (F, u) => { const p = place(F, u, 0.3); return L.groundY(p.x, p.z); };
  for (const side of 'nsew') {
    const seen = k.front.includes(side), F = sideFrame(b, r, side, plain), W = F.width, own = { n: r.z0 === k.z0, s: r.z1 === k.z1, e: r.x1 === k.x1, w: r.x0 === k.x0 }[side];
    if (!seen || !own) { F.skin(k.mat, { u0: -W / 2, u1: W / 2, v0: y0, v1: k.h, cutsV: [1.2], shade: () => 0.85, dirt: () => 0.2 }); if (jut) sideFrame(b, grown(r, k.front, jut), side, plain).skin(k.mat, { u0: -W / 2 - jut, u1: W / 2 + jut, v0: first, v1: k.h, w: -0.004, shade: () => 0.85 }); continue; }
    // The visible width: a front at the edge of the map belongs to a deeper body, but its openings follow the layout.
    const base = sideFrame(b, k, side, plain), shift = side === 's' || side === 'n' ? (mid(k.x0, k.x1) - mid(r.x0, r.x1)) * (side === 's' ? 1 : -1) : (mid(k.z0, k.z1) - mid(r.z0, r.z1)) * (side === 'e' ? -1 : 1), w = base.width, u0 = shift - w / 2, turns = NEXT[side].map((s) => k.front.includes(s));
    if (k.gate) { cityGate(ctx, F, W, y0, k, ground(F, 0)); continue; }
    const holes = [], jobs = [], n = Math.max(1, Math.floor((w - 0.7) / 2.35)), step = w / n, at = (j) => u0 + (j + 0.5) * step, open = (u, e = 0.55) => { const a = place(F, u - e), c = place(F, u + e); return free(a.x, a.z) && free(c.x, c.z); }, hole = (u, v, a, h, deep, foot) => { holes.push({ a: u - a / 2, c: u + a / 2, lo: v, hi: v + h, deep, foot }); };
    const kind = (f) => (st.kind === 'timber' && !(k.fach && f) && !wood ? 'stone' : st.kind), look = (f) => ({ ...st, kind: kind(f) });
    // Ground floor
    let from = 0, to = n, taken = null; const main = side === (k.front.includes('s') && k.z1 < 6 ? 's' : k.front[0]);
    if ((st.shop || st.gate) && main) { const wide = st.shop ? Math.min(w - 0.7, 4.7) : 2.9, spots = [0, -0.18, 0.18, -0.3, 0.3].map((q) => shift + q * (w - wide)).filter((u) => open(u, wide / 2 - 0.1)); if (spots.length && w > wide + 0.3) { const u = spots[0], g = ground(F, u); taken = [u - wide / 2 - 0.2, u + wide / 2 + 0.2];
      if (st.shop) { hole(u, g, wide, 2.47, 0.02, true); jobs.push(() => { const s = shopFront(F, u, g, wide, { color: st.shop, shut: st.shut }); ctx.signs?.push({ name: st.name, m: F.m.clone().multiply(pose(u, s.v, s.w)), wide: s.wide, tall: s.tall }); }); }
      else { hole(u, g, wide, 2.7, 0.34, true); jobs.push(() => { surround(F, u, g, wide, 2.7, kind(0) === 'brick' ? 'brick' : 'stone', { sill: false }); gateLeaves(F, u, g, wide, 2.68, { color: st.gate === 'brown' ? null : st.gate, deep: 0.3 }); if (st.name) { F.put('paint', u, g + 2.98, 0.01, 2.6, 0.38, 0.035, { tint: PAINT[st.gate], c: 0.01 }); ctx.signs?.push({ name: st.name, m: F.m.clone().multiply(pose(u, g + 3.17, 0.049)), wide: 2.4, tall: 0.32 }); } }); } } }
    const door = !taken && w > 3 && !st.plainFoot ? [Math.floor(n / 2), 0, n - 1].find((j) => open(at(j)) && ground(F, at(j)) > -1) : -1;
    for (let j = from; j < to; j++) { const u = at(j), g = ground(F, u); if (!open(u, 0.75) || (taken && u + 0.8 > taken[0] && u - 0.8 < taken[1])) continue;
      if (j === door) { hole(u, g, 1.12, 2.45, 0.26, true); jobs.push(() => closedDoor(F, u, g, 1.12, 2.45, { color: st.door, boards: st.boards, kind: kind(0) === 'brick' ? 'brick' : kind(0) })); continue; } if (g < -1 && !st.plainFoot) continue;
      const v = (g < -1 ? 0.1 : g) + 1.02, h = 1.32; if (v + h > k.h - 0.4) continue; hole(u, v, 1, h, 0.19); jobs.push(() => closedWindow(F, u, v, 1, h, { ...look(0), open: rnd() > 0.24 })); }
    // Upper floors
    for (let f = 1; f < floors; f++) for (let j = 0; j < n; j++) { const v = first + (f - 1) * up + 0.82, h = Math.min(1.36, k.h - v - 0.42), u = at(j); if (h < 0.6 || (wood && !open(u))) continue; if (!jut) hole(u, v, 0.98, h, 0.19); jobs.push([f, u, v, h]); }
    const eave = k.h, dirt = (u, v) => { const g = k.y < -1.5 ? v + 1.9 : v + (k.z0 > 5 && side !== 'n' ? 0.6 : 0); return clamp((1 - smooth(0, 1.15, g)) * 0.95 + (1 - smooth(0, 0.7, eave - v)) * 0.3); }, shade = (u, v) => 1 - 0.32 * (1 - smooth(0, 0.55, eave - v)) - 0.12 * (1 - smooth(0, 0.4, v - (k.z0 > 5 ? -0.6 : 0)));
    const top = jut ? first : k.h; F.skin(k.mat, { u0: -W / 2, u1: W / 2, v0: y0, v1: top, holes: holes.filter((h) => h.lo < top), dirt, shade, cutsV: [-0.6, 0, 0.55, 1.15, first, eave - 0.7, eave - 0.25] });
    // The timber floors stand forward on the ends of their joists.
    if (jut) { const g = grown(r, k.front, jut), J = sideFrame(b, g, side, plain), dx = place(J, 0, 0).sub(place(F, 0, 0)), along = dx.dot(new THREE.Vector3(1, 0, 0).transformDirection(F.m)), jw = J.width, my = jobs.filter(Array.isArray), hs = my.map(([, u, v, h]) => ({ a: u - along - 0.49, c: u - along + 0.49, lo: v, hi: v + h, deep: 0.17 }));
      J.skin(k.mat, { u0: -jw / 2, u1: jw / 2, v0: first, v1: k.h, holes: hs, dirt: (u, v) => dirt(u, v) + 0.12, shade, cutsV: [first + 0.4, eave - 0.7, eave - 0.25] }); b.add('timber', new THREE.PlaneGeometry(jw, jut + 0.02), { collide: false, matrix: J.m.clone().multiply(pose(0, first + ('ew'.includes(side) ? 0.018 : 0.012), -jut / 2, Math.PI / 2)), tint: [0.6, 0.6, 0.6] });
      timbers(J, { jw, first, up, floors, h: k.h, holes: hs, turns, jut }); for (const [, u, v, h] of my) jobs.push(() => closedWindow(J, u - along, v, 0.98, h, look(1)));
    } else for (const [f, u, v, h] of jobs.filter(Array.isArray)) jobs.push(() => closedWindow(F, u, v, 0.98, h, look(f)));
    for (const j of jobs) if (typeof j === 'function') j();
    // Trims: foot, corner stones, string course, cornice
    const mitre = turns.map(Number), foot = k.z0 > 5 && side === 's' ? -0.6 : 0, gaps = holes.filter((h) => h.lo < foot + 0.4).map((h) => [h.a - 0.24, h.c + 0.24]).sort((x, y) => x[0] - y[0]);
    let cur = -W / 2; for (const [a, c] of [...gaps, [W / 2, W / 2]]) { if (a - cur > 0.12) { const L0 = cur <= -W / 2 + 0.01, R0 = a >= W / 2 - 0.01, m = [L0 ? mitre[0] : 0, R0 ? mitre[1] : 0]; F.moulding('fieldstone', cur, a, y0, [[0.07, 0], [0.07, 0.46 - y0 + foot]], { mitre: m, paint: (x, y) => { const s = 0.7 + 0.3 * smooth(0, 0.4, y - foot); return [s, s, s, 0.9 - 0.7 * smooth(0, 0.5, y - foot)]; } }); if (k.z0 < 5 || side !== 'e' && side !== 'w') F.moulding('sandstone', cur, a, 0.46 + foot, PROFILE.plinth, { mitre: m }); } cur = Math.max(cur, c); }
    if (st.quoins && !wood) for (const [s, t] of [[-1, 0], [1, 1]]) if (turns[t] || W > 3) corner(F, s * W / 2, s, 0.55 + foot, top - 0.1, turns[t], plain);
    if (st.band && !jut && floors > 1) F.moulding('sandstone', -W / 2, W / 2, first + 0.12, PROFILE.band, { mitre });
    if (!jut && !wood) F.moulding('sandstone', -W / 2, W / 2, k.h - 0.36, PROFILE.cornice, { mitre }); if (wood) for (const s of [-1, 1]) F.put('timber', s * (W / 2 - 0.09), y0, 0, 0.2, k.h - y0, 0.05, { c: 0.015 });
  }
  if (jut) return { ...grown(r, k.front, jut), jut }; return r;
}

/** Corner stones, long and short in turn. Both sides of a corner use the same rhythm, so the stones run around it. Their ends stay 5 mm behind the face of the other side: two stones in one plane would flicker. */
export function corner(F, u, s, v0, v1, around, plain) {
  const h = 0.34, n = Math.floor((v1 - v0) / h); if (n < 1) return; const even = F.side === 's' || F.side === 'n';
  for (let i = 0; i < n; i++) { const long = (i % 2 === 0) === even ? 0.5 : 0.3, out = 0.022; if (plain && i % 2) continue; F.put('sandstone', u - s * (long / 2 - (around ? out - (even ? 0.005 : 0.014) : -0.004)), v0 + i * (v1 - v0) / n, -0.05, long, (v1 - v0) / n - 0.006, 0.05 + out, { c: 0.012, k: 0.13 }); }
}

/** Posts, rails, braces and the crossed braces below the windows, with joist ends under the floor. holes: the windows of this front. */
// What crosses lies at another depth: posts and floor beams in front, then rails, then braces.
function timbers(F, { jw, first, up, floors, h, holes, turns, jut }) {
  const t = 0.032, o = { c: 0.012, k: 0.2 }, w = 0.17, L = -jw / 2, R = jw / 2, P = (u, v0, v1, d = w) => F.put('timber', u, v0, -0.02, d, v1 - v0, 0.02 + t, o), low = { s: 0, n: 0, e: 0.007, w: 0.007 }[F.side] ?? 0, rail = (a, c, v, d = 0.15, back = 0.007) => F.put('timber', mid(a, c), v, -0.02, c - a, d, 0.02 + t - back, o); // low: where two fronts meet at a corner, their beams cross at different heights
  for (let f = 1; f < floors; f++) {
    const lo = first + (f - 1) * up, hi = f === floors - 1 ? h : lo + up, mine = holes.filter((x) => x.lo > lo && x.lo < hi).sort((a, c) => a.a - c.a), sill = mine[0]?.lo ?? lo + 0.8, head = mine[0]?.hi ?? hi - 0.4;
    F.put('timber', 0, lo + low, -0.02, jw + (turns[0] + turns[1]) * 0.03, 0.23, 0.07 + t, { ...o, c: 0.02 }); rail(L, R, hi - 0.2, 0.2, 0); for (const s of [L + w / 2, R - w / 2]) P(s, lo + 0.23, hi - 0.2, w + 0.04);
    const posts = [L + w, ...mine.flatMap((x) => [x.a - 0.07, x.c + 0.07]), R - w]; for (const x of mine) { P(x.a - 0.07, lo + 0.23, hi - 0.2, 0.14); P(x.c + 0.07, lo + 0.23, hi - 0.2, 0.14); }
    for (let i = 0; i < posts.length; i += 2) { const a = posts[i] + (i ? 0.07 : 0), c = posts[i + 1] - (i + 1 < posts.length - 1 ? 0.07 : 0), wide = c - a; if (wide < 0.25) continue; const end = i === 0 || i === posts.length - 2;
      if (end && wide > 0.4) { const s = i === 0 ? 1 : -1; F.beam('timber', [s > 0 ? a + 0.05 : c - 0.05, lo + 0.3], [s > 0 ? c - 0.05 : a + 0.05, hi - 0.25], -0.02, 0.14, 0.007 + t, o); if (wide > 0.7) rail(a, c, sill - 0.14, 0.12); } else { rail(a, c, sill - 0.14, 0.12); rail(a, c, head + 0.02, 0.12); if (wide > 1.3) P(mid(a, c), lo + 0.23, hi - 0.2, 0.13); } }
    for (const [i, x] of mine.entries()) { rail(x.a, x.c, sill - 0.16, 0.12); if (!F.plain) { const a = x.a, c = x.c, y = lo + 0.23, z = sill - 0.16; if ((i + f) % 2) { F.beam('timber', [a, y], [c, z], -0.02, 0.1, 0.006 + t, o); F.beam('timber', [c, y], [a, z], -0.02, 0.1, t - 0.001, o); } else { F.beam('timber', [mid(a, c), y], [a + 0.02, z], -0.02, 0.1, 0.006 + t, o); F.beam('timber', [mid(a, c), y], [c - 0.02, z], -0.02, 0.1, t - 0.001, o); } } }
    if (!F.plain) for (const x of mine) for (const s of [x.a - 0.07, x.c + 0.07]) for (const v of [lo + 0.34, hi - 0.12]) F.put('timber', s + 0.02, v, t, 0.024, 0.024, 0.016, { c: 0.005, tint: [1.5, 1.4, 1.3], shadow: false }); // pegs
  }
  const n = Math.round(jw / 0.62); for (let i = 0; i <= n; i++) { const u = L + 0.1 + low * 1.5 + (jw - 0.2 - low * 3) * i / n; F.put('timber', u, first - 0.17 + low, -jut - 0.05, 0.15, 0.17 - low, jut + 0.03, { c: 0.018, open: false }); if (!F.plain && i % 3 === 0) F.add('timber', new THREE.ExtrudeGeometry(new THREE.Shape([[0, 0], [jut - 0.02, 0], [jut - 0.02, -0.05], [0.05, -0.34], [0, -0.38]].map(([x, y]) => new THREE.Vector2(x, y))), { depth: 0.12, bevelEnabled: false }), { at: pose(u + 0.06, first - 0.17, -jut, 0, -Math.PI / 2), uv: true, tint: vary() }); }
  if (!F.plain) F.moulding('timber', L, R, first + 0.2, [[t, 0], [t + 0.05, 0.02], [t + 0.05, 0.05], [t, 0.075]], { mitre: turns.map(Number) });
}

/** The closed town gate and the lock-up over the ditch: brick, a stone arch, heavy leaves, a cornice. */
function cityGate(ctx, F, W, y0, k, g) {
  const w = 3.4, h = 3.5; F.skin(k.mat, { u0: -W / 2, u1: W / 2, v0: y0, v1: k.h, holes: [{ a: -w / 2, c: w / 2, lo: g, hi: g + h, deep: 0.5, foot: true }], cutsV: [g + 0.5, g + 1.2, k.h - 0.6], dirt: (u, v) => 1 - smooth(0, 1.3, v - g), shade: (u, v) => 1 - 0.3 * (1 - smooth(0, 0.6, k.h - v)) });
  gateLeaves(F, 0, g, w, h, { deep: 0.45 }); for (const s of [-1, 1]) { const n = 8; for (let i = 0; i < n; i++) { const d = i % 2 ? 0.42 : 0.62; F.put('sandstone', s * (w / 2 + d / 2 - 0.02), g + i * h / n, -0.3, d, h / n - 0.008, 0.36, { c: 0.02 }); } F.put('sandstone', s * (w / 2 + 0.12), g - 0.05, 0.02, 0.3, 0.7, 0.34, { c: 0.08, open: false }); }
  const n = 13; for (let i = 0; i < n; i++) { const x = (i + 0.5) / n - 0.5; F.put('sandstone', x * (w + 0.9), g + h - 0.02 + (i === 6 ? 0.03 : 0), -0.3, (w + 0.9) / n - 0.006, 0.58 + (i === 6 ? 0.14 : 0), 0.37 + (i === 6 ? 0.05 : 0), { rz: -x * 0.5, c: 0.018 }); }
  F.moulding('sandstone', -W / 2, W / 2, g + h + 1.0, PROFILE.band); F.moulding('sandstone', -W / 2, W / 2, k.h - 0.38, PROFILE.cornice); for (const s of [-1, 1]) corner(F, s * W / 2, s, g + 0.1, k.h - 0.5, false, ctx.plain);
}
export { TURN, NEXT, block };
