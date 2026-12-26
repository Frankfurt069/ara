// Site plan of the map, drawn as vectors from the level data (ctx.world.layout), so it always matches the map and stays sharp at 4K.
// One unit is one metre: x = east, y = south. Everything static is merged into a few paths.
// The lines of style.css are made for a plan 95 m wide; a smaller map gets thinner lines, smaller words and smaller marks (unit < 1).
const WIDTH = 95, SHAPE = 95 / 72;
/** look.plan of the map: { view: { x, y, w, h }, labels: { name: [x, z, turn] } }. Without a view: the bounds and 1.5 m around them, in the shape of the screens. */
function sheet(L, look) {
  const b = L.bounds, own = look?.plan?.view; let v = own; if (!v) { const w0 = b.x1 - b.x0 + 3, h0 = b.z1 - b.z0 + 3, w = Math.max(w0, h0 * SHAPE), h = w / SHAPE; v = { x: (b.x0 + b.x1 - w) / 2, y: (b.z0 + b.z1 - h) / 2, w, h }; }
  const names = {}; if (!look?.plan?.labels) for (const [name, x0, x1, z0, z1] of L.zones) names[name] = [(x0 + x1) / 2, (z0 + z1) / 2]; return { view: v, labels: look?.plan?.labels ?? names, unit: v.w / WIDTH };
}
const f = (n) => Math.round(n * 100) / 100;
const box = (x0, z0, x1, z1) => `M${f(x0)} ${f(z0)}H${f(x1)}V${f(z1)}H${f(x0)}z`;
/** Rectangle of length l and depth d around x, z, turned like rotation.y in the 3D scene. */
function turned(x, z, l, d, rot = 0) {
  const c = Math.cos(rot), s = Math.sin(rot), at = (a, b) => `${f(x + a * c + b * s)} ${f(z - a * s + b * c)}`;
  return `M${at(-l / 2, -d / 2)}L${at(l / 2, -d / 2)}L${at(l / 2, d / 2)}L${at(-l / 2, d / 2)}z`;
}
const circle = (x, z, r) => `M${f(x - r)} ${f(z)}a${f(r)} ${f(r)} 0 1 0 ${f(2 * r)} 0a${f(r)} ${f(r)} 0 1 0 ${f(-2 * r)} 0z`;
function heap({ x, z, r }, share, seed) { // contour line of a salt heap, slightly uneven
  let d = ''; const n = 28; const at = (i) => { const a = (i / n) * Math.PI * 2, k = r * share * (1 + 0.06 * Math.sin(a * 3 + seed) + 0.035 * Math.sin(a * 5 + seed * 2.3)); return [x + Math.cos(a) * k, z + Math.sin(a) * k]; };
  for (let i = 0; i < n; i++) { const [ax, az] = at(i), [bx, bz] = at(i + 1), mx = f((ax + bx) / 2), mz = f((az + bz) / 2); d += i ? `Q${f(ax)} ${f(az)} ${mx} ${mz}` : `M${mx} ${mz}`; } const [ax, az] = at(0), [bx, bz] = at(1); return `${d}Q${f(ax)} ${f(az)} ${f((ax + bx) / 2)} ${f((az + bz) / 2)}z`;
}
function walls(list, half) {
  let solid = '', glass = '';
  for (const w of list) {
    if (w.upper) continue; const t = Math.max(half, (w.t ?? 0.4) / 2), piece = (a, b, k) => (w.axis === 'x' ? box(a, w.at - k, b, w.at + k) : box(w.at - k, a, w.at + k, b)); let from = w.from;
    for (const [a, b, bottom, , kind] of w.openings ?? []) { if (a < from) continue; if (a > from) solid += piece(from, a, t); if (kind === 'window' || bottom > 0.5) glass += piece(a, b, t * 0.4); from = b; }
    if (w.to > from) solid += piece(from, w.to, t);
  }
  return [solid, glass];
}
function stairs(x, z, [dx, dz], width, run) {
  let d = ''; const n = Math.max(3, Math.round(run / 0.55));
  for (let i = 0; i <= n; i++) { const k = (run * i) / n, px = x + dx * k, pz = z + dz * k; d += `M${f(px - (dz * width) / 2)} ${f(pz - (dx * width) / 2)}L${f(px + (dz * width) / 2)} ${f(pz + (dx * width) / 2)}`; }
  return d + turned(x + (dx * run) / 2, z + (dz * run) / 2, dx ? run : width, dx ? width : run);
}
function drawStatic(s, L, labels, { view: V, labels: LABELS, unit: u }) {
  const g = L.ground, parts = [], add = (cls, d) => d && parts.push(s('path', { class: `plan__${cls}`, d })), all = Object.values(L.buildings), b = L.buildings, br = L.foerderbruecke, k = L.kinds, edge = L.kai?.edgeX ?? L.bounds.x1, B = L.bounds, areas = g.areas ?? [], rect = (a) => box(a.x0, a.z0, a.x1, a.z1);
  const west = L.kai ? V.x : B.x0, north = L.kai ? V.y : B.z0, south = L.kai ? V.y + V.h : B.z1; add('land', box(west, north, edge, south)); add('street', (g.street ? box(west, g.street.z0, edge, south) : '') + areas.filter((a) => a.kind === 'street').map(rect).join('')); if (L.kai) add('water', box(edge, north, V.x + V.w, south));
  let waves = ''; if (L.kai) for (let z = -35; z < 36; z += 1.7) waves += `M${edge + 0.8} ${f(z)}q.6 -.5 1.2 0t1.2 0t1.2 0`; add('waves', waves);
  if (g.kerb && g.rails) add('thin', `M-44 ${g.kerb.z}H${edge}` + [-1, 1].map((i) => `M${f(g.rails.x + (i * g.rails.gauge) / 2)} ${g.rails.z0}V${g.rails.z1}`).join('')); let ties = ''; if (g.rails) for (let z = g.rails.z0; z < g.rails.z1; z += 1.4) ties += `M${g.rails.x - 1.2} ${f(z)}h2.4`; add('ties', ties);
  add('heap', (L.heaps ?? []).map((h, i) => heap(h, 1, i * 1.7)).join('')); add('contour', (L.heaps ?? []).map((h, i) => heap(h, 0.72, i * 1.7 + 0.4) + heap(h, 0.44, i * 1.7 + 0.8) + heap(h, 0.18, i * 1.7 + 1.2)).join(''));
  add('floor', all.map((x) => { const [x0, x1, z0, z1] = x.footprint; return box(x0, z0, x1, z1); }).join(''));
  // Pits you can stand in are blue, houses nobody can enter are solid with a thin line around them.
  add('water', areas.filter((a) => a.kind === 'basin').map(rect).join('')); add('thin', areas.filter((a) => a.kind === 'basin').map(rect).join('')); add('large', (L.blocks ?? []).map(rect).join(''));
  add('fixture', (b.siedehalle?.pans ?? []).map((p) => turned(p.x, p.z, p.w, p.d)).join('') + (b.pumpenhaus?.pumps ?? []).map((p) => turned(p.x, p.z, 3.4, 1.5, p.rot) + circle(p.x, p.z, 0.75)).join('') + all.flatMap((h) => h.catwalks ?? []).map(rect).join('') + (L.kai?.crane ? circle(L.kai.crane.x, L.kai.crane.z, 1.1) : ''));
  const large = new Set(['container', 'truck', 'wagon', 'forklift']), prop = (p) => { const [l, , d, , shape] = k[p.kind] ?? [1, 1, 1], q = p.size ?? 1; return shape === 'round' ? circle(p.x, p.z, (l * q) / 2) : turned(p.x, p.z, l * q, d * q, p.rot); }, low = L.props.filter((p) => !p.y);
  add('small', low.filter((p) => !large.has(p.kind)).map(prop).join('')); add('large', low.filter((p) => large.has(p.kind)).map(prop).join(''));
  add('ribs', low.filter((p) => p.kind === 'container').map((p) => { let d = ''; for (let i = -2; i <= 2; i++) { const c = Math.cos(p.rot), n = Math.sin(p.rot); d += turned(p.x + i * c, p.z - i * n, 0.02, 1.7, p.rot); } return d; }).join(''));
  add('steps', [...all.flatMap((x) => x.stairs ?? []), ...(br?.stairs ?? [])].map((t) => stairs(t.x, t.z, t.dir, t.width, t.run)).join(''));
  const [inner] = walls(all.flatMap((h) => h.partitions ?? []).filter((w) => w.y == null || w.y < 1), 0.12); add('inner', inner); const [solid, glass] = walls([...L.perimeter, ...all.flatMap((x) => x.walls ?? [])], 0.28 * Math.max(u, 0.6)); add('glass', glass); add('wall', solid);
  if (br) { add('bridge', box(br.x0, br.z - br.width / 2, br.x1, br.z + br.width / 2)); let t = ''; for (let x = br.x0; x < br.x1 - 0.1; x += 2) t += `M${x} ${f(br.z - br.width / 2)}l1 ${br.width}l1 ${-br.width}`; add('truss', t); }
  if (labels) parts.push(s('g', { class: 'plan__labels' }, Object.entries(LABELS).map(([name, [x, y, turn]]) => s('text', { x, y, transform: turn && `rotate(${turn} ${x} ${y})` }, name))), s('path', { class: 'plan__scale', d: `M${f(V.x + 3 * u)} ${f(V.y + V.h + 2.2 * u)}v${f(0.9 * u)}h10v${f(-0.9 * u)}` }), s('text', { class: 'plan__scaletext', x: f(V.x + 10 + 3.8 * u), y: f(V.y + V.h + 3.2 * u) }, '10 m'));
  if (u !== 1) for (const p of parts) thin(p, u);
  return parts;
}
/** Line widths and letters of style.css times the unit, written into the element because style.css only knows one size. */
const LINES = { waves: 0.14, thin: 0.16, ties: 0.28, contour: 0.13, fixture: 0.18, large: 0.16, ribs: 0.12, steps: 0.14, bridge: 0.2, truss: 0.1, scale: 0.16 };
function thin(el, u) {
  const own = el.getAttribute('class')?.replace('plan__', ''); if (own === 'labels') for (const t of el.children) Object.assign(t.style, { fontSize: `${f(1.75 * Math.max(u, 0.5))}px`, strokeWidth: `${f(0.5 * u)}px` });
  else if (own === 'scaletext') el.style.fontSize = `${f(1.5 * Math.max(u, 0.5))}px`; else if (LINES[own]) el.style.strokeWidth = `${(LINES[own] * u).toFixed(3)}px`;
}

