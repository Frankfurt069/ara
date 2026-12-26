// Simple version of what belongs to the building and stops nobody: roof frames, lane lines, fixtures on the walls. parts/structure.js replaces it.
const TURN = { east: 1, west: 1, north: 0, south: 0 };
export function build(ctx, L) {
  const b = ctx.map.builder(), quiet = { collide: false };
  for (const f of L.buildings.halle.frames) { const len = f.z1 - f.z0; b.box('concrete', f.x, f.y - f.depth, (f.z0 + f.z1) / 2, f.width, f.depth, len, quiet); b.box('concrete', f.x, 0, f.z1 - f.post / 2, f.width, f.y, f.post, quiet); b.box('concrete', f.x, L.buildings.halle.upperY, f.z0 + f.post / 2, f.width, f.y - L.buildings.halle.upperY, f.post, quiet); }
  // Dark lines on the floor of the basin show the lanes; a teal band runs around its edge.
  const { x0, x1, z0, z1, shallow, deep, lanes, rim } = L.basin, long = x1 - x0, tilt = Math.atan2(deep - shallow, long);
  for (const z of lanes) b.box('tileDark', 1, (shallow + deep) / 2 - 0.035, z, long - 4.6, 0.02, 0.25, { ...quiet, bevel: 0, rotZ: tilt });
  for (const s of [-1, 1]) { b.box('tileTeal', 0, 0, s * (z1 + rim / 2), long + rim * 2, 0.02, rim, { ...quiet, bevel: 0.005 }); b.box('tileTeal', s * (x1 + rim / 2), 0, 0, rim, 0.02, z1 - z0, { ...quiet, bevel: 0.005 }); }
  for (const { x, y, z, size: [w, h, d], face, mat } of L.fixtures) { const s = face === 'west' || face === 'north' ? -1 : 1; b.box(mat, TURN[face] ? x + s * d / 2 : x, y - h / 2, TURN[face] ? z : z + s * d / 2, w, h, d, { ...quiet, rotY: TURN[face] ? Math.PI / 2 : 0, bevel: 0.02 }); }
  return b.result();
}
