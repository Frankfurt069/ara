// The minimap's ground plan, drawn once from the level data (ctx.world.layout) into two pictures: ground level and everything you can stand on above it.
/** The part of the world on the plan: look.minimap.area of the map, else its bounds with 3 m around them. */
export const areaOf = (L, look) => look?.minimap?.area ?? { x: L.bounds.x0 - 3, z: L.bounds.z0 - 3, w: L.bounds.x1 - L.bounds.x0 + 6, h: L.bounds.z1 - L.bounds.z0 + 6 };
const LARGE = new Set(['container', 'truck', 'wagon', 'forklift']);

function painter(scale, AREA) {
  const canvas = document.createElement('canvas'); canvas.width = Math.ceil(AREA.w * scale); canvas.height = Math.ceil(AREA.h * scale);
  const g = canvas.getContext('2d'); g.setTransform(scale, 0, 0, scale, -AREA.x * scale, -AREA.z * scale); g.lineJoin = 'miter';
  const at = (x, z, rot, fn) => { g.save(); g.translate(x, z); g.rotate(-rot); fn(); g.restore(); }; // rotation.y of the 3D scene turns the other way round on paper
  return { canvas, g, at,
    fill(color, x0, z0, x1, z1) { g.fillStyle = color; g.fillRect(x0, z0, x1 - x0, z1 - z0); },
    box(x, z, l, d, rot, fill, edge, line = 0.22) { at(x, z, rot, () => { g.fillStyle = fill; g.fillRect(-l / 2, -d / 2, l, d); if (edge) { g.strokeStyle = edge; g.lineWidth = line; g.strokeRect(-l / 2 + line / 2, -d / 2 + line / 2, l - line, d - line); } }); },
    line(color, width, ...points) { g.strokeStyle = color; g.lineWidth = width; g.beginPath(); for (let i = 0; i < points.length; i += 2) g[i ? 'lineTo' : 'moveTo'](points[i], points[i + 1]); g.stroke(); },
    walls(list, color, glass, least) {
      for (const w of list) {
        const half = Math.max(least, (w.t ?? 0.4) / 2), piece = (a, b, k, c) => { if (b > a) { g.fillStyle = c; if (w.axis === 'x') g.fillRect(a, w.at - k, b - a, 2 * k); else g.fillRect(w.at - k, a, 2 * k, b - a); } };
        // Openings above head height (hall windows) are wall on a map.
        let from = w.from; for (const [a, b, bottom] of w.openings ?? []) { if (bottom > 2) continue; piece(from, a, half, color); if (bottom > 0.3) piece(a, b, half * 0.45, glass); from = Math.max(from, b); } piece(from, w.to, half, color);
      }
    },
    stairs({ x, z, dir: [dx, dz], width, run }, color, paper) {
      this.fill(paper, Math.min(x - Math.abs(dz) * width / 2, x + dx * run), Math.min(z - Math.abs(dx) * width / 2, z + dz * run), Math.max(x + Math.abs(dz) * width / 2, x + dx * run), Math.max(z + Math.abs(dx) * width / 2, z + dz * run));
      for (let s = 0; s <= run + 0.01; s += run / Math.max(3, Math.round(run / 0.9))) this.line(color, 0.2, x + dx * s - dz * width / 2, z + dz * s - dx * width / 2, x + dx * s + dz * width / 2, z + dz * s + dx * width / 2);
    } };
}

