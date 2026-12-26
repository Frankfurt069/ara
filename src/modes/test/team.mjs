// node src/modes/test/team.mjs [map=<id>|all] [seconds=300] [seed=1] [player=bot|away]
// Plays "Schichtwechsel" on the real maps without a browser: real navigation, collision, AI and mode, plain capsules as soldiers.
// player=bot: a simple stand-in walks to the fight and shoots; away: he never takes part, which shows how equal the teams are.
import fs from 'node:fs'; import { createServer } from 'vite'; import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../../..', import.meta.url)), arg = (n, d) => process.argv.find((a) => a.startsWith(n + '='))?.slice(n.length + 1) ?? d, asked = arg('map', 'salzwerk'), seconds = +arg('seconds', 300), plays = arg('player', 'bot') === 'bot';
const server = await createServer({ root, server: { middlewareMode: true, hmr: false, watch: null }, appType: 'custom', logLevel: 'error' }), load = (f) => server.ssrLoadModule(f), home = root + 'src/map/maps/';
const ids = asked === 'all' ? fs.readdirSync(home).filter((d) => fs.existsSync(`${home}${d}/info.js`)) : [asked]; let bad = 0; const check = (ok, text) => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', text); };
for (const id of ids) try {
  let seed = +arg('seed', 1); const random = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const THREE = await load('three'), { Events } = await load('/src/core/events.js'), { createAI } = await load('/src/ai/core.js'), { createFlow } = await load('/src/modes/flow.js'), { createRegistry } = await load('/src/modes/registry.js'), { createReporter } = await load('/src/modes/report.js'), { loadProgress } = await load('/src/modes/progressHook.js');
  const params = new URLSearchParams(`map=${id}&base=all`), quiet = [console.error, console.warn]; console.error = console.warn = () => {};
  const ctx = { THREE, scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(), renderer: { capabilities: { getMaxAnisotropy: () => 8 } }, settings: { quality: 'high' }, params, errors: [], events: new Events(), state: 'menu',
    assets: { texture: () => new THREE.Texture(), material: (name) => { const m = new THREE.MeshStandardMaterial(); m.name = name; return m; }, tile: () => 3, hdri: () => Promise.reject(new Error('-')), gltf: () => Promise.reject(new Error('-')) } };
  const world = (ctx.world = await (await load('/src/map/index.js')).create(ctx)); [console.error, console.warn] = quiet; delete ctx.scene;
  const player = (ctx.player = { pos: new THREE.Vector3(), vel: new THREE.Vector3(), yaw: 0, height: 1.8, health: 100, maxHealth: 100, alive: true, hurtAt: -9, respawn(s) { this.pos.copy(s.pos); this.vel.set(0, 0, 0); this.yaw = s.yaw; this.health = 100; this.alive = true; path = []; ctx.events.emit('player:respawn', {}); },
    damage(n, from, info) { if (!this.alive) return; this.health -= n; this.hurtAt = ctx.ai.time; ctx.events.emit('player:hurt', { amount: n, fromPos: from }); if (this.health <= 0) { this.alive = false; ctx.events.emit('player:death', { info, fromPos: from }); } } }); let path = [];
  const specialists = {}; for (const n of ['perception', 'cover', 'squad', 'combat']) specialists[n] = await load(`/src/ai/${n}.js`); ctx.ai = createAI(ctx, specialists, { random });
  const report = createReporter(ctx), registry = await createRegistry({ './tdm.js': () => load('/src/modes/tdm.js') }, report, world.info), mode = (ctx.mode = createFlow(ctx, registry, report)); mode.progress = await loadProgress(null, mode, ctx, report);

  console.log(`--- ${id}`); mode.start('tdm', { random }); const { match } = mode, V = () => new THREE.Vector3(), eye = V(), dir = V(), count = {}, back = []; let shotAt = 0, seenOnArrival = 0, close = [], worst = 0, sum = 0, frames = 0, first = null; const states = {}, shots = {};
  for (const n of ['bot:kill', 'kill', 'enemy:grenade', 'ally:grenade', 'player:death', 'mode:announce', 'enemy:smoke', 'ally:smoke']) ctx.events.on(n, (e) => { count[n] = (count[n] ?? 0) + 1; if (n === 'mode:announce') back.push(`${Math.round(match.time)}s ${e.title}`); if (n === 'bot:kill') first ??= match.time; });
  const all = () => [...ctx.ai.enemies, ...ctx.ai.friends.enemies]; let gap = 1e9; for (const a of ctx.ai.enemies) for (const b of ctx.ai.friends.enemies) gap = Math.min(gap, a.pos.distanceTo(b.pos));
  check(ctx.ai.enemies.length === 5 && ctx.ai.friends.enemies.length === 4, 'five against five'); check(gap > 18, `teams start ${gap.toFixed(0)} m apart`); check(all().every((a) => all().every((b) => a === b || a.pos.distanceTo(b.pos) > 0.6)), 'nobody stands inside another');
  const { respawn } = player; if (!plays) { player.alive = false; player.respawn = () => {}; }
  ctx.events.on('enemy:spawn', ({ enemy: e }) => { if (match.time < 1) return; const by = ctx.ai.friends.enemies.filter((o) => match.spawns.sees(o.pos, e.pos)).length + (player.alive && match.spawns.sees(player.pos, e.pos) ? 1 : 0); if (by) seenOnArrival++; close.push(Math.min(...[...ctx.ai.friends.enemies, ...(player.alive ? [player] : [])].map((o) => o.pos.distanceTo(e.pos)))); });
  const DT = 1 / 30; let stuck = 0, lived = 0, longest = 0, where = '';
  for (let t = 0; t < seconds && ctx.state === 'playing'; t += DT) {
    if (plays && player.alive && mode.hud.phase === 'fight') { // the stand-in: to the nearest opponent, half a second to react, five shots a second, one of them hits
      let foe = null, d = 1e9; for (const e of ctx.ai.enemies) { const x = e.pos.distanceTo(player.pos); if (x < d) { d = x; foe = e; } }
      const sees = foe && d < 45 && match.spawns.sees(player.pos, foe.pos);
      if (!sees && foe && !path.length) path = world.nav.findPath(player.pos, foe.pos).slice(0, 12); const p = path[0];
      if (!sees && p) { dir.subVectors(p, player.pos).setY(0); if (dir.length() < 0.35) path.shift(); else player.vel.copy(dir.normalize().multiplyScalar(4.8)).setY(-3); } else player.vel.set(0, -3, 0);
      const r = world.capsuleMove(player.pos, player.vel, DT, { radius: 0.35, height: 1.8 }); if (r?.pos && r.pos !== player.pos) player.pos.copy(r.pos);
      if (foe) player.yaw = Math.atan2(player.pos.x - foe.pos.x, player.pos.z - foe.pos.z);
      if (!sees) shotAt = Math.max(shotAt, ctx.ai.time + 0.5); if (sees && ctx.ai.time > shotAt) { shotAt = ctx.ai.time + 0.2; eye.copy(player.pos).setY(player.pos.y + 1.65); dir.subVectors(foe.eye, eye).normalize(); ctx.events.emit('weapon:fire', { weapon: 'falk7', origin: eye, dir }); if (random() < 0.2) foe.damage(24, { weapon: 'falk7', part: 'torso', dir: dir.clone(), point: foe.eye.clone() }); }
      if (ctx.ai.time - player.hurtAt > 5) player.health = Math.min(100, player.health + 30 * DT);
    }
    const t0 = performance.now(); ctx.ai.update(DT); mode.update(DT); const ms = performance.now() - t0; if (frames++ > 60) { sum += ms; worst = Math.max(worst, ms); }
    if (frames % 15 === 0) for (const e of all()) states[e.state] = (states[e.state] ?? 0) + 1;
    for (const e of all()) { e.testAt ??= e.pos.clone(); e.testStill ??= 0; if (e.pos.distanceTo(e.testAt) > 1.2 || e.mind.sees) { if (e.testStill > longest) { longest = e.testStill; where = e.state; } if (e.testStill > 8) stuck += e.testStill; e.testAt.copy(e.pos); e.testStill = 0; } else e.testStill += DT; lived += DT; }
    if (all().some((e) => !Number.isFinite(e.pos.x + e.pos.y + e.pos.z) || e.pos.y < (world.layout.bottom ?? 0) - 1.5)) { check(false, 'somebody fell out of the world'); break; }
    if (mode.id !== 'tdm') { check(false, 'the mode ended with an error'); break; }
  }
  const h = mode.hud, { own, foe } = h.teams, total = own.score + foe.score; close.sort((a, b) => a - b);
  console.log(`${own.score}:${foe.score} after ${Math.round(match.time)} s, first kill ${first?.toFixed(0)} s, ${(total / match.time * 60).toFixed(1)} a minute, update ${(sum / frames).toFixed(2)} ms, worst ${worst.toFixed(0)}`); console.log(JSON.stringify({ states, count })); console.log(back.join(' | '));
  console.log(h.board.rows.map((r) => `${r.name} ${r.kills}/${r.deaths}/${r.assists}`).join(', '));
  check(stuck / lived < 0.12, `nobody stands around: ${(stuck / lived * 100).toFixed(1)} % of the time on one spot for more than 8 s without seeing anybody, longest ${longest.toFixed(0)} s (${where})`);
  check(!ctx.errors.length, `no errors ${ctx.errors.map((e) => e.message.slice(0, 300)).join()}`); check(total > match.time / 15, 'there is a fight'); check(h.board.rows.reduce((n, r) => n + r.kills, 0) === total && h.board.rows.reduce((n, r) => n + r.deaths, 0) === total, 'kills, losses and points agree');
  check(seenOnArrival === 0, `${close.length} opponents came back, ${seenOnArrival} in view, nearest ${close[0]?.toFixed(0)} m, usually ${close[close.length >> 1]?.toFixed(0)} m`); check(Math.min(own.score, foe.score) / Math.max(own.score, foe.score) > (plays ? 0.4 : 0.55), 'the match is open');
  if (ctx.state === 'over') { const r = mode.result; check(Math.max(own.score, foe.score) === 50 || match.time > 590, `ended: ${r.title}, won ${r.won}`); mode.restart(); check(ctx.state === 'playing' && mode.hud.teams.own.score === 0 && all().length === 9, 'starts again'); }
  player.respawn = respawn; mode.quit(); check(!ctx.ai.sides && !ctx.ai.enemies.length && !ctx.ai.friends.enemies.length, 'nobody is left after quitting');
  mode.start('wellen'); for (let i = 0; i < 300; i++) { ctx.ai.update(DT); mode.update(DT); } check(!ctx.ai.sides && ctx.ai.enemies.length > 0 && ctx.ai.target.who === null, '"Schichtdienst" works afterwards'); mode.quit();
} catch (e) { console.log('FAIL', id, e); bad++; }
await server.close(); console.log(bad ? `${bad} problem(s)` : 'team mode ok'); process.exit(bad ? 1 : 0);
