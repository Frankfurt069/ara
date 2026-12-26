// The last step of the Salzwerk: the same picture with less to draw. Runs over all finished parts and lays them together anew.
//   materials   what differs only in colour, gloss, rust or age becomes one material (optimise/families.js)
//   rooms       pieces are sorted into the rooms of the three houses and cells of the yard; what lies behind walls is left out by a table of places (seen.json, tools/maps/salzwerk/see.mjs)
//   size        in every mesh the large pieces come first; from afar the draw range ends before the ones smaller than SMALL pixels (optimise/lay.js)
//   shadows     one mesh of places only casts for everything that stands still, whatever is hidden (userData.caster, core/shadows.js)
//   far things  light versions of containers, stacks, vehicles and weeds are one mesh per material; only those near the camera are drawn in full, as instances
//   memory      corners are shared, normals and colours are bytes, and once a buffer lies on the graphics card its copy goes
// Phones keep their few large meshes and leave out small pieces far away (optimise/phone.js).
// ?skip=optimise shows the map without it. A mesh the table does not know is always drawn, so an old table costs speed, never the picture; run see.mjs after building.
import * as THREE from 'three';
import { families, settle, still } from './optimise/families.js';
import { lay, measure, piecesOf, release, weld } from './optimise/lay.js';
import { thrifty } from './optimise/phone.js';
import table from '../salzwerk/seen.json';
const SMALL = 2, INDOORS = 3, HEIGHT = 1080, THINGS = 22, CLUSTER = 6, WEEDS = 14, LEAVES = 0.4, SHADOW = 0.07;
/** Places of the eye: 4 x 4 m and one storey high (the slab of the Kontor lies at the border). */
export const cellOf = (x, y, z) => `${Math.floor(x / 4)},${Math.floor((y + 0.1) / 3.4)},${Math.floor(z / 4)}`;
/** The room or piece of yard a thing belongs to. inner: comes from the furniture of the Kontor */
function zones(L) {
  const { siedehalle: s, kontor: k, pumpenhaus: p } = L.buildings, in_ = (b, x, z, d) => x > b.footprint[0] + d && x < b.footprint[1] - d && z > b.footprint[2] + d && z < b.footprint[3] - d, split = k.upperY - 0.13;
  return (e, inner) => {
    if (inner === 'things') return `kontor things ${e.y > split ? 1 : 0} ${e.x < 26 ? 'w' : 'e'}`; if (inner === 'house') return `kontor house ${e.y > split ? 1 : 0}`;
    if (in_(s, e.x, e.z, 0.5) && e.y < s.height) return `hall ${e.x < -26 ? 0 : 1}`; if (in_(p, e.x, e.z, 0.45) && e.y < p.height) return 'pumps';
    return `yard ${Math.floor((e.x + 45) / 30)} ${Math.floor((e.z + 45) / 30)}`;
  };
}
export async function build(ctx, L) {
  if (ctx.mobile) return { objects: [], update: thrifty(ctx.map.root, ctx) };
  const root = ctx.map.root, fam = families(), zone = zones(L), live = !!ctx.renderer?.getContext, buckets = new Map(), sets = new Set(), weeds = [], gone = [], shades = { front: [], both: [] }, far = new Map(); root.updateMatrixWorld(true);
  const tint = new THREE.Color(), ONE = new THREE.Matrix4(), hidden = (o) => { for (let q = o; q; q = q.parent) if (/^kontor (house|things) /.test(q.name)) return q.name.split(' ')[1]; return null; };
  const cluster = (x, y, z) => `c ${Math.floor(x / CLUSTER)} ${Math.floor(y / 3)} ${Math.floor(z / CLUSTER)}`, piece = (g, [from, to], matrix, m, more) => ({ g, from, to, matrix, look: fam(m), ...measure(g, from, to, matrix), ...more });
  const shade = (p, m) => { if (p.size > SHADOW && !m.transparent && !(m.alphaTest > 0)) shades[m.side === THREE.FrontSide ? 'front' : 'both'].push({ ...p }); }; // a copy: lay() writes into a piece where it lies
  root.traverse((o) => {
    if (!o.isMesh || o.name === 'outSea') return; if (o.userData.set) { sets.add(o.userData.set); gone.push(o); return; } if (o.name.startsWith('weeds')) { weeds.push(o); gone.push(o); return; } gone.push(o);
    const m = o.material, inner = hidden(o), cut = m.alphaTest > 0, list = piecesOf(o.geometry), t = o.geometry.attributes.aTint, put = (range, matrix, more) => { const p = piece(o.geometry, range, matrix, m, more), key = [p.look.family.key, o.renderOrder, cut && o.castShadow, o.receiveShadow, zone(p, inner)].join('|'); if (more?.tint) p.look.family.tinted = true; if (!buckets.has(key)) buckets.set(key, { family: p.look.family, order: o.renderOrder, cast: cut && o.castShadow, lit: o.receiveShadow, zone: zone(p, inner), forge: !!o.geometry.attributes.aPaint, colored: !!o.geometry.attributes.color, list: [] }); buckets.get(key).list.push(p); if (o.castShadow) shade(p, m); const z = buckets.get(key).zone, f = (/^kontor/.test(z) ? L.buildings.kontor : z === 'pumps' ? L.buildings.pumpenhaus : null)?.footprint; if (f && p.size > 0.1 && Math.min(p.x - f[0], f[1] - p.x, p.z - f[2], f[3] - p.z) < 0.7) p.size *= INDOORS; }; // sashes, sills and curtains are what makes a window: they stay as long as things outside
    if (!o.isInstancedMesh) { const M = o.matrixWorld.equals(ONE) ? null : o.matrixWorld.clone(); for (const r of list) put(r, M); return; }
    for (let i = 0; i < o.count; i++) { const M = new THREE.Matrix4(); o.getMatrixAt(i, M); M.premultiply(o.matrixWorld); if (o.instanceColor) tint.fromArray(o.instanceColor.array, i * 3); put([0, o.geometry.index?.count ?? o.geometry.attributes.position.count], M, { ...(o.instanceColor && { tint: [tint.r, tint.g, tint.b] }), ...(t && { own: t.array.slice(i * 4, i * 4 + 4) }) }); }
  });
  // Movable things that have a light version, and the weeds, whose light version is every third leaf
  const groups = [], count = (g) => g.index?.count ?? g.attributes.position.count, whole = (m) => [0, count(m.geometry)]; for (const s of sets) { s.taken = true; const plain = s.far.reduce((n, m) => n + count(m.geometry), 0) < 600 && s.near.reduce((n, m) => n + count(m.geometry), 0) * s.places.length < 90000; // a crate that is a box from afar: with the box as caster the sun would catch its boards, which stand out a little
    if (plain) for (const m of s.near) if (m.castShadow) for (const { matrix } of s.places) shade(piece(m.geometry, whole(m), matrix, m.material), m.material);
    groups.push({ places: s.places.map((p) => ({ matrix: p.matrix, own: p.t })), at: s.at, near: s.near, light: s.far.map((m) => ({ g: m.geometry, m: m.material, cast: m.castShadow && !plain, range: whole(m) })) }); }
  const kinds = new Map(); for (const o of weeds) { if (!kinds.has(o.geometry)) kinds.set(o.geometry, []); kinds.get(o.geometry).push(o); }
  for (const [g, list] of kinds) { const places = []; for (const o of list) for (let i = 0; i < o.count; i++) { const matrix = new THREE.Matrix4(); o.getMatrixAt(i, matrix); places.push({ matrix }); } const near = ctx.map.instanced(g, list[0].material, places.map((p) => p.matrix), { cast: false }); near.name = list[0].name; const thin = thinned(g); places.forEach((p, i) => { p.out = 32 + 36 * ((i * 0.618034) % 1); }); groups.push({ places, at: WEEDS, near: [near], light: [{ g: thin, m: near.material, cast: false, range: [0, thin.index.count] }] }); }
  for (const g of groups) for (const p of g.places) { const e = p.matrix.elements; p.x = e[12]; p.y = e[13]; p.z = e[14]; p.cluster = cluster(p.x, p.y + 0.3, p.z); p.far = [];
    for (const l of g.light) { const q = piece(l.g, l.range, p.matrix, l.m, { own: p.own, place: p }), f = q.look.family, k = f.key; if (!far.has(k)) far.set(k, { family: f, forge: !!l.g.attributes.aPaint, base: l.m, list: [] }); far.get(k).list.push(q); p.far.push(q); if (l.cast) shade(q, l.m); } }

  // ---- the meshes
  const group = new THREE.Group(), meshes = [], done = (o, name) => { o.name = name; o.receiveShadow = true; o.castShadow = false; o.matrixAutoUpdate = false; group.add(o); return o; }; group.name = 'optimised';
  const looks = new Map(), lookOf = (f) => { const m = settle(f, f.tinted); const l = { m, folded: f.folded }; if (!looks.has(m)) looks.set(m, l); return l; };
  for (const b of [...buckets.values()].sort((x, y) => (x.zone < y.zone ? -1 : 1))) {
    const { m, folded } = b.forge ? { m: stillOf(b.family.list[0]), folded: false } : lookOf(b.family), g = lay(b.list, { folded, forge: b.forge, colored: b.colored, uv: !!m.map || !!m.normalMap }); g.userData.static = true; const o = done(new THREE.Mesh(g, m), `static ${b.zone}|${b.family.name}${b.order ? ` ${b.order}` : ''}${b.cast ? ' cast' : ''}${b.lit ? '' : ' unshaded'}`); o.receiveShadow = b.lit; o.renderOrder = b.order; o.userData.static = true;
    if (b.cast) { o.castShadow = true; o.userData.caster = true; } meshes.push({ o, box: g.boundingBox, steps: g.userData.steps, things: b.zone.startsWith('kontor things'), house: /^kontor/.test(b.zone) ? L.buildings.kontor : b.zone === 'pumps' ? L.buildings.pumpenhaus : null, clear: m.transparent }); if (live) release(g);
  }
  const wide = []; for (const f of far.values()) { const { m, folded } = f.forge ? { m: stillOf(f.base), folded: false } : lookOf(f.family), g = lay(f.list, { folded, forge: f.forge, uv: !!m.map || !!m.normalMap }), all = g.index.array.slice(), o = done(new THREE.Mesh(g, m), `far ${f.family.name}`); g.index.setUsage(THREE.DynamicDrawUsage); o.frustumCulled = false; if (live) { release(g); g.index.onUploadCallback = () => {}; } wide.push({ o, g, all, list: f.list }); }
  for (const g of groups) for (const o of g.near) { if (o.parent) o.removeFromParent(); done(o, `near ${o.name}`); o.geometry = weld(o.geometry); if (live) release(o.geometry); }
  // Shadows: while core/shadows.js keeps the sun map, this mesh is drawn into it once and never into the picture
  const kept = !(ctx.safeLevel > 0) && !ctx.params?.has?.('plainshadows'); for (const [side, list] of Object.entries(shades)) if (list.length) { const g = lay(list, { bare: true, uv: false }); g.userData = {}; const o = done(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: side === 'front' ? THREE.FrontSide : THREE.DoubleSide, colorWrite: false, depthWrite: false })), `shadow ${side}`); o.castShadow = true; o.receiveShadow = false; o.visible = !kept; o.userData.caster = true; if (live) release(g); }
  for (const o of gone) if (o.parent && o.parent !== group) o.removeFromParent(); shades.front = shades.both = null; buckets.clear(); for (const w of wide) for (const q of w.list) { q.g = null; }
  if (live) for (const r of Object.values(ctx.map.parts)) { r.colliders = null; } // the collision has its own copy

  // ---- what is drawn from here
  const { order = [], cells = {} } = table, known = new Map(order.map((n, i) => [n, i])), bits = new Map(); for (const e of meshes) e.n = known.get(`${e.o.name}#${sum(e.o)}`) ?? -1; for (const g of groups) for (const p of g.places) p.n = known.get(p.cluster) ?? -1;
  const at = new THREE.Vector3(), last = new THREE.Vector3(1e9, 0, 0), M = new THREE.Matrix4(); let now = null, cell = '', angle = 0; const [x0, x1, z0, z1] = L.buildings.kontor.footprint, sees = (n) => n < 0 || !now || (now[n >> 3] & (1 << (n & 7))) !== 0;
  const fill = (g) => { const list = g.places.filter((p) => p.state === 2); for (const o of g.near) { const t = o.geometry.attributes.aTint; list.forEach((p, i) => { o.setMatrixAt(i, p.matrix); if (t) t.array.set(p.own, i * 4); }); o.count = list.length; o.visible = list.length > 0; o.instanceMatrix.needsUpdate = true; if (t) t.needsUpdate = true; if (list.length) o.computeBoundingSphere(); } };
  const refill = (w) => { let n = 0; const a = w.g.index.array; for (const q of w.list) if (q.place.state === 1) { a.set(w.all.subarray(q.start, q.start + q.count), n); n += q.count; } w.g.setDrawRange(0, n); w.o.visible = n > 0; w.g.index.clearUpdateRanges(); w.g.index.addUpdateRange(0, n); w.g.index.needsUpdate = true; };
  const update = () => {
    const c = ctx.camera; if (!c || !ctx.ready) return; c.getWorldPosition(at); const reach = HEIGHT / (2 * Math.tan((c.fov * Math.PI) / 360)) / SMALL, moved = at.distanceToSquared(last) > 0.04, key = moved || !last.x ? cellOf(at.x, at.y, at.z) : cell; if (!moved && Math.abs(reach - angle) < 1) return; last.copy(at); angle = reach;
    if (key !== cell) { cell = key; let b = bits.get(key); if (b === undefined) bits.set(key, (b = cells[key] ? Uint8Array.from(atob(cells[key]), (x) => x.charCodeAt(0)) : null)); now = b; }
    const within = ({ footprint: f }) => at.x > f[0] - 0.5 && at.x < f[1] + 0.5 && at.z > f[2] - 0.5 && at.z < f[3] + 0.5; // through a pane small things may go three times as early
    const house = Math.hypot(Math.max(x0 - at.x, 0, at.x - x1), Math.max(z0 - at.z, 0, at.z - z1));
    for (const e of meshes) {
      if (!sees(e.n) || (e.things && house > THINGS)) { e.o.visible = false; continue; } if (e.clear) { e.o.visible = true; continue; }
      const { sizes, ends } = e.steps, least = (e.box.distanceToPoint(at) / reach) * (e.house && !within(e.house) ? INDOORS : 1); let lo = 0, hi = sizes.length; while (lo < hi) { const mid = (lo + hi) >> 1; if (sizes[mid] >= least) lo = mid + 1; else hi = mid; } e.o.visible = lo > 0; if (lo) e.o.geometry.setDrawRange(0, ends[lo - 1]);
    }
    let news = false; for (const g of groups) { let own = false; for (const p of g.places) { const d = Math.hypot(p.x - at.x, p.y - at.y, p.z - at.z), s = !sees(p.n) || d > (p.out ?? 1e9) + (p.state === 1 ? 1 : 0) ? 0 : d < g.at + (p.state === 2 ? 1 : 0) ? 2 : 1; if (s !== p.state) { if (s === 2 || p.state === 2) own = true; p.state = s; news = true; } } if (own) fill(g); } if (news) for (const w of wide) refill(w);
  };
  for (const g of groups) for (const p of g.places) p.state = 3; // before the first frame everything is shown once, so that it goes to the graphics card behind the loading screen
  return { objects: [group], update, meshes, groups, wide };
}
const STILL = new WeakMap(), stillOf = (m) => { if (!STILL.has(m)) STILL.set(m, still(m)); return STILL.get(m); };
/** A mesh of the table is the same one as long as about as much belongs to it. */
export const sum = (o) => Math.round(Math.log2(o.geometry.index.count) * 4);
/** Weeds from afar: whole leaves are left out */
function thinned(g) {
  const x = g.index.array, n = g.attributes.position.count, up = Int32Array.from({ length: n }, (_, i) => i), find = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }; for (let i = 0; i < x.length; i += 3) { const a = find(x[i]); up[find(x[i + 1])] = a; up[find(x[i + 2])] = a; }
  const keep = [], pick = new Map(); let k = 0; for (let i = 0; i < x.length; i += 3) { const r = find(x[i]); if (!pick.has(r)) pick.set(r, (k++ * 0.618034) % 1 < LEAVES); if (pick.get(r)) keep.push(x[i], x[i + 1], x[i + 2]); } const out = new THREE.BufferGeometry(); for (const [name, a] of Object.entries(g.attributes)) out.setAttribute(name, a); out.setIndex(keep.length > 300 ? keep : [...x]); return out;
}