const grain = (x, z, r) => `M${f(x)} ${f(z - r)}L${f(x + r)} ${f(z)}L${f(x)} ${f(z + r)}L${f(x - r)} ${f(z)}z`;
const cross = (x, z, r) => `M${f(x - r)} ${f(z - r)}L${f(x + r)} ${f(z + r)}M${f(x + r)} ${f(z - r)}L${f(x - r)} ${f(z + r)}`;
export const planMarks = { grain, cross };

/** createPlan(ui) -> { el, show(log, { replay }), me(player), focus(roundIndex | null), zoom(points) } or null while the level has no plan data. */
export function createPlan(ui, { labels = true } = {}) {
  const { s } = ui.dom, { layout: L, look, info } = ui.ctx.world ?? {}; if (!L?.buildings || !L.ground) return null;
  const page = sheet(L, look), VIEW = page.view, unit = page.unit, SIZE = 0.95 * unit;
  const route = s('g', { class: 'plan__route' }), slice = s('path', { class: 'plan__slice' }), rays = s('path', { class: 'plan__rays' }), marks = s('g', { class: 'plan__marks' });
  const me = s('g', { class: 'plan__me', hidden: true }, s('g', { transform: `scale(${f(unit)})` }, s('path', { class: 'plan__cone', d: 'M0 0L-6 -10.4A12 12 0 0 1 6 -10.4z' }), s('path', { class: 'plan__arrow', d: 'M0 -2L1.45 1.5L0 .75L-1.45 1.5z' })));
  const full = `${VIEW.x} ${VIEW.y} ${VIEW.w} ${VIEW.h + (labels ? 4 * unit : 0)}`, el = s('svg', { class: 'plan', viewBox: full, preserveAspectRatio: labels ? 'xMinYMin' : 'xMidYMid', role: 'img', 'aria-label': `Lageplan ${info?.of ?? 'des Salzwerks'}` }, drawStatic(s, L, labels, page), route, slice, rays, marks, me);
  const fine = (el, w) => { if (unit !== 1 && labels) el.style.strokeWidth = `${(w * unit).toFixed(3)}px`; return el; }; fine(slice, 0.34); fine(rays, 0.13);
  let log = null, dots = [];
  const line = (life, from = -Infinity, to = Infinity) => { let d = ''; for (let i = 0; i < life.t.length; i++) if (life.t[i] >= from && life.t[i] <= to) d += `${d ? 'L' : 'M'}${f(life.x[i])} ${f(life.z[i])}`; return d; };
  /** The line grows with the clock of the match, so it reaches every mark when the mark appears. */
  function grow(path, life, total, ms) {
    const n = life.t.length, len = [0]; for (let i = 1; i < n; i++) len[i] = len[i - 1] + Math.hypot(life.x[i] - life.x[i - 1], life.z[i] - life.z[i - 1]); const all = len[n - 1]; if (!all) return;
    const keys = [{ offset: 0, strokeDashoffset: 1 }], every = Math.max(1, Math.floor(n / 40)); for (let i = 0; i < n; i += every) keys.push({ offset: Math.min(1, life.t[i] / total), strokeDashoffset: 1 - len[i] / all }); keys.push({ offset: Math.min(1, life.t[n - 1] / total), strokeDashoffset: 0 }, { offset: 1, strokeDashoffset: 0 });
    path.setAttribute('pathLength', 1); path.setAttribute('stroke-dasharray', '1 1'); path.animate(keys, { duration: ms, fill: 'backwards' }).onfinish = () => { path.removeAttribute('stroke-dasharray'); path.removeAttribute('pathLength'); };
  }
  return {
    el,
    show(next, { replay = 0 } = {}) {
      log = next; const total = Math.max(1, log.time), size = SIZE * (log.kills.length > 250 ? 0.68 : log.kills.length > 120 ? 0.82 : 1); this.focus(null);
      route.replaceChildren(...log.lives.filter((l) => l.t.length > 1).map((l) => { const p = fine(s('path', { d: line(l) }), 0.24); if (replay) grow(p, l, total, replay); return p; }));
      dots = [...log.kills.map((k) => [k, 'kill']), ...log.deaths.map((d) => [d, 'death'])].filter(([e]) => e.x != null).map(([e, kind]) => {
        const p = s('path', { class: `plan__${kind}${e.headshot ? ' is-head' : ''}`, d: kind === 'kill' ? grain(e.x, e.z, e.headshot ? size * 1.25 : size) : cross(e.x, e.z, SIZE) }), title = s('title', {}, kind === 'kill' ? `Abschuss nach ${ui.names.clock(e.t)}` : `Ausfall nach ${ui.names.clock(e.t)}`); fine(p, kind === 'kill' ? (e.headshot ? 0.3 : 0.22) : 0.5).append(title);
        if (replay) p.animate([{ opacity: 0, transform: 'scale(2.6)' }, { opacity: 1, transform: 'none' }], { duration: 260, delay: (e.t / total) * replay, fill: 'backwards', easing: 'cubic-bezier(.2,.8,.2,1)' }); return { e, p };
      });
      marks.replaceChildren(...dots.map((d) => d.p));
    },
    me(p) { const on = !!p?.pos; me.toggleAttribute('hidden', !on); if (on) me.setAttribute('transform', `translate(${f(p.pos.x)} ${f(p.pos.z)}) rotate(${f((-(p.yaw ?? 0) * 180) / Math.PI)})`); },
    /** Shows one round only: its route, its marks and a line from every shot of the player to its target. */
    focus(i) {
      const r = i == null ? null : log?.rounds[i]; el.classList.toggle('is-focus', !!r); for (const { e, p } of dots) p.classList.toggle('is-off', !!r && e.round !== i);
      slice.setAttribute('d', r ? log.lives.map((l) => line(l, r.from, r.to ?? Infinity)).join('') : ''); rays.setAttribute('d', r ? log.kills.filter((k) => k.round === i && k.x != null && k.px != null).map((k) => `M${f(k.px)} ${f(k.pz)}L${f(k.x)} ${f(k.z)}`).join('') : '');
    },
    /** Section of the plan around some points, for the death screen. Every point: { x, z }. */
    zoom(points, shape = 1.5, least = 22) {
      const xs = points.map((p) => p.x), zs = points.map((p) => p.z), w0 = Math.max(...xs) - Math.min(...xs) + 9, h0 = Math.max(...zs) - Math.min(...zs) + 9, w = Math.min(VIEW.w, Math.max(least, w0, h0 * shape)), h = w / shape, mid = (a) => (Math.max(...a) + Math.min(...a)) / 2;
      const x = Math.min(VIEW.x + VIEW.w - w, Math.max(VIEW.x, mid(xs) - w / 2)), y = Math.min(VIEW.y + VIEW.h - h, Math.max(VIEW.y, mid(zs) - h / 2)); el.setAttribute('viewBox', `${f(x)} ${f(y)} ${f(w)} ${f(h)}`); return w;
    },
    /** Line from the shooter to the player, and both marks. */
    duel(from, to, unit) { route.replaceChildren(); rays.setAttribute('d', from ? `M${f(from.x)} ${f(from.z)}L${f(to.x)} ${f(to.z)}` : ''); marks.replaceChildren(...(from ? [s('path', { class: 'plan__foe', d: grain(from.x, from.z, unit) })] : []), s('path', { class: 'plan__death', d: cross(to.x, to.z, unit * 0.8) })); },
  };
}
