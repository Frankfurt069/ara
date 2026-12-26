// The ground of the Salzwerk: slabs with real joints, broken corners and holes, channel drains, gullies, manholes, the cable duct, the weighbridge, the track let into precast plates, kerb and gutter, floors of the buildings.
// Feet and bullets feel the flat plates of base/ground.js. Nothing here is higher than 12 mm above them, holes are at most 5 cm deep.
import * as THREE from 'three';
import { build as base } from '../../base/ground.js';
import { bench, writing } from '../../salzwerk/shapes.js';
import { models } from '../../salzwerk/models.js';
import { minus, rect, SLAB } from './plan.js';
import { open, thrift } from './shared.js';
const TILE = { outYard: 3.2, outStreet: 3 };

export async function build(ctx, L) {
  const b = bench(ctx, 'ground'), rnd = (b.random = b.at(0).random), { P } = open(ctx, L), m = models(ctx), t = writing(ctx), plain = b.plain, { yard, street, kerb } = P, colliders = base(ctx, L).colliders, lists = new Map();
  // Flat pieces, collected per material and 22 m field, so that a field out of sight costs nothing
  const flat = (mat, r, y, [turn, u0, v0] = [0, 0, 0]) => { const key = `${mat}|${Math.floor((r.x0 + r.x1) / 44)}|${Math.floor((r.z0 + r.z1) / 44)}`, tile = TILE[mat] ?? 1; if (!lists.has(key)) lists.set(key, { mat, pos: [], uv: [] }); const g = lists.get(key), uv = (x, z) => (turn ? [z / tile + u0, x / tile + v0] : [x / tile + u0, -z / tile + v0]); for (const [x, z] of [[r.x0, r.z1], [r.x1, r.z1], [r.x1, r.z0], [r.x0, r.z1], [r.x1, r.z0], [r.x0, r.z0]]) { g.pos.push(x, y, z); g.uv.push(...uv(x, z)); } };
  const inside = (r, q) => r.x0 < q.x1 && r.x1 > q.x0 && r.z0 < q.z1 && r.z1 > q.z0;
  const gutter = rect(P.x0, P.x1, kerb.z + kerb.width / 2, kerb.z + kerb.width / 2 + 0.3), edge = L.kai.edgeX - 0.7;
  const sunk = [...P.drains, ...P.gullies, ...P.ducts, P.scale, P.bed], broken = plain ? [] : [...P.breaks, ...P.holes], holes = [...P.houses, ...sunk, gutter, ...broken];

  // ---- yard: one piece per slab, each with its own place in the picture, turned at random like the broom that brushed it
  const zoneOf = (x, z) => [Math.floor((x + 2) / SLAB), Math.floor((z + 2) / SLAB)], laid = new Map(), lay = (i, j) => { const k = `${i}|${j}`; if (!laid.has(k)) laid.set(k, [rnd() < 0.4 ? 1 : 0, rnd(0, 1), rnd(0, 1)]); return laid.get(k); };
  for (let x = -46; x < edge; x += SLAB) for (let z = -34; z < kerb.z; z += SLAB) {
    const r = rect(Math.max(x, P.x0), Math.min(x + SLAB, edge), Math.max(z, P.z0), Math.min(z + SLAB, kerb.z)); if (r.x1 - r.x0 < 0.01) continue; const near = holes.filter((h) => inside(h, r)); for (const q of minus(r, near)) flat('outYard', q, q.x0 > P.track.x ? yard.y - 0.005 : yard.y, lay(...zoneOf((r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2)));
  }
  // ---- street: lanes as wide as the paver, each with its own cracks
  const lanes = []; for (let z = kerb.z; z < P.z1; z += 4.7) lanes.push(rect(P.x0, edge, z, Math.min(z + 4.7, P.z1), { lay: [1, rnd(0, 1), rnd(0, 1)] })); for (const l of lanes) for (let x = P.x0; x < edge; x += 11) { const r = rect(x, Math.min(x + 11, edge), l.z0, l.z1); for (const q of minus(r, holes.filter((h) => inside(h, r)))) flat('outStreet', q, street.y, l.lay); }
  const layStreet = (z) => (lanes.find((l) => z < l.z1) ?? lanes.at(-1)).lay;
  // Phones: joints as thin strips and still water as flat pools, because their floor has no pattern of its own
  if (plain) {
    const joint = (r) => { for (const q of minus(r, [...P.houses, ...sunk])) flat('swTar', q, yard.y + 0.005); }; for (let x = -42; x < edge; x += SLAB) joint(rect(x - 0.014, x + 0.014, P.z0, kerb.z - 0.2)); for (let z = -30; z < kerb.z - 0.3; z += SLAB) joint(rect(P.x0, edge, z - 0.014, z + 0.014));
    for (const [x, z, r] of L.ground.puddles) { const s = new THREE.Shape(); for (let i = 0; i < 26; i++) { const a = (i / 26) * Math.PI * 2, d = r * 0.8 * (1 + 0.16 * Math.sin(a * 2 + x) + 0.1 * Math.sin(a * 5 + z)); s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * d, (Math.sin(a) * d) / 1.25); } b.add('outPool', new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2).translate(x, L.groundY(x, z) + 0.006, z), { shadow: false }); }
  }
  // Below everything: closes the joints between the pieces
  for (const [r, y] of [[rect(P.x0, edge, P.z0, kerb.z), yard.y], [rect(P.x0, edge, kerb.z, P.z1), street.y]]) for (const q of minus(r, [...P.houses, ...sunk])) flat('swTar', q, y - 0.055);
  if (!plain) { for (const h of P.breaks) damage(b, h, (x, z) => lay(...zoneOf(x, z)), 'outYard'); for (const h of P.holes) damage(b, h, (x, z) => layStreet(z), 'outStreet'); }

  drains(b, P, yard, street); for (const g of P.gullies) gully(b, g, street.y); for (const [x, z] of P.covers) { const y = L.groundY(x, z); if (plain) continue; m.put('manhole', m.at(x, y - 0.058, z, rnd(0, 6))); b.lathe('steel', x, y - 0.03, z, [[0.35, 0], [0.35, 0.034], [0.372, 0.037], [0.395, 0.034], [0.4, 0]], { seg: 40, shadow: false }); }
  duct(b, P, yard, street); scale(b, t, P.scale, street.y); track(b, L, P, flat, colliders); kerbs(b, P, gutter);
  // Floors of the buildings: a cast plate each. Rooms may lay something on it.
  const FLOOR = { siedehalle: 'swHallFloor', kontor: 'swFloor', pumpenhaus: 'swFloor' }; for (const [name, h] of Object.entries(L.buildings)) { const [x0, x1, z0, z1] = h.footprint; b.span(FLOOR[name] ?? 'swFloor', x0 + 0.15, x1 - 0.15, -0.4, h.floorY, z0 + 0.15, z1 - 0.15, { shadow: false }); }
  // Land outside the walls
  const o = L.outside.apron, W = L.bounds; for (const r of [rect(o.x0, W.x0, o.z0, o.z1), rect(W.x0, o.x1, o.z0, W.z0), rect(W.x0, o.x1, W.z1, o.z1)]) b.add('dirt', new THREE.PlaneGeometry(r.x1 - r.x0, r.z1 - r.z0).rotateX(-Math.PI / 2).translate((r.x0 + r.x1) / 2, o.y, (r.z0 + r.z1) / 2), { shadow: false });
  for (const { mat, pos, uv } of lists.values()) { const g = new THREE.BufferGeometry(), n = new Float32Array(pos.length); for (let i = 1; i < n.length; i += 3) n[i] = 1; g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); b.add(mat, g, { uv: mat === 'swTar', shadow: false }); }
  return thrift(b).done({ objects: [...await m.objects(), t.mesh('ground')], colliders });
}