/** -> { ground, upper, scale, area } canvases with `scale` pixels per metre; the top left corner is area.x, area.z. */
export function drawChart(L, scale, AREA = areaOf(L)) {
  const C = { land: '#314b4e', street: '#3f5b5e', water: '#0f5a5b', wave: '#2f8a86', floor: '#12262a', wall: '#dde6e3', glass: '#7fb3ae', heap: '#c9d5d1', heapTop: '#f3f7f6', prop: '#96aca8', large: '#6b8885', edge: '#bccbc7', thin: '#64807d', deck: '#6d8986', basin: '#1d6466', block: '#8a9f9b' };
  const lower = painter(scale, AREA), upper = painter(scale, AREA), all = Object.values(L.buildings ?? {}), G = L.ground, edgeX = L.kai?.edgeX ?? L.bounds.x1, b = L.bounds, areas = G?.areas ?? [];
  { const p = lower, g = p.g;
    p.fill(C.land, b.x0, b.z0, edgeX, b.z1); if (G?.street) p.fill(C.street, b.x0, G.street.z0, edgeX, b.z1); if (G?.kerb) p.line(C.thin, 0.3, b.x0, G.kerb.z, edgeX, G.kerb.z);
    for (const a of areas) if (a.kind === 'street') p.fill(C.street, a.x0, a.z0, a.x1, a.z1);
    if (L.kai) p.fill(C.water, edgeX, AREA.z, AREA.x + AREA.w, AREA.z + AREA.h); if (L.kai) for (let z = AREA.z + 1; z < AREA.z + AREA.h; z += 3) { g.strokeStyle = C.wave; g.lineWidth = 0.25; g.beginPath(); g.moveTo(edgeX + 1, z); g.quadraticCurveTo(edgeX + 1.8, z - 0.8, edgeX + 2.6, z); g.quadraticCurveTo(edgeX + 3.4, z + 0.8, edgeX + 4.2, z); g.stroke(); }
    const r = G?.rails; if (r) for (const k of [-0.5, 0.5]) p.line(C.edge, 0.18, r.x + k * r.gauge, r.z0, r.x + k * r.gauge, r.z1);
    for (const h of L.heaps ?? []) for (const [share, color] of [[1, C.heap], [0.6, C.heapTop]]) { g.fillStyle = color; g.beginPath(); for (let i = 0; i <= 40; i++) { const a = (i / 40) * Math.PI * 2, k = h.r * share * (1 + 0.05 * Math.sin(a * 3 + h.x) + 0.03 * Math.sin(a * 5 + h.z)); g.lineTo(h.x + Math.cos(a) * k, h.z + Math.sin(a) * k); } g.fill(); }
    for (const { footprint: [x0, x1, z0, z1] } of all) p.fill(C.floor, x0, z0, x1, z1);
    // Pits you can stand in, then the houses nobody can enter: a full block, so that they never look like a room.
    for (const a of areas) if (a.kind === 'basin') { p.fill(C.basin, a.x0, a.z0, a.x1, a.z1); p.box((a.x0 + a.x1) / 2, (a.z0 + a.z1) / 2, a.x1 - a.x0, a.z1 - a.z0, 0, 'transparent', C.edge); }
    for (const a of L.blocks ?? []) p.box((a.x0 + a.x1) / 2, (a.z0 + a.z1) / 2, a.x1 - a.x0, a.z1 - a.z0, 0, C.block, C.wall, 0.4);
    for (const x of L.buildings?.siedehalle?.pans ?? []) p.box(x.x, x.z, x.w, x.d, 0, C.large, C.edge); for (const x of L.buildings?.pumpenhaus?.pumps ?? []) p.box(x.x, x.z, 3.4, 1.5, x.rot, C.large, C.edge);
    for (const x of L.props ?? []) { if (x.y) continue; const [l, , d, , shape] = L.kinds[x.kind] ?? [1, 1, 1], q = x.size ?? 1, big = LARGE.has(x.kind); if (shape === 'round') { g.fillStyle = C.prop; g.beginPath(); g.arc(x.x, x.z, (l * q) / 2, 0, 7); g.fill(); } else p.box(x.x, x.z, l * q, d * q, x.rot, big ? C.large : C.prop, big && C.edge); }
    for (const x of [...all.flatMap((x) => x.stairs ?? []), ...(L.foerderbruecke?.stairs ?? [])]) p.stairs(x, C.edge, 'rgb(20 42 45 / .8)');
    const inner = all.flatMap((x) => x.partitions ?? []); p.walls(inner.filter((w) => !(w.y > 1)), C.edge, C.glass, 0.16); p.walls([...(L.perimeter ?? []), ...all.flatMap((x) => x.walls ?? [])].filter((w) => !w.upper), C.wall, C.glass, 0.34);
    const br = L.foerderbruecke; if (br) { const z0 = br.z - br.width / 2, z1 = br.z + br.width / 2; p.fill('rgb(109 137 134 / .55)', br.x0, z0, br.x1, z1); p.line(C.edge, 0.22, br.x0, z0, br.x1, z0); p.line(C.edge, 0.22, br.x0, z1, br.x1, z1); } }
  { const p = upper, br = L.foerderbruecke;
    for (const x of [...all.flatMap((k) => [...(k.slabs ?? []), k.balcony, ...(k.catwalks ?? [])]), br && { x0: br.x0, x1: br.x1, z0: br.z - br.width / 2, z1: br.z + br.width / 2 }].filter(Boolean)) { p.fill(C.deck, x.x0, x.z0, x.x1, x.z1); p.box((x.x0 + x.x1) / 2, (x.z0 + x.z1) / 2, x.x1 - x.x0, x.z1 - x.z0, 0, 'transparent', C.edge); }
    for (const x of [...all.flatMap((x) => x.stairs ?? []), ...(br?.stairs ?? [])]) p.stairs(x, C.wall, C.floor);
    p.walls(all.flatMap((x) => x.partitions ?? []).filter((w) => w.y > 1), C.wall, C.glass, 0.18); p.walls(all.flatMap((x) => x.walls ?? []).filter((w) => w.upper && !w.facade), C.wall, C.glass, 0.34); }
  return { ground: lower.canvas, upper: upper.canvas, scale, area: AREA };
}
