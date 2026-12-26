// node src/map/check-layout.mjs [map=<id>|all] [--map] [--lanes]
// Reports blocked lanes, overlapping props, buried spawns, spawns in sight, long sightlines and open ground. Reads only maps/<id>/layout.js, no build needed.
import fs from 'node:fs';
const args = process.argv.slice(2), wanted = args.find((a) => a.startsWith('map='))?.slice(4) ?? 'salzwerk', home = new URL('./maps/', import.meta.url);
const ids = wanted === 'all' ? fs.readdirSync(home).filter((d) => fs.existsSync(new URL(`${d}/layout.js`, home))) : [wanted]; let failures = 0;
for (const id of ids) {
const { layout: L } = await import(new URL(`${id}/layout.js`, home)); console.log(`--- ${id}`);
const rules = { sight: 60, share: 0.02, cover: 9, ...L.rules };
const S = 0.5, X = L.bounds.x0, Z = L.bounds.z0, W = Math.ceil((L.bounds.x1 - X) / S), H = Math.ceil((L.bounds.z1 - Z) / S), tall = new Uint8Array(W * H), low = new Uint8Array(W * H);
const at = (x, z) => { const i = Math.floor((x - X) / S), j = Math.floor((z - Z) / S); return i < 0 || j < 0 || i >= W || j >= H ? -1 : j * W + i; };
const inRect = (r, x, z, m = 0) => { const c = Math.cos(r.rot), s = Math.sin(r.rot), dx = x - r.x, dz = z - r.z; return Math.abs(dx * c - dz * s) < r.w / 2 + m && Math.abs(dx * s + dz * c) < r.d / 2 + m; };
const paint = (g, r, m = 0) => { for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (inRect(r, X + (i + 0.5) * S, Z + (j + 0.5) * S, m)) g[j * W + i] = 1; };
let bad = 0; const fail = (m) => { bad++; console.log('FAIL', m); };
const rects = [], add = (name, x, z, w, d, rot, h) => rects.push({ name, x, z, w, d, rot, h });
for (const b of [{ walls: L.perimeter }, ...Object.values(L.buildings)]) for (const w of [...(b.walls ?? []), ...(b.footprint && L.id !== 'salzwerk' ? b.partitions ?? [] : [])]) {
  // The builder goes along a wall from opening to opening: a window above a door belongs into a wall of its own.
  if (L.id !== 'salzwerk') w.openings.forEach((o, i) => { if (o[0] < (w.openings[i - 1]?.[1] ?? w.from) || o[1] > w.to || o[3] > w.h) fail(`wall ${w.axis} ${w.at}: opening ${o.slice(0, 2)} overlaps its neighbour or leaves the wall`); });
  if (w.y > 0) continue; let cur = w.from;
  const seg = (a, c, h) => c - a > 0.05 && add('wall', w.axis === 'x' ? (a + c) / 2 : w.at, w.axis === 'x' ? w.at : (a + c) / 2, w.axis === 'x' ? c - a : 0.55, w.axis === 'x' ? 0.55 : c - a, 0, h);
  for (const [a, c, lo] of w.openings) { seg(cur, a, w.h); if (lo > 0.1) seg(a, c, lo > 1.6 ? 3 : 1); cur = c; } seg(cur, w.to, w.h);
}
for (const h of L.heaps) add('heap', h.x, h.z, h.r * 1.1, h.r * 1.1, 0.4, h.h * 0.7);
for (const p of L.props) if (!p.y) { const [w, h, d] = L.kinds[p.kind].map((n) => (typeof n === 'number' ? n * (L.id === 'salzwerk' ? 1 : p.size ?? 1) : n)); add(`${p.kind}@${p.x},${p.z}`, p.x, p.z, w, d, p.rot, p.kind === 'pallets' ? 0.14 * p.n : h); }
for (const q of L.solids ?? []) add(q.name, q.x, q.z, q.w, q.d, q.rot ?? 0, q.h);
for (const q of L.blocks ?? []) add('block', (q.x0 + q.x1) / 2, (q.z0 + q.z1) / 2, q.x1 - q.x0, q.z1 - q.z0, 0, q.h);
if (L.id !== 'salzwerk') for (const b of Object.values(L.buildings)) for (const q of b.stairs ?? []) if ((q.y ?? 0) >= 0) add('stairs', q.x + q.dir[0] * q.run / 2, q.z + q.dir[1] * q.run / 2, q.dir[0] ? q.run : q.width, q.dir[0] ? q.width : q.run, 0, 1.2);
for (const r of rects) { if (r.h > 1.5) paint(tall, r); if (r.h > 0.7) paint(low, r); }
const props = rects.filter((r) => /@|crane|pan|heap/.test(r.name)), corners = (r) => { const o = []; for (let a = -1; a <= 1; a += 0.25) for (let b = -1; b <= 1; b += 0.25) { const u = a * r.w / 2, v = b * r.d / 2, c = Math.cos(r.rot), s = Math.sin(r.rot); o.push([r.x + u * c + v * s, r.z - u * s + v * c]); } return o; };
for (const a of props) for (const b of rects) if (a !== b && (b.name === 'wall' || a.name < b.name || !props.includes(b)) && corners(a).some(([x, z]) => inRect(b, x, z))) fail(`${a.name} overlaps ${b.name} near ${b.x.toFixed(1)},${b.z.toFixed(1)}`);
for (const [k, list] of Object.entries(L.spawns)) for (const [x, z, , y] of list) { if (y > 1) continue; const r = rects.find((q) => inRect(q, x, z, 0.5)); if (r) fail(`${k} spawn ${x},${z} inside ${r.name}`); }
for (const [n, p] of Object.entries(L.lanes)) for (let i = 1; i < p.length; i++) for (let t = 0; t <= 1; t += 0.02) { const x = p[i - 1][0] + (p[i][0] - p[i - 1][0]) * t, z = p[i - 1][1] + (p[i][1] - p[i - 1][1]) * t, r = rects.find((q) => q.h > 0.4 && inRect(q, x, z, 0.4)); if (r) { fail(`lane ${n} blocked at ${x.toFixed(1)},${z.toFixed(1)} by ${r.name} ${r.x},${r.z}`); break; } }
// Eye-level sightlines from free cells every 2 m.
let worst = 0, line = '', long = 0, total = 0; const hot = new Map(); const free = [];
for (let z = Z + 1; z < L.bounds.z1; z += 2) for (let x = X + 1; x < L.bounds.x1; x += 2) { if (low[at(x, z)]) continue; free.push([x, z]); for (let k = 0; k < 72; k++) { const dx = Math.cos(k * Math.PI / 36), dz = Math.sin(k * Math.PI / 36); let d = 0; for (; d < 100; d += 0.25) { const c = at(x + dx * d, z + dz * d); if (c < 0 || tall[c]) break; } total++; if (d > rules.sight) { long++; const mz = `${Math.round((x + dx * 20) / 10) * 10},${Math.round((z + dz * 20) / 6) * 6} dir ${k * 5}`; hot.set(mz, (hot.get(mz) ?? 0) + 1); } if (d > worst) { worst = d; line = `${x},${z} -> ${(x + dx * d).toFixed(0)},${(z + dz * d).toFixed(0)}`; } } }
console.log(`longest sightline ${worst.toFixed(1)} m (${line}); above ${rules.sight} m: ${(100 * long / total).toFixed(2)} % of rays`);
if (long / total > rules.share) fail(`more than ${rules.share * 100} % of the views are longer than ${rules.sight} m`); if (long) console.log('most long views pass:', [...hot].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, n]) => `${k} x${n}`).join('; '));
const far = free.map(([x, z]) => { let m = 99; for (let j = 0; j < H; j += 1) for (let i = 0; i < W; i += 1) if (low[j * W + i]) m = Math.min(m, Math.hypot(X + (i + 0.5) * S - x, Z + (j + 0.5) * S - z)); return [m, x, z]; }).sort((a, b) => b[0] - a[0]);
console.log('farthest from cover:', far.slice(0, 6).map(([m, x, z]) => `${m.toFixed(1)} m at ${x},${z}`).join('; '));
if (far[0][0] > rules.cover) fail(`more than ${rules.cover} m to the next cover`);
// Nobody may see a fresh soldier from the place where the player starts.
{ let seen = 0; const [px, pz, , py = 0] = L.spawns.player[0]; for (const [x, z, , y = 0] of L.spawns.enemy) { if (y > 1 || py > 1) continue; const d = Math.hypot(x - px, z - pz); let open = true; for (let k = 0; k < d && open; k += 0.2) if (tall[at(px + (x - px) * k / d, pz + (z - pz) * k / d)]) open = false; if (open && ++seen > (rules.seen ?? 0)) fail(`enemy spawn ${x},${z} is in sight of the first player spawn`); if (d < (L.play?.near ?? 15) * 0.8) console.log(`note: enemy spawn ${x},${z} is only ${d.toFixed(0)} m from the first player spawn`); } }
if (process.argv.includes('--lanes')) { // Suggests clear polylines between the first, last and every third waypoint.
  const block = new Uint8Array(W * H); for (const r of rects) if (r.h > 0.4) paint(block, r, 0.7);
  const pos = (c) => [X + (c % W + 0.5) * S, Z + (Math.floor(c / W) + 0.5) * S], sees = (a, b) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.2); for (let i = 0; i <= n; i++) if (block[at(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n)]) return false; return true; };
  for (const [n, p] of Object.entries(L.lanes)) { const keys = p.filter((_, i) => i === 0 || i === p.length - 1 || i % 3 === 0), out = [keys[0]];
    for (let k = 1; k < keys.length; k++) { const from = new Int32Array(W * H).fill(-1), s = at(...keys[k - 1]), e = at(...keys[k]), q = [s]; from[s] = s; for (let i = 0; i < q.length && from[e] < 0; i++) for (const d of [1, -1, W, -W, W + 1, W - 1, -W + 1, -W - 1]) { const c = q[i] + d; if (c >= 0 && c < W * H && from[c] < 0 && !block[c]) { from[c] = q[i]; q.push(c); } }
      if (from[e] < 0) { console.log(n, 'no route', keys[k - 1], keys[k]); continue; } const path = []; for (let c = e; c !== s; c = from[c]) path.push(pos(c)); path.reverse(); let i = 0, a = out.at(-1); while (i < path.length - 1) { let j = path.length - 1; while (j > i + 1 && !sees(a, path[j])) j--; a = path[j]; out.push(a); i = j; } }
    console.log(`${n}: ${JSON.stringify(out)}`); } }
if (process.argv.includes('--map')) for (let j = 0; j < H; j += 2) console.log(Array.from({ length: W >> 1 }, (_, i) => (tall[j * W + i * 2] || tall[j * W + i * 2 + 1] ? '#' : low[j * W + i * 2] ? 'o' : '.')).join(''));
console.log(bad ? `${bad} problem(s)` : 'layout ok'); failures += bad;
}
process.exitCode = failures ? 1 : 0;