/** A corner that wheels broke off, or a hole in the asphalt: jagged edge, sloping sides, rubble at the bottom. The rest of its square is flat again. */
function damage(b, h, lay, mat) {
  const rnd = b.random, tile = TILE[mat], pts = [], y = h.y, cx = (h.x0 + h.x1) / 2, cz = (h.z0 + h.z1) / 2, hw = (h.x1 - h.x0) / 2, corner = h.kind === 'corner', sx = rnd() < 0.5 ? 1 : -1, sz = rnd() < 0.5 ? 1 : -1, depth = corner ? 0.032 : 0.046;
  if (corner) { const r1 = h.r * rnd(0.9, 1.3), r2 = h.r * rnd(0.9, 1.3), n = 11; pts.push([0.012, 0.012]); for (let i = 0; i <= n; i++) { const k = i / n, bulge = 0.12 + 0.1 * Math.sin(k * 3.1416), w = 1 + bulge * Math.sin(k * Math.PI) + rnd(-0.07, 0.07) * (i > 0 && i < n); pts.push([Math.max(0.012, r1 * (1 - k) * w), Math.max(0.012, r2 * k * w)]); } }
  else { const n = 26; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, r = h.r * (1 + 0.2 * Math.sin(a * 2 + h.seed) + 0.1 * Math.sin(a * 5 + h.seed) + rnd(-0.06, 0.06)); pts.push([Math.cos(a) * r, Math.sin(a) * r * 0.8]); } }
  let out = pts.map(([x, z]) => (corner ? [x * sx, z * sz] : [x, z])); if (THREE.ShapeUtils.area(out.map(([x, z]) => new THREE.Vector2(x, z))) < 0) out.reverse();
  const pos = [], nor = [], uv = [], put = (x, py, z, n, turn) => { const [q, u0, v0] = turn; pos.push(cx + x, py, cz + z); nor.push(...n); const X = cx + x, Z = cz + z; uv.push(...(q ? [Z / tile + u0, X / tile + v0] : [X / tile + u0, -Z / tile + v0])); };
  const tri = (A, B, C, turn, soft = 0) => { const nx = (B[2] - A[2]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[2] - A[2]), ny = (B[0] - A[0]) * (C[2] - A[2]) - (B[2] - A[2]) * (C[0] - A[0]); const up = -ny; const list = up >= 0 || Math.abs(up) < 1e-9 ? [A, B, C] : [A, C, B]; const [p, q, r] = list, u = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], v = [r[0] - p[0], r[1] - p[1], r[2] - p[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n); if (l < 1e-9) return; const N = n.map((k) => k / l); if (soft) { N[0] *= 1 - soft; N[2] *= 1 - soft; const q = Math.hypot(...N); N.forEach((k, i) => (N[i] = k / q)); } for (const w of list) put(w[0], w[1], w[2], N, turn); };
  // Flat rest: per quarter of the square, so that every slab keeps its own picture
  const whole = [[-hw, -hw], [hw, -hw], [hw, hw], [-hw, hw]].map(([x, z]) => new THREE.Vector2(x, z)), hole = out.map(([x, z]) => new THREE.Vector2(x, z));
  if (corner) { for (const [ix, iz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const turn = lay(cx + ix * 0.1, cz + iz * 0.1), mine = ix === sx && iz === sz; if (!mine) { tri([0, y, 0], [ix * hw, y, 0], [ix * hw, y, iz * hw], turn); tri([0, y, 0], [ix * hw, y, iz * hw], [0, y, iz * hw], turn); continue; }
    const q = [[0, 0], [ix * hw, 0], [ix * hw, iz * hw], [0, iz * hw]].map(([x, z]) => new THREE.Vector2(x, z)); if (THREE.ShapeUtils.area(q) < 0) q.reverse(); fill(q, hole, turn); } }
  else fill(whole, hole, lay(cx, cz));
  function fill(shape, cut, turn) { const c = [...cut].reverse(), all = [...shape, ...c]; for (const f of THREE.ShapeUtils.triangulateShape(shape, [c])) tri(...f.map((i) => [all[i].x, y, all[i].y]), turn); }
  // Sides and bottom
  const turn = lay(cx + sx * 0.1, cz + sz * 0.1), mx = out.reduce((s, p) => s + p[0], 0) / out.length, mz = out.reduce((s, p) => s + p[1], 0) / out.length, rings = [[1, 0], [0.955, -depth * 0.62], [0.86, -depth * 0.95], [0.45, -depth * 0.82]], at = (i, k) => { const [f, d] = rings[k], [x, z] = out[i % out.length], w = k === 1 ? rnd(-0.012, 0.012) : 0; return [mx + (x - mx) * (f + w), y + d + (k > 1 ? rnd(-0.006, 0.007) : 0), mz + (z - mz) * (f + w)]; };
  const net = rings.map((_, k) => out.map((_, i) => at(i, k))), n = out.length; for (let k = 0; k < rings.length - 1; k++) for (let i = 0; i < n; i++) { const j = (i + 1) % n; tri(net[k][i], net[k][j], net[k + 1][j], turn, k > 0 ? 0.85 : 0); tri(net[k][i], net[k + 1][j], net[k + 1][i], turn, k > 0 ? 0.85 : 0); } const mid = [mx, y - depth * 0.9, mz]; for (let i = 0; i < n; i++) tri(net[3][i], net[3][(i + 1) % n], mid, turn, 1);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); b.add(mat, g, { uv: false, shadow: false });
  // The pieces that came off, some still in place
  for (let i = 0; i < (corner ? 5 : 4); i++) { const a = rnd(0, 6.28), k = rnd(0.1, corner ? 0.6 : 0.9), s = rnd(0.018, corner ? 0.05 : 0.035), [ox, oz] = out[Math.floor(rnd(0, n - 0.01))]; b.add('outStone', chip(s, rnd), { matrix: b.at(cx + mx + (ox - mx) * k, y - depth * 0.92 + s * 0.28, cz + mz + (oz - mz) * k, a).matrix, shadow: false }); }
}
/** A broken piece of stone, about 2 s long */
export function chip(s, rnd) { const g = new THREE.IcosahedronGeometry(s, 0), p = g.attributes.position, seen = new Map(); for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => v.toFixed(4)).join(); if (!seen.has(k)) seen.set(k, [rnd(0.65, 1.25), rnd(0.35, 0.75), rnd(0.55, 1.05)]); const [a, c, d] = seen.get(k); p.setXYZ(i, p.getX(i) * a, p.getY(i) * c, p.getZ(i) * d); } g.computeVertexNormals(); return g; }

