// Helpers to write a layout.js. Pure data, no three.js and no browser, because the checks read layouts in plain node.
// Metres, Y up, +X east, +Z south, yaw 0 looks north, positive yaw turns left. Format: docs/MAPS.md
const inside = (r, x, z) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1;

/** Openings in a row: [from, to, bottom, top, kind], measured along the wall axis and up from the wall's own y. kind: window door gate */
export const row = (from, count, step, width, bottom, top, kind = 'window') => Array.from({ length: count }, (_, i) => [from + i * step, from + i * step + width, bottom, top, kind]);
export const door = (from, width = 1.5, top = 2.4) => [from, from + width, 0, top, 'door'];
/** A straight wall. axis 'x' runs west to east at z = at, axis 'z' north to south at x = at. more: { y, t, trim, upper } */
export const wall = (mat, axis, at, from, to, h, openings = [], more = {}) => ({ mat, axis, at, from, to, y: 0, h, t: 0.4, trim: 'concrete', openings: [...openings].sort((a, b) => a[0] - b[0]), ...more });
/** const crate = item('props', 'crate'); crate(x, z, rot, { y, size, mat }) */
export const item = (part, kind) => (x, z, rot = 0, more = {}) => ({ part, kind, x, z, rot, y: 0, ...more });

/** Height of a ground area at a place. y2 makes a ramp: y at the low end of `axis`, y2 at the high end. */
export const heightOf = (a, x, z) => (a.y2 == null ? a.y : a.axis === 'z' ? a.y + (a.y2 - a.y) * (z - a.z0) / (a.z1 - a.z0) : a.y + (a.y2 - a.y) * (x - a.x0) / (a.x1 - a.x0));

/**
 * Fills in what every layout has and adds the three questions the systems ask.
 * ground.areas must not overlap. A building with floorY has its own floor there; without floorY the areas below it are the floor.
 * zones: [name, x0, x1, z0, z1, y0?, y1?], the first match wins, `zone` is the name of the rest.
 */
export function makeLayout(d) {
  const { x0, x1, z0, z1 } = d.bounds, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, low = d.bottom ?? -0.12;
  // Invisible walls around everything, felt by bodies only, so that no jump and no gap leads out of the map.
  const fence = [[x0, low, cz, 0.6, 40, z1 - z0], [x1, low, cz, 0.6, 40, z1 - z0], [cx, low, z0, x1 - x0, 40, 0.6], [cx, low, z1, x1 - x0, 40, 0.6]];
  const props = d.props ?? [], buildings = d.buildings ?? {}, zones = d.zones ?? [], layout = {
    seed: 7, bottom: -0.12, perimeter: [], blocks: [], heaps: [], kinds: {}, lamps: [], lanes: {}, solids: [], goals: {}, surfaces: [], views: {}, ...d, clips: [...fence, ...(d.clips ?? [])], props, buildings, zones,
    groundY(x, z) {
      for (const b of Object.values(buildings)) { const [x0, x1, z0, z1] = b.footprint; if (b.floorY != null && x > x0 && x < x1 && z > z0 && z < z1) return b.floorY; }
      const a = d.ground.areas.find((q) => inside(q, x, z)); return a ? heightOf(a, x, z) : 0;
    },
    zoneAt: (x, z, y = 0) => zones.find(([, x0, x1, z0, z1, y0 = -Infinity, y1 = Infinity]) => x > x0 && x < x1 && z > z0 && z < z1 && y >= y0 && y < y1)?.[0] ?? d.zone ?? d.name,
    propsOf: (part, kind) => props.filter((p) => p.part === part && (!kind || p.kind === kind)),
  };
  return layout;
}
