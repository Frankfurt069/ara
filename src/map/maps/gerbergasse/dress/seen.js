// Which details can be seen from where, worked out beforehand by tools/maps/gerbergasse/see.mjs with rays against the walls: the quarter is narrow, so most of it is always
// hidden behind houses. The map is cut into cells of 6 m for the camera (and one storey for the loft); each has a list of the batches that no ray reached. A batch the table does not know is always drawn.
import table from './seen.json';
export const EYE = 6, PLANTS = 26, FULL = 9, REACH = { green: PLANTS, iron: 24, bottle: 20, brass: 24, cheese: 24, sausage: 24, hoop: 28 }, columns = (B) => Math.ceil((B.x1 - B.x0) / EYE), cellAt = (B, p, L) => { const i = Math.floor((p.x - B.x0) / EYE), j = Math.floor((p.z - B.z0) / EYE); if (p.x < B.x0 || p.x > B.x1 || p.z < B.z0 || p.z > B.z1 || p.y > L.groundY(p.x, p.z) + 6.2) return -1; return (j * columns(B) + i) * 2 + (p.y > L.groundY(p.x, p.z) + 3.1 ? 1 : 0); };
export function seen(ctx, L, plain) {
  const T = table[plain ? 'phone' : 'pc'] ?? {}, names = new Map((T.names ?? []).map((n, i) => [n, i])); let list = null, last = -2;
  return () => {
    const p = ctx.camera?.position; if (!p) return; if (!list) { list = ctx.map.root.children.filter((o) => o.isMesh && /^static [^|]+\|m\d\|m\d\|/.test(o.name)).map((o) => { if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); return { o, n: names.get(o.name.slice(7)) ?? -1, reach: REACH[o.name.slice(7).split('|')[0]] ?? 0, near: /^static props2?\|/.test(o.name) && !plain, far: /^static props2?\.far\|/.test(o.name) }; }); if (!list.length) { list = null; return; } for (const e of list) if (e.near || e.far) { e.o.geometry.computeBoundingBox(); e.box = e.o.geometry.boundingBox; } }
    const c = cellAt(L.bounds, p, L), hide = c < 0 ? null : T.hidden?.[c]; if (c !== last) { last = c; const set = new Set(hide ?? []); for (const e of list) e.show = !set.has(e.n); }
    for (const e of list) { let on = e.show; if (on && e.reach) { const s = e.o.geometry.boundingSphere; on = p.distanceTo(s.center) < s.radius + e.reach; } if (on && e.box) on = (e.box.distanceToPoint(p) < FULL) === e.near; e.o.visible = on; }
  };
}