function drains(b, P, yard, street) {
  for (const d of P.drains) {
    const y = d.z0 > P.kerb.z ? street.y : yard.y, x = d.axis === 'x', from = x ? d.x0 : d.z0, to = x ? d.x1 : d.z1, c = x ? (d.z0 + d.z1) / 2 : (d.x0 + d.x1) / 2, put = (mat, s0, s1, y0, y1, a0, a1, o) => b.along(d.axis, mat, s0, s1, y + y0, y + y1, c + a0, c + a1, { shadow: false, ...o });
    put('swShadow', from, to, -0.169, -0.11, -0.114, 0.114); for (const s of [-1, 1]) { put('outStone', from, to, -0.17, -0.0005, Math.min(s * 0.15, s * 0.115), Math.max(s * 0.15, s * 0.115)); put('steel', from, to, -0.05, 0.002, Math.min(s * 0.115, s * 0.108), Math.max(s * 0.115, s * 0.108)); }
    if (b.plain) { put('steel', from, to, -0.03, -0.002, -0.108, 0.108); continue; }
    // Cast gratings of half a metre, slots 22 mm
    const n = Math.round((to - from) / 0.5); for (let i = 0; i < n; i++) { const a = from + i * 0.5 + 0.004, e = a + 0.492, sag = b.random() < 0.12 ? -0.006 : 0; for (const s of [-0.095, 0.095]) put('steel', a, e, -0.026 + sag, -0.001 + sag, s - 0.0125, s + 0.0125, { bevel: 0.0035 }); for (let k = 0; k < 11; k++) put('steel', a + 0.0225 * 2 * k, a + 0.0225 * 2 * k + 0.022, -0.026 + sag, -0.0015 + sag, -0.084, 0.084); }
  }
}
function gully(b, g, y) {
  const x = (g.x0 + g.x1) / 2, z = (g.z0 + g.z1) / 2, o = { shadow: false }; b.box('swShadow', x, y - 0.306, z, 0.46, 0.12, 0.46, o); for (const s of [-1, 1]) { b.box('outStone', x + s * 0.235, y - 0.3, z, 0.03, 0.299, 0.5, o); b.box('outStone', x, y - 0.3, z + s * 0.235, 0.44, 0.299, 0.03, o); }
  for (const s of [-1, 1]) { b.box('steel', x + s * 0.2, y - 0.04, z, 0.04, 0.039, 0.44, { bevel: 0.005, ...o }); b.box('steel', x, y - 0.04, z + s * 0.2, 0.36, 0.039, 0.04, { bevel: 0.005, ...o }); } if (b.plain) return void b.box('steel', x, y - 0.04, z, 0.36, 0.03, 0.36, o);
  for (let i = 0; i < 7; i++) b.box('steel', x - 0.15 + i * 0.05, y - 0.045, z, 0.024, 0.04, 0.36, { bevel: 0.004, ...o }); b.box('steel', x, y - 0.043, z, 0.33, 0.03, 0.026, o);
}
/** Steel plates over the cables between pump house and boiling hall. One was lifted off in the last days and never put back. */
function duct(b, P, yard, street) {
  for (const [i, d] of P.ducts.entries()) { const y = i ? street.y : yard.y, x = (d.x0 + d.x1) / 2, l = d.z1 - d.z0, n = Math.round(l / 0.92), w = l / n, open = i ? -1 : 6; b.span('swShadow', x - 0.285, x + 0.285, y - 0.34, y - 0.3, d.z0 + 0.005, d.z1 - 0.005, { shadow: false }); for (const s of [-1, 1]) { b.span('outStone', x + s * 0.3, x + s * 0.27, y - 0.32, y - 0.0005, d.z0, d.z1, { shadow: false }); b.span('steel', x + s * 0.27, x + s * 0.262, y - 0.04, y + 0.004, d.z0, d.z1, { shadow: false }); }
    for (let k = 0; k < n; k++) { const z = d.z0 + (k + 0.5) * w; if (k === open && !b.plain) { const f = b.at(x + 0.62, y + 0.012, z + 0.18, 0.22); f.box('swChecker', 0, 0, 0, 0.52, 0.008, w - 0.008, { bevel: 0, rotZ: 0.018 }); for (const [q, r, m, sag] of [[-0.17, 0.026, 'swRubber', 0.01], [-0.1, 0.02, 'swRubber', 0.02], [-0.04, 0.02, 'swBlack', 0.03], [0.05, 0.034, 'swRubber', 0], [0.15, 0.015, 'swTeal', 0.02]]) b.cable(m, [x + q, y - 0.24 + r, z - w * 0.7], [x + q * 0.8, y - 0.24 + r, z + w * 0.7], r, { sag, shadow: false }); continue; }
      b.box('swChecker', x, y - 0.006, z, 0.52, 0.009 + (k % 3) * 0.0008, w - 0.006, { shadow: false }); if (!b.plain) for (const s of [-1, 1]) b.add('swShadow', new THREE.CircleGeometry(0.013, 10).rotateX(-Math.PI / 2).translate(x, y + 0.0062 + (k % 3) * 0.0008, z + s * (w / 2 - 0.09)), { shadow: false }); } }
}
/** Weighbridge for lorries: three steel decks in a frame, a gap all around, numbers of the works */
function scale(b, t, r, y) {
  const x = (r.x0 + r.x1) / 2, z = (r.z0 + r.z1) / 2, w = r.x1 - r.x0, d = r.z1 - r.z0, o = { shadow: false }; b.span('swShadow', r.x0 + 0.01, r.x1 - 0.01, y - 0.5, y - 0.4, r.z0 + 0.01, r.z1 - 0.01, o);
  for (const s of [-1, 1]) { b.span('outStone', x + s * w / 2, x + s * (w / 2 - 0.16), y - 0.45, y - 0.0004, r.z0, r.z1, o); b.span('outStone', r.x0 + 0.16, r.x1 - 0.16, y - 0.45, y - 0.0004, z + s * d / 2, z + s * (d / 2 - 0.16), o); b.span('steel', x + s * (w / 2 - 0.16), x + s * (w / 2 - 0.172), y - 0.2, y + 0.004, r.z0 + 0.16, r.z1 - 0.16, o); b.span('steel', r.x0 + 0.172, r.x1 - 0.172, y - 0.2, y + 0.004, z + s * (d / 2 - 0.16), z + s * (d / 2 - 0.172), o); }
  const n = 3, W = (w - 0.38) / n; for (let i = 0; i < n; i++) { const c = r.x0 + 0.19 + (i + 0.5) * W, D = d - 0.38; for (const s of [-1, 1]) b.box('swChecker', c, y - 0.05, z + s * D / 4, W - 0.012, 0.052, D / 2 - 0.004, o); if (b.plain) continue; for (const s of [-1, 1]) for (const q of [-1, 1]) for (const e of [0.08, D / 2 - 0.09]) b.bolt('steel', [c + q * (W / 2 - 0.09), y + 0.002, z + s * e], [0, 1, 0], { r: 0.012, washer: false }); }
  t.put('MAX 40 T', r.x1 - 0.7, y + 0.004, z, -Math.PI / 2, { height: 0.32, color: 0xd9d2bd, pitch: -Math.PI / 2 }); t.put('MAX 40 T', r.x0 + 0.7, y + 0.004, z, Math.PI / 2, { height: 0.32, color: 0xd9d2bd, pitch: -Math.PI / 2 });
}
/** Track let into the ground: grooved rails, precast plates between them, a band of cast concrete outside. A short slope takes it from the yard down to the street. */
function track(b, L, P, flat, colliders) {
  const { x, half, end, ramp } = P.track, r = L.ground.rails, g = r.gauge / 2, yd = P.yard.y, st = P.street.y, top = (z) => (z < ramp[0] ? yd : z > ramp[1] ? st : yd + ((st - yd) * (z - ramp[0])) / (ramp[1] - ramp[0])), plain = b.plain;
  const zs = [P.z0, -30.5, -20, end - 2.24, end, 0, ramp[0], ramp[1], 20, 27, P.z1], strip = (mat, a0, a1, z0, z1, up = 0, o = {}) => { const y0 = top(z0 + 1e-4) + up, y1 = top(z1 - 1e-4) + up, d = 0.12; const c = [[a0, y0, z0], [a1, y0, z0], [a1, y1, z1], [a0, y1, z1]], pos = [], q = (A, B, C, D) => pos.push(...A, ...B, ...C, ...A, ...C, ...D), lo = c.map(([p, h, s]) => [p, h - d, s]); q(c[3], c[2], c[1], c[0]); if (o.sides) { q(lo[3], c[3], c[0], lo[0]); q(c[2], lo[2], lo[1], c[1]); q(lo[3], lo[2], c[2], c[3]); q(c[0], c[1], lo[1], lo[0]); } const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.computeVertexNormals(); b.add(mat, geo, { shadow: false }); };
  // Rail: running face, groove, guard lip. Sections follow the slope.
  const rail = (s, z0, z1, mat) => { const a = x + s * g, out = (k) => (s > 0 ? a - k : a + k), sec = (k0, k1, up, m = mat) => strip(m, Math.min(out(k0), out(k1)), Math.max(out(k0), out(k1)), z0, z1, up, { sides: !plain }); sec(-0.068, 0, 0.008); sec(0, 0.045, -0.034, 'swShadow'); sec(0.045, 0.062, 0.002); };
  for (let i = 0; i < zs.length - 1; i++) { const z0 = zs[i], z1 = zs[i + 1]; if (z1 <= z0) continue; const old = z0 < end - 0.01; for (const s of [-1, 1]) rail(s, z0, z1, old ? 'rust' : 'steel'); }
  const bands = []; for (let z = P.z0; z < P.z1 - 0.01;) { let e = Math.min(z + 1.5, P.z1); for (const k of ramp) if (z < k - 0.01 && e > k - 0.3) e = k; bands.push([z, e]); z = e; }
  for (const [z0, z1] of bands) {
    if (plain) { strip('outStone', x - g + 0.064, x + g - 0.064, z0, z1); } else { strip('outStone', x - g + 0.064, x - 0.004, z0 + 0.005, z1 - 0.005, b.random(-0.004, 0.002), { sides: true }); strip('outStone', x + 0.004, x + g - 0.064, z0 + 0.005, z1 - 0.005, b.random(-0.004, 0.002), { sides: true }); if (b.random() < 0.5) for (const s of [-1, 1]) for (const e of [0.25, 0.75]) b.add('swShadow', new THREE.CircleGeometry(0.026, 12).rotateX(-Math.PI / 2).translate(x + s * 0.34, top(z0 + (z1 - z0) * e) + 0.0035, z0 + (z1 - z0) * e), { shadow: false }); }
    for (const s of [-1, 1]) { const a = x + s * (g + 0.07), c = x + s * half; strip('outStone', Math.min(a, c), Math.max(a, c), z0, z1, 0); }
  }
  // Below the joints of the plates, and the cheeks of the slope towards the lower street
  strip('swTar', x - half, x + half, P.z0, ramp[0], -0.045); strip('swTar', x - half, x + half, ramp[0], ramp[1], -0.045); strip('swTar', x - half, x + half, ramp[1], P.z1, -0.045);
  for (const s of [-1, 1]) { const e = x + s * half, w = 0.5, pos = [], A = [e, yd - 0.001, ramp[0]], B = [e + s * w, st + 0.001, ramp[0]], C = [e, st + 0.001, ramp[1]]; pos.push(...(s > 0 ? [...A, ...C, ...B] : [...A, ...B, ...C])); const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.computeVertexNormals(); b.add('outStone', geo, { shadow: false }); }
  // What feet and wheels feel on the slope
  const pos = [], e0 = x - half - 0.4, e1 = x + half + 0.4, p = [[e0, yd, ramp[0] - 0.2], [e1, yd, ramp[0] - 0.2], [e1, st, ramp[1]], [e0, st, ramp[1]]], low = p.map(([a, , c]) => [a, st - 0.2, c]), q = (A, B, C, D) => pos.push(...A, ...B, ...C, ...A, ...C, ...D); q(p[3], p[2], p[1], p[0]); q(low[0], low[1], low[2], low[3]); q(low[3], low[2], p[2], p[3]); q(low[1], low[0], p[0], p[1]); q(low[0], low[3], p[3], p[0]); q(low[2], low[1], p[1], p[2]);
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.computeVertexNormals(); colliders.push({ geometry: geo, surface: 'concrete' });
}
/** Kerb stones of a metre and a gutter of flat stones */
function kerbs(b, P, gutter) {
  const { kerb, street } = P, rnd = b.random, o = { shadow: false }, skip = [P.bed.x0, P.bed.x1]; for (let x = P.x0; x < P.x1 + 0.6;) { let l = b.plain ? 5.5 : rnd() < 0.12 ? 0.5 : 1; if (x < skip[0] && x + l > skip[0]) l = skip[0] - x; if (x >= skip[0] - 0.01 && x < skip[1]) { x = skip[1]; continue; } l = Math.min(l, P.x1 + 0.7 - x); if (l < 0.05) break;
    const low = rnd(-0.004, 0.003), chipped = !b.plain && rnd() < 0.1; b.box('outStone', x + l / 2, -0.4, kerb.z + rnd(-0.003, 0.003), l - 0.008, 0.4 + kerb.y + low, kerb.width, { bevel: chipped ? 0.035 : 0.016, rotY: rnd(-0.003, 0.003), ...o }); x += l; }
  b.span('swTar', P.x0, skip[0] - 0.03, street.y - 0.08, street.y - 0.02, gutter.z0, gutter.z1, o); b.span('swTar', skip[1] + 0.03, P.x1 + 0.7, street.y - 0.08, street.y - 0.02, gutter.z0, gutter.z1, o);
  for (let x = P.x0; x < P.x1 + 0.5;) { let l = b.plain ? 5.5 : 0.5; if (x < skip[0] && x + l > skip[0]) l = skip[0] - x; if (x >= skip[0] - 0.01 && x < skip[1]) { x = skip[1]; continue; } l = Math.min(l, P.x1 + 0.7 - x); if (l < 0.03) break; b.box('outStone', x + l / 2, street.y - 0.1, (gutter.z0 + gutter.z1) / 2, l - 0.007, 0.1 + rnd(-0.005, 0.001), 0.29, { bevel: 0.006, rotX: 0.02, ...o }); x += l; }
}
