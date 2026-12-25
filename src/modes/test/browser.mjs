// node src/modes/test/browser.mjs [outDir]   Plays "Schichtdienst" in the real game with the real map, AI and UI.
// Software rendering is slow, so the game systems are stepped by hand between the pictures.
import { createRequire } from 'node:module'; import { createServer } from 'vite'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const { chromium } = createRequire(import.meta.url)('/opt/node22/lib/node_modules/playwright'), out = process.argv[2];
const server = await createServer({ server: { port: 0, host: '127.0.0.1', hmr: false, watch: null }, cacheDir: fs.mkdtempSync(path.join(os.tmpdir(), 'ara-modes-')), logLevel: 'silent' }); await server.listen();
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let failed = 0; const check = (name, ok, info = '') => { if (!ok) failed++; console.log(ok ? 'ok  ' : 'FAIL', name, typeof info === 'string' ? info : JSON.stringify(info)); };
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  page.on('pageerror', (e) => console.log('[pageerror]', e.message)); page.on('console', (m) => (m.type() === 'error' || m.text().includes('[mode')) && console.log(`[${m.type()}]`, m.text().slice(0, 300)));
  await page.addInitScript(() => localStorage.setItem('ara.settings.v1', JSON.stringify({ dynamicResolution: false, quality: 'low' })));
  await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/?mute=1`); await page.waitForFunction(() => window.__ARA?.ready, null, { timeout: 90000 });
  const snap = async (name) => { if (!out) return; fs.mkdirSync(out, { recursive: true }); await page.waitForTimeout(1200); await page.screenshot({ path: `${out}/${name}.png`, timeout: 60000 }); };
  await page.evaluate(() => {
    const g = window.__ARA; window.log = []; for (const n of ['state', 'round:start', 'round:end', 'mode:announce', 'mode:end']) g.events.on(n, (e) => log.push(n));
    // Steps the game without drawing. god: the round is about the mode here, not about surviving.
    window.play = (seconds, each) => { for (let t = 0; t < seconds && g.state === 'playing'; t += 0.05) { g.time += 0.05; g.ai?.update?.(0.05); g.mode.update(0.05); if (each?.() === false) break; } };
    window.look = () => ({ state: g.state, ...g.mode.hud, alive: g.ai?.enemies?.length, errors: g.errors.filter((e) => e.name.startsWith('mode')) });
  });
  check('menu first, no match', await page.evaluate(() => __ARA.state === 'menu' && !__ARA.mode.hud), await page.evaluate(() => __ARA.mode.list));
  await page.evaluate(() => { __ARA.debug.god = true; __ARA.ui?.flow ? __ARA.ui.flow.start() : __ARA.events.emit('ui:start', { mode: 'wellen' }); });
  let s = await page.evaluate(() => look()); check('start through the UI', s.state === 'playing' && s.phase === 'prep', s); await snap('1-start');
  s = await page.evaluate(() => { play(7); return look(); }); check('first round runs', s.phase === 'wave' && s.round === 1, s);
  const spawns = await page.evaluate(() => { const g = __ARA, seen = [], t0 = performance.now(); const off = g.events.on('enemy:spawn', ({ enemy }) => seen.push({ at: enemy.pos.toArray().map((n) => +n.toFixed(1)), far: +enemy.pos.distanceTo(g.player.pos).toFixed(0), inSight: g.mode.match.spawns.sees(enemy.pos, g.player.pos) })); play(25); off(); return { seen, ms: Math.round(performance.now() - t0) }; });
  check('soldiers arrive out of sight', spawns.seen.length > 0 && spawns.seen.every((x) => x.far >= 15), spawns);
  s = await page.evaluate(() => { const a = __ARA.ai.describe(); return a.map((e) => [e.kit, e.state, e.alert, e.pos]); }); check('they are on the way', s.some((e) => e[2] !== 'calm'), s);
  s = await page.evaluate(() => { // a real shot at a soldier put in front of the player
    const g = __ARA, e = g.ai.enemies[0], c = g.camera, p = g.player.pos; g.debug.pinned = false; e.pos.set(p.x, p.y, p.z - 6); e.updateEye(); e.body.sync(0); c.position.set(p.x, e.eye.y - 0.3, p.z); c.lookAt(e.eye.x, e.eye.y - 0.3, e.eye.z); c.updateMatrixWorld();
    const before = g.mode.score; for (let i = 0; i < 40 && e.alive; i++) g.weapons.machine.out.shot(i); g.weapons.machine.out.shot(1); return { ...g.mode.stats, gained: g.mode.score - before, reserve: g.weapons.reserve }; });
  check('shots, hits and kills are counted', s.kills === 1 && s.hits > 0 && s.hits <= s.shots && s.gained >= 100 && s.byWeapon.falk7 === 1, s);
  await snap('2-wave');
  s = await page.evaluate(() => { play(60, () => { if (__ARA.ai.enemies.length) __ARA.debug.killAll(); return __ARA.mode.hud.phase === 'wave'; }); return look(); }); check('round ends, break follows', s.phase === 'break' && s.round === 2, s); await snap('3-break');
  s = await page.evaluate(() => { play(13); return look(); }); check('second round', s.phase === 'wave' && s.round === 2, s);
  s = await page.evaluate(() => { const g = __ARA; g.debug.god = false; const lives = []; for (let i = 0; i < 3; i++) { g.player.damage(1000, g.player.pos); lives.push(g.mode.hud.lives, g.player.alive); play(4.2); g.debug.god = false; play(2.1, () => { g.debug.god = true; }); g.debug.god = false; } return { lives, ...look(), result: g.mode.result }; });
  check('three deaths end the match', s.state === 'over' && !!s.result, s); await snap('4-over');
  s = await page.evaluate(() => { __ARA.ui?.flow?.restart?.(); const a = look(); __ARA.ui?.flow?.pause?.(); const b = __ARA.state; __ARA.ui?.flow?.resume?.(); const c = __ARA.state; __ARA.ui?.flow?.quit?.(); return [a.state, a.round, b, c, __ARA.state, __ARA.ai.enemies.length]; }); check('again, pause, resume, quit', s.join() === 'playing,1,paused,playing,menu,0', s);
  s = await page.evaluate(() => { __ARA.debug.round(30); __ARA.debug.god = true; play(8); const t = performance.now(); let n = 0, most = 0; play(30, () => { n++; most = Math.max(most, __ARA.ai.enemies.length); }); return { ...look(), most, msPerStep: +((performance.now() - t) / n).toFixed(2) }; }); check('late round', s.round === 30 && s.most > 3, s);
  console.log('events', JSON.stringify(await page.evaluate(() => log.reduce((a, n) => ((a[n] = (a[n] ?? 0) + 1), a), {}))), 'all errors', JSON.stringify(await page.evaluate(() => __ARA.errors.map((e) => [e.name, e.message.slice(0, 160)]))));
} catch (e) { failed++; console.log('FAILED', e.message); } finally { await browser.close(); await server.close(); fs.rmSync(server.config.cacheDir, { recursive: true, force: true }); process.exitCode = failed ? 1 : 0; }
