// What lies in the open ground of the Salzwerk and why. Plain numbers, taken from layout.js wherever something there stands on it. No three.js.
// The yard is cast in slabs of 4 x 4 m (joints at 4k + 2, where the weeds of vegetation.js grow), the street is asphalt laid in lanes, the track runs in precast plates.
export const SLAB = 4;
export const rect = (x0, x1, z0, z1, more = {}) => ({ x0, x1, z0, z1, ...more });
export const around = (x, z, w, d, more) => rect(x - w / 2, x + w / 2, z - d / 2, z + d / 2, more);
const hit = (r, x, z, m = 0) => x > r.x0 - m && x < r.x1 + m && z > r.z0 - m && z < r.z1 + m;
/** rectangle minus rectangles -> rectangles */
export function minus(r, holes) {
  let list = [r]; for (const h of holes) list = list.flatMap((a) => {
    if (h.x0 >= a.x1 || h.x1 <= a.x0 || h.z0 >= a.z1 || h.z1 <= a.z0) return [a]; const z0 = Math.max(a.z0, h.z0), z1 = Math.min(a.z1, h.z1);
    return [rect(a.x0, a.x1, a.z0, h.z0), rect(a.x0, a.x1, h.z1, a.z1), rect(a.x0, h.x0, z0, z1), rect(h.x1, a.x1, z0, z1)].filter((q) => q.x1 - q.x0 > 1e-4 && q.z1 - q.z0 > 1e-4);
  }); return list;
}
/** Everything that stands on the ground: [x, z, half length, half depth, cos, sin, height] */
export function standing(L) {
  const out = L.props.filter((p) => !p.y).map((p) => { const [w, h, d] = L.kinds[p.kind], s = p.size ? p.size / (p.kind === 'crate' ? 1.2 : 1) : 1; return [p.x, p.z, (w * s) / 2, (d * s) / 2, Math.cos(p.rot), Math.sin(p.rot), h, p.kind]; }), c = L.kai.crane;
  out.push([c.x, c.z, c.size / 2, c.size / 2, 1, 0, 6, 'crane']); for (const x of L.foerderbruecke.supports) for (const s of [-1.05, 1.05]) out.push([x, L.foerderbruecke.z + s, 0.45, 0.45, 1, 0, 5, 'support']); return out;
}
/** Walls as boxes without the openings a foot can pass */
export function wallBoxes(L) {
  const out = []; for (const w of [...L.perimeter, ...Object.values(L.buildings).flatMap((b) => b.walls)]) {
    if (w.y > 0) continue; let cur = w.from; const put = (a, c) => c - a > 0.05 && out.push(w.axis === 'x' ? rect(a, c, w.at - w.t / 2, w.at + w.t / 2) : rect(w.at - w.t / 2, w.at + w.t / 2, a, c)); for (const [a, c, lo] of w.openings) if (lo < 0.1) { put(cur, a); cur = c; } put(cur, w.to);
  } return out;
}
export function plan(L, rnd) {
  const { yard, street, kerb, rails: r } = L.ground, { x0, z0, z1 } = L.bounds, x1 = L.kai.edgeX - 0.72, houses = Object.values(L.buildings).map(({ footprint: [a, b, c, d] }) => rect(a + 0.17, b - 0.17, c + 0.17, d - 0.17)), things = standing(L);
  const free = (x, z, m) => !houses.some((h) => hit(h, x, z, 0.5 + m)) && x > x0 + m && x < x1 - m && things.every(([px, pz, w, d, c, s]) => { const dx = x - px, dz = z - pz; return Math.abs(dx * c - dz * s) > w + m || Math.abs(dx * s + dz * c) > d + m; }) && L.heaps.every((h) => Math.hypot(x - h.x, z - h.z) > h.r + m);
  // The track: rail grooves, plates between and beside the rails. It ends in front of the crane, whose foundation was set on the old line.
  const g = r.gauge / 2, track = { x: r.x, half: g + 0.5, end: L.kai.crane.z + L.kai.crane.size / 2 + 0.02, ramp: [kerb.z + kerb.width / 2, kerb.z + kerb.width / 2 + 3.2] };
  const bed = rect(r.x - track.half, r.x + track.half, z0, z1);
  // Channel drains of the layout as strips
  const drains = L.ground.drains.map(([x, z, l, rot]) => (Math.abs(Math.sin(rot)) > 0.5 ? around(x, z, 0.3, l, { axis: 'z' }) : around(x, z, l, 0.3, { axis: 'x' })));
  // Weighbridge for lorries, let into the street
  const scale = around(20, 25.2, 9, 3);
  // Cable duct from the Pumpenhaus to the Siedehalle, covered with steel plates
  const ducts = [rect(-29.8, -29.2, -7.7, kerb.z - kerb.width / 2), rect(-29.8, -29.2, kerb.z + kerb.width / 2, 15.75)];
  // Street gullies at the kerb, manholes where the drains meet
  const gullies = [-38, -17.4, 8.2, 25.6].map((x) => around(x, kerb.z + kerb.width / 2 + 0.55, 0.5, 0.5));
  const covers = [[-8.8, 4.6], [-10, -26.2], [16.4, 3.2], [-33, 13.4], [-16, 23.8], [33.2, 13.8], [-1.2, 27.2], [9.6, 16.4]].filter(([x, z]) => free(x, z, 0.1));
  // Broken corners of slabs, where wheels cross the joints; holes in the asphalt
  const cross = []; for (let x = -42; x < x1; x += SLAB) for (let z = -30; z < kerb.z - 1.2; z += SLAB) if (x > x0 + 1 && free(x, z, 0.5) && !hit(bed, x, z, 0.5) && ![...drains, ...ducts].some((d) => hit(d, x, z, 0.5))) cross.push([x, z]);
  const breaks = []; while (breaks.length < 15 && cross.length) { const [x, z] = cross.splice(Math.floor(rnd(0, cross.length - 0.01)), 1)[0]; if (breaks.every((b) => Math.hypot(b.x - x, b.z - z) > 5)) breaks.push({ x, z, r: rnd(0.24, 0.44), y: yard.y, ...around(x, z, 1.2, 1.2), kind: 'corner', seed: rnd(0, 40) }); }
  const holes = [[-24.2, 13.6, 0.5], [4.6, 17, 0.62], [30.8, 20.9, 0.55], [-14, 27.6, 0.45], [8.4, 31.6, 0.5], [-38, 13.2, 0.42], [23.2, 21, 0.4]].filter(([x, z, q]) => free(x, z, 0.2) && !hit(scale, x, z, 1)).map(([x, z, q]) => ({ x, z, r: q, y: street.y, ...around(x, z, 1.6, 1.6), kind: 'hole', seed: rnd(0, 40) }));
  // Tyre tracks: [points, half track width, tyre width, strength]. Lorries from gate 1 over the scale to the docks, wheel loader and forklift between the heaps, the hall and the street.
  const tracks = [
    [[[-43.6, 15.7], [-36, 14.4], [-27, 14.2], [-20, 17.6], [-7.4, 17.4], [2, 21], [11, 24.6], [20, 25.2], [28.4, 26.2], [34, 28.6]], 0.95, 0.42, 0.9],
    [[[-43.6, 15.9], [-34, 13.9], [-24, 15.2], [-15.6, 16.7], [-6, 19.4], [6, 21.6], [16, 21.8], [24.6, 21.2], [33, 27], [36, 31]], 0.95, 0.42, 0.7],
    [[[34, 28.6], [24, 30.6], [10, 30.9], [-4, 28.8], [-15, 28.6], [-20.8, 24], [-22, 17.4], [-30, 14.8], [-43.6, 15.4]], 0.95, 0.42, 0.75],
    [[[-18, -7], [-17.4, -1], [-13, 0.4], [-9, 5.6], [-3.4, 7.8], [1.5, 7]], 0.72, 0.36, 0.9], [[[1.8, 2.2], [0, -4.4], [-3.4, -7.4], [-9, -8.6], [-18.4, -6.6]], 0.72, 0.36, 0.8], [[[-1.6, -17.6], [1, -19.5], [2.8, -20.4]], 0.72, 0.36, 0.7],
    [[[-9.6, -20.6], [-7, -18], [-7.4, -8.4], [-11, 3.6], [-9.6, 10.6], [-6.4, 16.4], [-3, 20]], 0.48, 0.18, 0.75], [[[-32, -7.4], [-31.6, -3], [-28.4, 3], [-24, 6.6], [-16, 7.4], [-12.6, 11], [-13.6, 15.6]], 0.48, 0.18, 0.75], [[[13, -4.6], [20.6, 0.4], [26, 5.4], [31, 5.8], [36, 6.6], [37, 14], [32.4, 19.4]], 0.48, 0.18, 0.7],
  ];
  return { x0, x1, z0, z1, yard, street, kerb, houses, things, track, bed, drains, scale, ducts, gullies, covers, breaks, holes, tracks, free };
}
