// node tools/maps/hallenbad/check.mjs [out.json]  (through tools/test/heavy.sh)
// Plays the level designer: builds the Hallenbad without a browser and measures what the general map tests do not, in three dimensions:
// real sightlines at eye height, how much every place sees and is seen, who controls the basin, running times, loops, and whether one closed door cuts anything off.
import fs from 'node:fs'; import { createServer } from 'vite'; import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../../..', import.meta.url)), server = await createServer({ root, server: { middlewareMode: true, hmr: false, watch: null }, appType: 'custom', logLevel: 'error' }), out = process.argv[2];
let bad = 0; const check = (ok, text) => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', text); }, RUN = 5.4;
try {
  const THREE = await server.ssrLoadModule('three'), { create } = await server.ssrLoadModule('/src/map/index.js'), loud = console.error; console.error = () => {};
  const ctx = { THREE, scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(), renderer: { capabilities: { getMaxAnisotropy: () => 8 } }, settings: { quality: 'high' }, params: new URLSearchParams('map=hallenbad'), errors: [], events: { on() {}, emit() {} },
    assets: { texture: () => new THREE.Texture(), material: (name) => { const m = new THREE.MeshStandardMaterial(); m.name = name; return m; }, tile: () => 3, hdri: () => Promise.reject(new Error('no sky')), gltf: () => Promise.reject(new Error('no models')) } };
  const world = await create(ctx), L = world.layout, { nav, raycast } = world; console.error = loud; const V = (x, y, z) => new THREE.Vector3(x, y, z), dir = V(0, 0, 0);
  const free = (a, b) => { dir.subVectors(b, a); const l = dir.length(); return !raycast(a, dir.divideScalar(l), l - 0.05); };
  // A body stands here, another there: seen when the head or the chest is open.
  const sees = (a, b) => { const e = V(a.x, a.y + 1.62, a.z); return free(e, V(b.x, b.y + 1.6, b.z)) || free(e, V(b.x, b.y + 1.1, b.z)); };
  const B = L.bounds, fine = []; for (let x = B.x0 + 0.25; x < B.x1; x += 0.5) for (let z = B.z0 + 0.25; z < B.z1; z += 0.5) for (const h of [-1.8, -1.2, -0.6, 0, 0.6, 1.2, 1.8, 2.4, 3, 3.6]) { const p = V(x, h, z); if (!nav.isFree(p)) continue; const n = nav.nearest(p, 0.6); if (!fine.some((q) => q.x === n.x && q.z === n.z && Math.abs(q.y - n.y) < 0.1)) fine.push(n); }
  const key = (x, z) => `${Math.round(x * 4)},${Math.round(z * 4)}`, cells = new Map(); fine.forEach((n, i) => { const k = key(n.x, n.z); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(i); });
  // One closed door may not cut off a part of the map.
  const links = fine.map((n) => [[0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5]].flatMap(([a, b]) => (cells.get(key(n.x + a, n.z + b)) ?? []).filter((i) => Math.abs(fine[i].y - n.y) < 0.46)));
  const reach = (shut) => { const seen = new Uint8Array(fine.length), q = [fine.findIndex((_, i) => !shut(fine[i]))]; seen[q[0]] = 1; for (let i = 0; i < q.length; i++) for (const m of links[q[i]]) if (!seen[m] && !shut(fine[m])) { seen[m] = 1; q.push(m); } return fine.filter((n, i) => !seen[i] && !shut(n)); };
  const doors = [...L.buildings.halle.partitions].flatMap((w) => w.openings.filter((o) => o[4] === 'door').map(([a, b]) => ({ x: w.axis === 'x' ? (a + b) / 2 : w.at, z: w.axis === 'x' ? w.at : (a + b) / 2, y: w.y, r: (b - a) / 2 + 0.3 })));
  for (const s of L.buildings.halle.stairs) doors.push({ x: s.x + s.dir[0] * s.run / 2, z: s.z + s.dir[1] * s.run / 2, y: s.y ?? 0, r: 0.9, wide: s.width });
  let cut = 0; for (const d of doors) { const lost = reach((n) => Math.abs(n.y - d.y) < 2.2 && Math.abs(n.x - d.x) < (d.wide > 2 ? 1 : d.r) && Math.abs(n.z - d.z) < (d.wide > 2 ? d.wide / 2 : d.r)); if (lost.length > 6) { cut++; console.log(`     closing ${d.x.toFixed(1)},${d.z.toFixed(1)} cuts off ${lost.length} cells near ${lost[0].toArray().map((v) => v.toFixed(1))} (${world.zoneAt(lost[0])})`); } }
  check(!cut, `${doors.length} doors and stairs, none is the only way to anything (${fine.length} cells)`);
  // Who sees what, every metre.
  const spots = fine.filter((n) => Math.abs(n.x * 2 + 0.5) % 2 < 1 && Math.abs(n.z * 2 + 0.5) % 2 < 1), N = spots.length, seen = new Float32Array(N), basin = new Float32Array(N), isBasin = spots.map((s) => world.zoneAt(s) === 'Becken'), pool = isBasin.filter(Boolean).length; let long = 0, worst = 0, line = '', pairs = 0; const bins = new Array(9).fill(0);
  for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) { pairs++; const d = spots[i].distanceTo(spots[j]); if (!sees(spots[i], spots[j])) continue; seen[i]++; seen[j]++; if (isBasin[j]) basin[i]++; if (isBasin[i]) basin[j]++; bins[Math.min(8, Math.floor(d / 5))]++; if (d > 30) long++; if (d > worst) { worst = d; line = [spots[i], spots[j]].map((p) => `${world.zoneAt(p)} ${p.toArray().map((v) => v.toFixed(1))}`).join(' -> '); } }
  const total = bins.reduce((a, b) => a + b, 0); console.log(`     ${N} places, open lines by length (5 m steps): ${bins.map((b) => (100 * b / total).toFixed(0) + '%').join(' ')}`);
  check(worst < 38 && long / total < 0.01, `longest line between two bodies ${worst.toFixed(1)} m (${line}), above 30 m: ${(100 * long / total).toFixed(2)} %`);
  const rank = [...spots.keys()].sort((a, b) => seen[b] - seen[a]), share = (i) => (100 * seen[i] / N).toFixed(0); console.log(`     sees most: ${rank.filter((i, k) => k % 12 === 0).slice(0, 5).map((i) => `${world.zoneAt(spots[i])} ${spots[i].x.toFixed(0)},${spots[i].z.toFixed(0)} ${share(i)} %`).join('; ')}`);
  check(seen[rank[0]] / N < 0.55, `no place sees more than ${share(rank[0])} % of the map`); const outside = [...spots.keys()].filter((i) => !isBasin[i]).sort((a, b) => basin[b] - basin[a])[0];
  const where = (i) => `${world.zoneAt(spots[i])} ${spots[i].x.toFixed(1)},${spots[i].z.toFixed(1)} sees ${(100 * basin[i] / pool).toFixed(0)} % of it`; console.log(`     best view into the basin from outside: ${where(outside)}`);
  // Looking into the whole basin has a price: such a place must itself be open to a good part of the map.
  const safe = [...spots.keys()].filter((i) => !isBasin[i] && seen[i] / N < 0.25).sort((a, b) => basin[b] - basin[a])[0]; check(basin[safe] / pool < 0.6, `best view into the basin from a place that less than a quarter of the map can see: ${where(safe)}`);
  const zone = {}; spots.forEach((s, i) => { const z = (zone[world.zoneAt(s)] ??= [0, 0]); z[0]++; z[1] += seen[i] / N; }); console.log('     average share of the map in view:', Object.entries(zone).map(([n, [c, s]]) => `${n} ${(100 * s / c).toFixed(0)} %`).join(', '));
  // Running times
  const time = (a, b) => { const path = nav.findPath(a, b); let d = 0, at = a; for (const q of path) { d += at.distanceTo(q); at = q; } return path.length ? d / RUN : Infinity; }, at = (x, z, y = L.groundY(x, z)) => V(x, y, z), tour = (pts) => pts.reduce((s, p, i) => (i ? s + time(pts[i - 1], p) : 0), 0);
  const places = { Kasse: at(-15.6, 0.4), Aufsicht: at(16.6, 1.4), Becken: at(-2.6, 0.8), Galerie: at(3, -9.2, 3.4), Umkleiden: at(1, -10.8), Duschen: at(14, -4.8), Filter: at(-1.6, 9.1) }, names = Object.keys(places);
  for (const a of names) console.log('     ' + a.padEnd(10), names.map((b) => (a === b ? '   -' : time(places[a], places[b]).toFixed(1).padStart(4))).join(' '));
  const lanes = Object.fromEntries(Object.entries(L.lanes).map(([n, p]) => [n, tour(p.map(([x, z]) => at(x, z)))])); console.log('     lanes end to end:', Object.entries(lanes).map(([n, t]) => `${n} ${t.toFixed(1)} s`).join(', ')); const l = Object.values(lanes); check(Math.max(...l) / Math.min(...l) < 1.5, 'the lanes are about equally long');
  const deck = tour([at(-9.2, 3.8), at(0, 4.6), at(9.2, 4.6), at(9.2, -4.6), at(0, -4.6), at(-9.2, -4.6), at(-9.2, 3.8)]), ring = tour([places.Kasse, places.Umkleiden, places.Duschen, places.Aufsicht, places.Filter, places.Kasse]), high = tour([at(-17, 0), at(-15, -9.3, 3.4), places.Galerie, at(15, -9.3, 3.4), at(17, 0), at(9.4, -2.8), at(-9.3, -4.6), at(-17, 0)]);
  check(deck < 15, `loop around the basin ${deck.toFixed(1)} s`); console.log(`     outer ring ${ring.toFixed(1)} s, up over the gallery and back through the hall ${high.toFixed(1)} s`);
  for (const s of world.spawns.player) { const e = world.spawns.enemy.filter((q) => q.pos.distanceTo(s.pos) >= L.play.near), t = e.map((q) => time(s.pos, q.pos)).sort((a, b) => a - b); console.log(`     start ${s.pos.x},${s.pos.z}: ${e.length} opponents far enough, ${e.filter((q) => sees(s.pos, q.pos)).length} of them in sight, the nearest ${t[0].toFixed(1)} s of running away`); }
  const spied = world.spawns.enemy.filter((q) => sees(world.spawns.player[0].pos, q.pos)); check(!spied.length, `${spied.map((q) => q.pos.toArray().map((v) => v.toFixed(1))).join(' ')} the first start sees no place of an opponent`);
  if (out) fs.writeFileSync(out, JSON.stringify({ spots: spots.map((s, i) => [+s.x.toFixed(2), +s.y.toFixed(2), +s.z.toFixed(2), +(seen[i] / N).toFixed(3)]), doors, spawns: L.spawns }));
} catch (e) { bad++; console.log('FAIL', e); }
await server.close(); console.log(bad ? `${bad} problem(s)` : 'plan ok'); process.exit(bad ? 1 : 0);
