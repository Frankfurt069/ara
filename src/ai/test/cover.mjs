// node src/ai/test/cover.mjs [queries=400] [seed=1] [--parts] [--fight seconds] [--svg file]
// Builds the real level without a browser (simple parts; --parts = the finished ones) and compares cover.js with basics/cover.js:
// is the place hidden, can the soldier fire from it, how far and how exposed is the way. --fight plays on that level as well.
import { createServer } from 'vite'; import { writeFileSync } from 'node:fs'; import { fileURLToPath } from 'node:url';
const args = process.argv.slice(2), flag = (n) => { const i = args.indexOf(n); return i < 0 ? null : args.splice(i, 2)[1]; }, svg = flag('--svg'), fight = Number(flag('--fight')) || 0, parts = args.includes('--parts');
const [queries = 400, seed0 = 1] = args.filter((x) => !x.startsWith('--')).map(Number); let seed = seed0;
const random = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const root = fileURLToPath(new URL('../../..', import.meta.url)), server = await createServer({ root, server: { middlewareMode: true, hmr: false, watch: null }, appType: 'custom', logLevel: 'error' });
let bad = 0; const check = (ok, text) => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', text); };
try {
  const load = (p) => server.ssrLoadModule(p), THREE = await load('three'), { Events } = await load('/src/core/events.js'), { createAI } = await load('/src/ai/core.js'), special = await load('/src/ai/cover.js');
  Math.random = random;
  const ctx = { THREE, scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(), renderer: { capabilities: { getMaxAnisotropy: () => 8 } }, settings: { quality: 'high' }, params: new URLSearchParams(parts ? 'skip=vegetation,decals,lighting,optimise' : 'base=all&skip=vegetation,decals,lighting,optimise'), errors: [], events: new Events(), state: 'playing',
    assets: { texture: () => new THREE.Texture(), material: (name) => { const m = new THREE.MeshStandardMaterial(); m.name = name; return m; }, tile: () => 3, hdri: () => Promise.reject(new Error('no sky here')), gltf: () => Promise.reject(new Error('no models here')) } };
  const mute = console.error; console.error = () => {}; const world = (ctx.world = await (await load('/src/map/index.js')).create(ctx)); console.error = mute; ctx.errors.length = 0;
  const V = (x, y, z) => new THREE.Vector3(x, y, z), sees = (ai, a, b) => ai.sight.clear(a, b);
  const player = { pos: world.spawns.player[0].pos.clone(), vel: V(0, 0, 0), height: 1.8, health: 100, alive: true, damage(n) { this.health -= n; if (this.health <= 0) { this.alive = false; this.back = 3; this.deaths = (this.deaths ?? 0) + 1; } } };
  ctx.player = player;

  const pairs = []; for (let tries = 0; pairs.length < queries && tries < queries * 200; tries++) { const p = world.nav.randomPoint(), t = world.nav.randomPoint(), d = p.distanceTo(t); if (d < 7 || d > 40) continue; if (world.raycast(V(t.x, t.y + 1.66, t.z), V(p.x - t.x, p.y - t.y - 0.4, p.z - t.z).normalize(), d - 0.4)) continue; pairs.push([p, t]); }
  const table = {};
  for (const [name, specialists] of [['basic', {}], ['cover', { cover: special }]]) {
    const ai = createAI(ctx, specialists, { random }); ai.skirmish.update = () => {};
    if (name === 'cover') console.log('cover map', ai.hooks.cover.special.map.info);
    for (const purpose of ['fight', 'retreat', 'advance']) {
      const r = { rays: 0, found: 0, hidden: 0, robust: 0, fire: 0, walk: 0, open: 0, closer: 0, ms: 0, worst: 0 };
      for (const [p, t] of pairs) {
        const e = ai.spawn({ pos: p }, { kit: 'rifle' }), eye = V(t.x, t.y + 1.66, t.z), c0 = process.cpuUsage(), q0 = ai.hooks.cover.special?.stats.rays, spot = ai.hooks.cover.find(e, eye, purpose), ms = process.cpuUsage(c0).user / 1000; r.ms += ms; r.worst = Math.max(r.worst, ms); r.rays += (ai.hooks.cover.special?.stats.rays ?? 0) - (q0 ?? 0);
        if (spot) {
          r.found++; const d = Math.hypot(eye.x - spot.pos.x, eye.z - spot.pos.z), rx = -(eye.z - spot.pos.z) / d, rz = (eye.x - spot.pos.x) / d;
          const part = (from) => { let n = 0; for (const h of spot.low ? [0.3, 0.6, 0.9] : [0.4, 0.8, 1.2, 1.55]) for (const s of [-0.22, 0, 0.22]) if (sees(ai, from, V(spot.pos.x + rx * s, spot.pos.y + h, spot.pos.z + rz * s))) n++; return n / (spot.low ? 9 : 12); };
          r.hidden += part(eye) === 0; r.robust += part(V(eye.x + rx * 1.5, eye.y, eye.z + rz * 1.5)) + part(V(eye.x - rx * 1.5, eye.y, eye.z - rz * 1.5)) < 0.2;
          if (ai.hooks.cover.preparePeek(e, spot, eye)) { const q = V(spot.peek.x, spot.peek.y + (spot.stand ? 1.62 : 1.02), spot.peek.z); r.fire += sees(ai, eye, q); }
          let from = p, walk = 0, open = 0; for (const q of world.nav.findPath(p, spot.pos)) { const l = from.distanceTo(q), n = Math.ceil(l * 2); for (let i = 0; i < n; i++) { const w = from.clone().lerp(q, (i + 0.5) / n); w.y += 1.1; if (sees(ai, eye, w)) open += l / n; } walk += l; from = q; }
          r.walk += walk; r.open += open; r.closer += p.distanceTo(t) - spot.pos.distanceTo(t);
        }
        ai.clear();
      }
      const f = r.found || 1, pc = (n) => `${Math.round((100 * n) / f)}%`;
      table[`${name} ${purpose}`] = { found: `${Math.round((100 * r.found) / pairs.length)}%`, 'fully hidden': pc(r.hidden), 'after 1.5 m step': pc(r.robust), 'line of fire': pc(r.fire), 'walk m': +(r.walk / f).toFixed(1), 'of it seen m': +(r.open / f).toFixed(1), 'closer m': +(r.closer / f).toFixed(1), rays: Math.round(r.rays / pairs.length), 'cpu ms': +(r.ms / pairs.length).toFixed(2), 'worst ms': +r.worst.toFixed(1) };
      if (name === 'cover') { check(r.hidden / f > 0.9, `${purpose}: hidden`); if (purpose !== 'retreat') check(r.fire / f > 0.97, `${purpose}: line of fire`); }
    }
    if (name === 'cover' && svg) writeFileSync(svg, picture(ai.hooks.cover.special.map, ctx, pairs, ai, V));
  }
  console.table(table);
  if (fight) for (const [name, specialists] of [['basic', {}], ['cover', { cover: special }]]) await play(name, specialists);

  async function play(name, specialists) {
    seed = seed0; ctx.events = new Events(); const ai = createAI(ctx, specialists, { random }), DT = 1 / 60, c = { hide: 0, hideSeen: 0, peek: 0, peekSees: 0, run: 0, spots: 0, stay: 0, sides: {}, kills: 0, taken: 0, aliveFor: 0, lives: 0 }, dir = V(0, 0, 0), eye = V(0, 0, 0); let path = [], shot = 0, worst = 0, last = new Map(), sideOf = new Map();
    player.pos.copy(world.spawns.player[0].pos); player.alive = true; player.health = 100; player.deaths = 0; ctx.events.on('kill', () => c.kills++);
    for (let i = 0; i < fight * 60; i++) {
      if (!player.alive) { if ((player.back -= DT) < 0) { player.alive = true; player.health = 100; player.pos.copy(world.spawns.player[0].pos); path = []; } }
      else {
        if (!path.length) path = world.nav.findPath(player.pos, world.nav.randomPoint());
        const p = path[0]; if (p) { dir.subVectors(p, player.pos).setY(0); if (dir.length() < 0.3) path.shift(); else { dir.normalize().multiplyScalar(ai.time % 12 < 6 ? 4.4 : 0); player.vel.set(dir.x, player.vel.y - 15 * DT, dir.z); const r = world.capsuleMove(player.pos, player.vel, DT, { radius: 0.35, height: 1.8 }); if (r.grounded) player.vel.y = 0; } }
        player.health = Math.min(100, player.health + 9 * DT);
        if (ai.time > shot) { ai.target.refresh(); const e = ai.enemies.filter((x) => sees(ai, ai.target.eye, x.eye)).sort((a, b) => a.pos.distanceTo(player.pos) - b.pos.distanceTo(player.pos))[0];
          if (e) { shot = ai.time + 0.2; dir.subVectors(e.eye, ai.target.eye).normalize(); dir.x += (random() - 0.5) * 0.06; dir.y += (random() - 0.8) * 0.05; dir.z += (random() - 0.5) * 0.06; dir.normalize(); ctx.events.emit('weapon:fire', { weapon: 'falk7', origin: ai.target.eye, dir }); const h = ai.hitTest(ai.target.eye, dir, world.raycast(ai.target.eye, dir, 100)?.distance ?? 100); if (h) ai.damage(h.enemy, h.part === 'head' ? 58 : 24, { part: h.part, dir: dir.clone(), point: h.point, weapon: 'falk7' }); } }
      }
      const t0 = performance.now(); ai.update(DT); if (i > 300) worst = Math.max(worst, performance.now() - t0);
      for (const e of ai.enemies) if (e.state === 'cover' && e.cover && player.alive) {
        const phase = e.memo.phase, seen = sees(ai, ai.target.eye, eye.copy(e.eye).setY(e.eye.y - 0.1)); c[phase] += DT; if (phase === 'hide' && e.stateTime > 1 && e.vel.length() < 0.3) { c.stay += DT; if (seen) c.hideSeen += DT; } if (phase === 'peek') { if (e.mind.sees) c.peekSees += DT; if (sideOf.get(e) !== e.memo.peeks) { sideOf.set(e, e.memo.peeks); const s = e.cover.side ?? '?'; c.sides[s] = (c.sides[s] ?? 0) + 1; } }
        if (last.get(e) !== e.cover) { last.set(e, e.cover); c.spots++; }
      }
    }
    check(!ctx.errors.length, `${name}: no errors ${ctx.errors.map((e) => e.message).join().slice(0, 300)}`);
    console.log(`fight ${name}: ${JSON.stringify({ shots: ai.stats.shots, hits: ai.stats.hits, kills: c.kills, deaths: player.deaths, spots: c.spots, run: Math.round(c.run), hide: Math.round(c.hide), 'seen while hiding': `${Math.round((100 * c.hideSeen) / (c.stay || 1))}%`, peek: Math.round(c.peek), 'peek with target': `${Math.round((100 * c.peekSees) / (c.peek || 1))}%`, sides: c.sides, 'worst frame ms': +worst.toFixed(1), finds: ai.hooks.cover.special?.stats })}`); ai.clear();
  }
} catch (e) { console.log('FAIL', e); bad++; } finally { await server.close(); }
console.log(bad ? `${bad} problem(s)` : 'cover ok'); process.exit(bad ? 1 : 0);

