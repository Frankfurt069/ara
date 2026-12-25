// node src/ai/test/squad.mjs [seconds=120] [seed=1] [--count 6] [--parts] [--level soldat] [--routes 200] [--svg file] [--log]
// Plays on the real level without a browser and compares squad.js with basics/squad.js, all other specialists the same:
// how many fire at once, how often a flanker gets to the side of the player, how much of his way the player can see.
import { createServer } from 'vite'; import { writeFileSync } from 'node:fs'; import { fileURLToPath } from 'node:url';
const args = process.argv.slice(2), flag = (n) => { const i = args.indexOf(n); return i < 0 ? null : args.splice(i, 2)[1]; };
const svg = flag('--svg'), count = Number(flag('--count')) || 6, level = flag('--level') ?? 'soldat', tests = Number(flag('--routes') ?? 150), parts = args.includes('--parts'), log = args.includes('--log');
const [seconds = 120, seed0 = 1] = args.filter((x) => !x.startsWith('--')).map(Number); let seed = seed0;
const random = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const root = fileURLToPath(new URL('../../..', import.meta.url)), server = await createServer({ root, server: { middlewareMode: true, hmr: false, watch: null }, appType: 'custom', logLevel: 'error' });
let bad = 0; const check = (ok, text) => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', text); };
try {
  const load = (p) => server.ssrLoadModule(p), THREE = await load('three'), { Events } = await load('/src/core/events.js'), { createAI } = await load('/src/ai/core.js');
  const all = {}; for (const n of ['perception', 'cover', 'combat', 'squad']) all[n] = await load(`/src/ai/${n}.js`);
  Math.random = random;
  const ctx = { THREE, scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(), renderer: { capabilities: { getMaxAnisotropy: () => 8 } }, settings: { quality: 'high', difficulty: level }, params: new URLSearchParams(parts ? 'skip=vegetation,decals,lighting,optimise' : 'base=all&skip=vegetation,decals,lighting,optimise'), errors: [], events: new Events(), state: 'playing',
    assets: { texture: () => new THREE.Texture(), material: (name) => { const m = new THREE.MeshStandardMaterial(); m.name = name; return m; }, tile: () => 3, hdri: () => Promise.reject(new Error('no sky here')), gltf: () => Promise.reject(new Error('no models here')) } };
  const mute = console.error; console.error = () => {}; const world = (ctx.world = await (await load('/src/map/index.js')).create(ctx)); console.error = mute; ctx.errors.length = 0;
  const V = (x, y, z) => new THREE.Vector3(x, y, z), DT = 1 / 60, table = {}, drawn = [];

  // Routes alone, target standing still: measured finely along the way, against the shortest way to the same place.
  if (tests) {
    seed = seed0; ctx.events = new Events(); ctx.player = null; const ai = createAI(ctx, all, { random }), { routes } = ai.hooks.squad.special, r = { found: 0, side: 0, aim: 0, walk: 0, open: 0, short: 0, shortOpen: 0, rays: 0, cpu: 0, n: 0, blocked: 0 };
    const along = (from, points, eye) => { let walk = 0, open = 0; const marks = []; for (const q of points) { const l = from.distanceTo(q), n = Math.max(1, Math.ceil(l * 2)); for (let i = 0; i < n; i++) { const w = from.clone().lerp(q, (i + 0.5) / n); w.y += 1.15; if (ai.sight.clear(eye, w)) { open += l / n; marks.push([walk + (l * i) / n, l / n]); } } walk += l; from = q; } return { walk, open, middle: marks.reduce((n, [at, l]) => n + (at > 5 && at < walk - 3 ? l : 0), 0) }; };
    for (let k = 0; k < tests * 60 && r.n < tests; k++) {
      const t = world.nav.randomPoint(), p = world.nav.randomPoint(), b = world.nav.randomPoint(), eye = V(t.x, t.y + 1.6, t.z), d = p.distanceTo(t); if (d < 12 || d > 30 || b.distanceTo(p) > 12 || b.distanceTo(t) < 10 || !ai.sight.clear(eye, V(b.x, b.y + 1.6, b.z))) continue;
      const e = ai.spawn({ pos: p }, { kit: 'rifle' }); let route, frames = 0; const c0 = process.cpuUsage(), q0 = routes.stats.rays; routes.find({ enemy: e, threat: t, base: b }, (x) => { route = x; }); while (route === undefined && frames++ < 5000) routes.update();
      r.n++; r.cpu += process.cpuUsage(c0).user / 1000 / Math.max(1, frames); r.rays += routes.stats.rays - q0; r.frames = (r.frames ?? 0) + frames;
      if (route) {
        r.found++; const own = along(p.clone(), route.points, eye), s = along(p.clone(), world.nav.findPath(p, route.goal), eye), g = route.goal; r.walk += own.walk; r.open += own.open; r.short += s.walk; r.shortOpen += s.open; r.middle = (r.middle ?? 0) + own.middle; r.shortMiddle = (r.shortMiddle ?? 0) + s.middle; r.planned = (r.planned ?? 0) + route.open;
        const angle = (V(b.x - t.x, 0, b.z - t.z).angleTo(V(g.x - t.x, 0, g.z - t.z)) * 180) / Math.PI; r.side += angle > 55; r.aim += ai.sight.clear(V(g.x, g.y + 1.62, g.z), V(t.x, t.y + 1.05, t.z));
        // Can a body walk it?
        const pos = p.clone(), v = V(0, 0, 0); let ok = true; for (const q of route.points) { let n = 0; while (Math.hypot(q.x - pos.x, q.z - pos.z) > 0.3 && n++ < 700) { const l = Math.hypot(q.x - pos.x, q.z - pos.z); v.x = ((q.x - pos.x) / l) * 5.1; v.z = ((q.z - pos.z) / l) * 5.1; v.y = Math.max(-3, v.y - 0.26); world.capsuleMove(pos, v, 1 / 60, { radius: 0.32, height: 1.8 }); } if (n >= 700) { ok = false; const w = (h) => { const a = pos.clone(), v = V(0, 0, 0); for (let i = 0; i < 200; i++) { const l = Math.hypot(q.x - a.x, q.z - a.z); if (l < 0.3) return true; v.set(((q.x - a.x) / l) * 3, Math.max(-3, v.y - 0.26), ((q.z - a.z) / l) * 3); world.capsuleMove(a, v, 1 / 60, { radius: 0.32, height: h }); } return false; }; console.log('  stuck at', pos.toArray().map((x) => +x.toFixed(2)).join(), 'towards', q.toArray().map((x) => +x.toFixed(2)).join(), 'crouched', w(1.2) ? 'passes' : 'stuck as well'); break; } } if (!ok) r.blocked++;
      }
      ai.clear();
    }
    const f = r.found || 1; console.log(`routes: ${r.n} searches, ${r.found} found; ${(r.walk / f).toFixed(1)} m, ${(r.open / f).toFixed(1)} m of it in view (shortest way ${(r.short / f).toFixed(1)} m, ${(r.shortOpen / f).toFixed(1)} m in view); between the first 5 m and the last 3 m ${(r.middle / f).toFixed(1)} m against ${(r.shortMiddle / f).toFixed(1)} m; estimate ${(r.planned / f).toFixed(1)}; ${Math.round(r.rays / r.n)} rays, ${Math.round(r.frames / r.n)} frames of ${(r.cpu / r.n).toFixed(2)} ms cpu`);
    check(r.side / f > 0.95 && r.aim / f > 0.97, `routes end at the side (${r.side}/${r.found}) with a line of fire (${r.aim}/${r.found})`); check(r.blocked / f < 0.02, `routes can be walked (${r.blocked} blocked)`);
  }

  for (const [name, specialists] of [['basic', { ...all, squad: undefined }], ['squad', all]]) {
    seed = seed0; ctx.events = new Events(); ctx.errors.length = 0;
    const player = (ctx.player = { pos: world.spawns.player[0].pos.clone(), vel: V(0, 0, 0), yaw: 0, height: 1.8, health: 100, alive: true, deaths: 0, taken: 0, damage(n) { this.taken += n; this.health -= n; if (this.health <= 0 && this.alive) { this.alive = false; this.back = 3; this.deaths++; } } });
    const ai = createAI(ctx, specialists, { random }); ai.skirmish.update = () => {};
    const c = { kills: 0, calls: {}, most: 0, over: 0, fight: 0, shooters: [0, 0, 0, 0, 0, 0, 0], idle: 0, seenBy: 0, throws: 0, worst: 0, total: 0, orders: {} }, runs = [], dir = V(0, 0, 0), eye = V(0, 0, 0); let path = [], shot = 0, next = 0;
    ctx.events.on('kill', () => c.kills++); ctx.events.on('enemy:grenade', () => c.throws++); ctx.events.on('enemy:callout', (e) => { c.calls[e.kind] = (c.calls[e.kind] ?? 0) + 1; });
    const go = ai.go, order = ai.hooks.squad.order;
    ai.hooks.squad.order = (e) => { const o = order(e); c.orders[o] = (c.orders[o] ?? 0) + 1; return o; };
    ai.go = (e, state, arg) => {
      if (log && name === 'squad') console.log(ai.time.toFixed(2), `#${e.id} ${e.kitName} ${e.state} -> ${state} (${e.squad.role} ${e.squad.order} ${e.squad.group?.plan?.phase ?? ''})`);
      const run = e.run; if (run) { e.run = null; finish(e, run, state); }
      go(e, state, arg);
      if (state === 'flank' && e.alive && !e.memo.failed) {
        e.run = { e, from: e.pos.clone(), walked: 0, open: 0, last: e.pos.clone(), t: ai.time, trail: [e.pos.clone()], player: player.pos.clone(), others: ai.enemies.filter((o) => o !== e && o.mind.alert === 'combat').map((o) => o.pos.clone()) };
        // What the shortest way to the same place would show.
        let from = e.pos.clone(), open = 0, walk = 0; ai.target.refresh(); for (const q of world.nav.findPath(e.pos, e.move.dest)) { const l = from.distanceTo(q), n = Math.ceil(l * 2); for (let i = 0; i < n; i++) { const w = from.clone().lerp(q, (i + 0.5) / n); w.y += 1.15; if (ai.sight.clear(ai.target.eye, w)) open += l / n; } walk += l; from = q; }
        e.run.direct = open; e.run.short = walk;
      }
    };
    function finish(e, run, state) {
      run.to = state; run.seconds = ai.time - run.t; run.arrived = e.move.status === 'arrived'; const base = V(0, 0, 0); for (const p of run.others) base.add(p);
      if (run.others.length) { base.multiplyScalar(1 / run.others.length).sub(player.pos).setY(0); const own = e.pos.clone().sub(player.pos).setY(0); run.angle = (base.angleTo(own) * 180) / Math.PI; }
      run.route = e.squad.group?.plan?.route ?? run.route; run.took = e.took; run.end = e.pos.clone(); run.playerEnd = player.pos.clone(); runs.push(run);
    }
    for (let i = 0; i < seconds * 60; i++) {
      if (ai.enemies.length < count && ai.time > next) { next = ai.time + 1.2; const s = world.spawns.enemy.filter((p) => p.pos.distanceTo(player.pos) > 18); const p = s[(random() * s.length) | 0]; if (p) ai.spawn(p, { kit: ['rifle', 'rifle', 'rusher', 'gunner', 'rifle', 'breacher'][ai.stats.spawned % 6], alerted: true }); }
      if (!player.alive) { player.vel.set(0, 0, 0); if ((player.back -= DT) < 0) { player.alive = true; player.health = 100; player.pos.copy(world.spawns.player[0].pos); path = []; } }
      else {
        // Moves for 5 s, holds a place for 11 s; shoots at whoever is in front of him.
        if (!path.length) path = world.nav.findPath(player.pos, world.nav.randomPoint());
        const p = path[0]; if (p) { dir.subVectors(p, player.pos).setY(0); if (dir.length() < 0.3) path.shift(); else { dir.normalize().multiplyScalar(ai.time % 16 < 5 ? 4.4 : 0); player.vel.set(dir.x, player.vel.y - 15 * DT, dir.z); const r = world.capsuleMove(player.pos, player.vel, DT, { radius: 0.35, height: 1.8 }); if (r.grounded) player.vel.y = 0; } }
        player.health = Math.min(100, player.health + 9 * DT);
        if (ai.time > shot) { ai.target.refresh(); const e = ai.enemies.filter((x) => ai.sight.clear(ai.target.eye, x.eye)).sort((a, b) => a.pos.distanceTo(player.pos) - b.pos.distanceTo(player.pos))[0];
          if (e) { shot = ai.time + 0.28; dir.subVectors(e.eye, ai.target.eye).normalize(); player.yaw = Math.atan2(-dir.x, -dir.z); dir.x += (random() - 0.5) * 0.08; dir.y += (random() - 0.8) * 0.06; dir.z += (random() - 0.5) * 0.08; dir.normalize(); ctx.events.emit('weapon:fire', { weapon: 'falk7', origin: ai.target.eye, dir }); const h = ai.hitTest(ai.target.eye, dir, world.raycast(ai.target.eye, dir, 100)?.distance ?? 100); if (h) ai.damage(h.enemy, h.part === 'head' ? 58 : 24, { part: h.part, dir: dir.clone(), point: h.point, weapon: 'falk7' }); } }
      }
      const t0 = performance.now(); ai.update(DT); const ms = performance.now() - t0; c.total += ms; if (i > 300) c.worst = Math.max(c.worst, ms);
      let shooters = 0, seen = 0;
      for (const e of ai.enemies) {
        if (ai.time - e.gun.lastShotAt < 0.2) shooters++; if (e.mind.sees) seen++;
        if (e.run) { const d = e.pos.distanceTo(e.run.last); e.run.walked += d; if (d > 0 && ai.sight.clear(ai.target.eye, eye.copy(e.pos).setY(e.pos.y + 1.15))) e.run.open += d; e.run.last.copy(e.pos); if (i % 12 === 0) e.run.trail.push(e.pos.clone()); }
      }
      if (player.alive) { let ask = 0; for (const e of ai.enemies) if (ai.time - e.squad.askedAt < 0.1) ask++; if (ask) { c.asked = (c.asked ?? 0) + DT; c.askers = (c.askers ?? 0) + ask * DT; const h = ai.hooks.squad.special?.tokens.holders.size ?? 0; if (h) c.held = (c.held ?? 0) + DT; c.holders = (c.holders ?? 0) + h * DT; } }
      if (player.alive && seen) { c.fight += DT; c.shooters[Math.min(6, shooters)] += DT; c.seenBy += seen * DT; c.most = Math.max(c.most, shooters); if (shooters > ai.difficulty.tokens) c.over += DT; }
    }
    const long = runs.filter((r) => r.seconds > 0.3), sum = (f, l = long) => l.reduce((n, r) => n + f(r), 0), side = long.filter((r) => (r.arrived || r.to === 'engage') && r.angle > 50), pc = (n, d) => `${Math.round((100 * n) / (d || 1))}%`;
    table[name] = { kills: c.kills, shots: ai.stats.shots, hits: ai.stats.hits, taken: Math.round(player.taken), deaths: player.deaths, grenades: c.throws, 'flank runs': long.length, 'ends at the side': side.length, 'way m': +(sum((r) => r.walked) / (long.length || 1)).toFixed(1), 'player sees': pc(sum((r) => r.open), sum((r) => r.walked)), 'shortest way': pc(sum((r) => r.direct), sum((r) => r.short)), 'most at once': c.most, 'over limit s': +c.over.toFixed(1), 'none fires': pc(c.shooters[0], c.fight), 'mean ms': +(c.total / (seconds * 60)).toFixed(2), 'worst ms': +c.worst.toFixed(1) };
    console.log(name, JSON.stringify({ asked: c.asked, askers: c.askers, held: c.held, holders: c.holders, orders: c.orders, callouts: c.calls, 'seconds by number of shooters': c.shooters.map((n) => +n.toFixed(1)), ends: long.map((r) => `${r.arrived ? 'arrived' : r.to} ${Math.round(r.angle ?? 0)}°`).join(', ') }));
    const s = ai.hooks.squad.special; if (s) { if (log) for (const r of long) console.log(`run #${r.e.id} ${r.e.kitName} t=${r.t.toFixed(1)} ${r.seconds.toFixed(1)} s, ${r.arrived ? 'arrived' : r.to}, walked ${r.walked.toFixed(1)} open ${r.open.toFixed(1)} | shortest ${r.short.toFixed(1)} open ${r.direct.toFixed(1)} | planned ${r.route?.walk.toFixed(1)} open ${r.route?.open.toFixed(1)} | player moved ${r.player.distanceTo(r.playerEnd).toFixed(1)}, belief off ${r.route?.threat.distanceTo(r.player).toFixed(1)}`); console.log('squad', JSON.stringify(s.stats), 'tokens', JSON.stringify(s.tokens.stats), 'routes', JSON.stringify(s.routes.stats)); drawn.push(...long); check(c.most <= ai.difficulty.tokens + 1 && c.over < 1, `never more shooters than tokens (${ai.difficulty.tokens})`); check(ai.hooks.cover.special ? s.routes.available : true, 'routes available'); }
    check(!ctx.errors.length, `${name}: no errors ${ctx.errors.map((e) => e.message).join().slice(0, 400)}`); ai.clear(); if (s) check(!s.groups.length && !s.tokens.holders.size, 'empty after clear()');
  }
  console.table(table);
  if (svg) {
    const map = all.cover && createAI(ctx, all, { random }).hooks.cover.special.map, out = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="-46 -36 92 72" width="1840" height="1440"><rect x="-46" y="-36" width="92" height="72" fill="#15191c"/>'];
    for (let n = 0; n < map.count; n++) out.push(`<rect x="${(map.X[n] - 0.25).toFixed(2)}" y="${(map.Z[n] - 0.25).toFixed(2)}" width=".5" height=".5" fill="${map.Y[n] > 1.5 ? '#36485a' : '#2a3136'}"/>`);
    const tint = ['#ffb347', '#6fd3ff', '#9dff8a', '#ff8ad8', '#fff27a', '#b8a4ff', '#ff7a6b', '#7affd9'];
    drawn.slice(0, 8).forEach((r, i) => { const k = tint[i], line = r.trail.map((p) => `${p.x.toFixed(1)} ${p.z.toFixed(1)}`).join('L'); out.push(`<path d="M${line}" fill="none" stroke="${k}" stroke-width=".28"/><circle cx="${r.from.x}" cy="${r.from.z}" r=".45" fill="${k}"/><path d="M${r.end.x} ${r.end.z}L${r.playerEnd.x} ${r.playerEnd.z}" stroke="${k}" stroke-width=".07" stroke-dasharray=".4"/><rect x="${r.playerEnd.x - 0.5}" y="${r.playerEnd.z - 0.5}" width="1" height="1" fill="none" stroke="${k}" stroke-width=".2"/>${r.others.map((p) => `<circle cx="${p.x}" cy="${p.z}" r=".3" fill="none" stroke="${k}" stroke-width=".12"/>`).join('')}`); });
    writeFileSync(svg, out.join('\n') + '</svg>');
  }
} catch (e) { console.log('FAIL', e); bad++; } finally { await server.close(); }
console.log(bad ? `${bad} problem(s)` : 'squad ok'); process.exit(bad ? 1 : 0);
