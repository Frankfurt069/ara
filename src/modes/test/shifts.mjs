// node src/modes/test/shifts.mjs [map=<id>|all] [seconds=300] [seed=1]
// Plays "Schichtdienst" on the real maps without a browser: real navigation, collision, AI and mode, plain capsules as soldiers.
// A stand-in holds a place, walks to the crate in every break and shoots at whom he sees.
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

  console.log(`--- ${id}`); mode.start('wellen', { random }); const { match } = mode, eye = new THREE.Vector3(), dir = new THREE.Vector3(), rounds = [], states = {}, DT = 1 / 30; let shotAt = 0, crates = 0, opened = 0, stuck = 0, lived = 0, longest = 0, where = '', state = 'none', from = 0;
  ctx.scene ??= new THREE.Scene(); ctx.events.on('round:start', (e) => { from = match.time; }); ctx.events.on('round:end', (e) => rounds.push(`${e.round}: ${Math.round(match.time - from)} s`)); ctx.events.on('mode:crate', () => opened++); const pressed = new Set(); ctx.input = { pressed: (a) => pressed.has(a) };
  const crate = () => mode.hud?.marks?.[0];
  for (let t = 0; t < seconds && ctx.state === 'playing'; t += DT) {
    pressed.clear(); const goal = crate(); if (goal?.on && state !== goal.pos.x) { state = goal.pos.x; crates++; }
    if (player.alive) {
      let foe = null, d = 1e9; for (const e of ctx.ai.enemies) { const x = e.pos.distanceTo(player.pos); if (x < d && match.spawns.sees(player.pos, e.pos)) { d = x; foe = e; } }
      if (goal?.on && mode.hud.phase === 'break') { if (!path.length) path = world.nav.findPath(player.pos, goal.pos); } else path = []; const p = path[0];
      if (p) { dir.subVectors(p, player.pos).setY(0); if (dir.length() < 0.35) path.shift(); else player.vel.copy(dir.normalize().multiplyScalar(4.8)).setY(-3); } else player.vel.set(0, -3, 0);
      const r = world.capsuleMove(player.pos, player.vel, DT, { radius: 0.35, height: 1.8 }); if (r?.pos && r.pos !== player.pos) player.pos.copy(r.pos); if (/kiste/.test(mode.hud.hint)) pressed.add('interact');
      if (foe) { player.yaw = Math.atan2(player.pos.x - foe.pos.x, player.pos.z - foe.pos.z); if (ctx.ai.time > shotAt) { shotAt = ctx.ai.time + 0.2; eye.copy(player.pos).setY(player.pos.y + 1.65); dir.subVectors(foe.eye, eye).normalize(); ctx.events.emit('weapon:fire', { weapon: 'falk7', origin: eye, dir }); if (random() < 0.33) foe.damage(28, { weapon: 'falk7', part: 'torso', point: foe.eye.clone(), dir: dir.clone() }); } } else shotAt = Math.max(shotAt, ctx.ai.time + 0.4);
      if (ctx.ai.time - player.hurtAt > 5) player.health = Math.min(100, player.health + 30 * DT);
    }
    ctx.ai.update(DT); mode.update(DT);
    for (const e of ctx.ai.enemies) { states[e.state] = (states[e.state] ?? 0) + 1; e.testAt ??= e.pos.clone(); e.testStill ??= 0; if (e.pos.distanceTo(e.testAt) > 1.2 || e.mind.sees) {  if (e.testStill > 8) stuck += e.testStill; e.testAt.copy(e.pos); e.testStill = 0; } else { e.testStill += DT; if (e.testStill > longest) { longest = e.testStill; where = `${e.state} at ${e.pos.toArray().map((x) => x.toFixed(1))} ${e.move.status} alert ${e.mind.alert} known ${e.mind.known}, player ${player.pos.toArray().map((x) => x.toFixed(1))}`; } } lived += DT; }
  }
  const all = Object.values(states).reduce((a, b) => a + b, 0); console.log(`shifts ${rounds.join(', ')}; kills ${match.stats.kills}, losses ${match.stats.deaths}, state ${ctx.state} after ${Math.round(match.time)} s, title ${mode.result?.title ?? '-'}`); console.log(Object.entries(states).map(([k, v]) => `${k} ${Math.round(v / all * 100)} %`).join(', '));
  check(!ctx.errors.length, `no errors ${ctx.errors.map((e) => e.message.slice(0, 300)).join()}`); check(rounds.length > 0, 'shifts end'); check(crates >= Math.min(1, rounds.length) , `${crates} crates placed, ${opened} opened`); check(stuck / lived < 0.12, `nobody stands around: ${(stuck / lived * 100).toFixed(1)} %, longest ${longest.toFixed(0)} s (${where})`);
  mode.quit(); check(!ctx.ai.enemies.length, 'nobody is left after quitting');
} catch (e) { console.log('FAIL', id, e); bad++; }
await server.close(); console.log(bad ? `${bad} problem(s)` : 'shifts ok'); process.exit(bad ? 1 : 0);