// Plan of the level: grey = walkable, teal = standing cover, orange = crouch cover, plus a few decisions (red threat, blue soldier).
function picture(map, ctx, pairs, ai, V) {
  const { X, Y, Z, points, count } = map, out = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="-45 -35 90 70" width="1800" height="1400"><rect x="-45" y="-35" width="90" height="70" fill="#111"/>'];
  for (let n = 0; n < count; n++) if (Y[n] < 1.5) out.push(`<rect x="${(X[n] - 0.25).toFixed(2)}" y="${(Z[n] - 0.25).toFixed(2)}" width=".5" height=".5" fill="#3a3a3a"/>`);
  for (let i = 0; i < points.count; i++) { const n = points.node[i]; if (Y[n] < 1.5) out.push(`<path d="M${(X[n] + points.x[i] * 0.3 - points.z[i] * 0.2).toFixed(2)} ${(Z[n] + points.z[i] * 0.3 + points.x[i] * 0.2).toFixed(2)}l${(points.z[i] * 0.4).toFixed(2)} ${(-points.x[i] * 0.4).toFixed(2)}" stroke="${points.top[i] >= 1.5 ? '#1fb5a8' : '#ff8a1f'}" stroke-width=".14"/>`); }
  for (const [p, t] of pairs.filter(([a, b]) => a.y < 1.5 && b.y < 1.5).slice(0, 14)) {
    const e = ai.spawn({ pos: p }, { kit: 'rifle' }), eye = V(t.x, t.y + 1.66, t.z), s = ai.hooks.cover.find(e, eye, 'fight'); if (s) ai.hooks.cover.preparePeek(e, s, eye); ai.clear();
    out.push(`<path d="M${t.x} ${t.z}L${p.x} ${p.z}" stroke="#e33" stroke-width=".05" stroke-dasharray=".4"/><circle cx="${t.x}" cy="${t.z}" r=".45" fill="#e33"/><circle cx="${p.x}" cy="${p.z}" r=".35" fill="#59f"/>`);
    if (s) out.push(`<path d="M${p.x} ${p.z}${ctx.world.nav.findPath(p, s.pos).map((q) => `L${q.x} ${q.z}`).join('')}" stroke="#59f" stroke-width=".12" fill="none"/><circle cx="${s.pos.x}" cy="${s.pos.z}" r=".3" fill="#fff"/><path d="M${s.pos.x} ${s.pos.z}L${s.peek.x} ${s.peek.z}L${t.x} ${t.z}" stroke="#fe5" stroke-width=".06" fill="none"/>`);
  }
  return out.join('\n') + '</svg>';
}
