// node tools/maps/shots.mjs <outDir> [--map id] [--steps menu,picker,views,play,pause,switch:<id>] [--q "quality=low"] [--size 1600x900] [--card]
// Pictures of one map in the real game: menu, choice of the map, every view of layout.views, a match with the minimap, and the pause plan.
// switch:<id> presses the card of another map and checks that the page comes back to the same place. --card writes public/maps/<id>/card.webp from the first view.
import { createRequire } from 'node:module'; import { createServer } from 'vite'; import fs from 'node:fs';
const { chromium } = createRequire(import.meta.url)('/opt/node22/lib/node_modules/playwright'), a = process.argv.slice(2), out = a.shift(), opt = { map: 'salzwerk', steps: 'menu,views,play,pause', q: '', size: '1600x900', views: '' };
while (a.length) { const k = a.shift().replace(/^--/, ''); opt[k] = a[0] && !a[0].startsWith('--') ? a.shift() : true; } const [width, height] = opt.size.split('x').map(Number); let bad = 0;
fs.mkdirSync(out, { recursive: true }); const server = await createServer({ cacheDir: `${fs.realpathSync(out)}/.vite`, server: { port: 0, host: '127.0.0.1', hmr: false, watch: null }, logLevel: 'error' }); await server.listen();
const br = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), start = Date.now(), say = (...x) => console.log(((Date.now() - start) / 1000).toFixed(0).padStart(3), ...x);
const check = (ok, text) => { say(ok ? 'ok  ' : 'FAIL', text); if (!ok) bad++; };
try {
  const pg = await br.newPage({ viewport: { width, height } }); pg.setDefaultTimeout(90000); pg.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver/.test(m.text())) say(`[${m.type()}]`, m.text().slice(0, 400)); }); pg.on('pageerror', (e) => check(false, `page error ${e.message}`));
  await pg.addInitScript(() => localStorage.setItem('ara.settings.v1', JSON.stringify({ dynamicResolution: false, ...JSON.parse(localStorage.getItem('ara.settings.v1') || '{}') })));
  const base = `http://127.0.0.1:${server.httpServer.address().port}/`, snap = async (n) => { await pg.screenshot({ path: `${out}/${n}.png`, timeout: 60000 }); say(n); };
  const up = async () => { await pg.waitForFunction(() => window.__ARA?.ready && document.querySelector('.menu .nav__item--lead')?.offsetParent, null, { polling: 500 }); await pg.waitForTimeout(1500); };
  await pg.goto(`${base}?map=${opt.map}&${opt.q}`); if (opt.steps.includes('loading')) { await pg.waitForSelector('.load__place h1'); await pg.waitForTimeout(1500); await snap('loading'); } await up();
  const info = await pg.evaluate(() => ({ id: __ARA.world.id, errors: __ARA.errors, views: __ARA.world.layout.views })); check(info.id === opt.map && !info.errors.length, `${info.id} is up ${JSON.stringify(info.errors).slice(0, 500)}`);
  for (const step of opt.steps.split(',')) {
    if (step === 'menu') await snap('menu');
    if (step === 'picker') { await pg.evaluate(() => document.querySelector('.here').click()); await pg.waitForFunction(() => [...document.querySelectorAll('.site__photo')].every((i) => i.complete), null, { polling: 300 }); check(await pg.evaluate(() => { const l = [...document.querySelectorAll('.sites .site__photo')]; return l.length === document.querySelectorAll('.site').length && l.every((i) => i.naturalWidth > 0); }), 'every map has its picture'); await pg.waitForTimeout(3000); await snap('picker'); await pg.evaluate(() => __ARA.ui.back()); }
    if (step === 'views' || step === 'play' || step === 'pause') await pg.evaluate(() => { if (__ARA.state === 'menu') __ARA.mode.start('wellen'); });
    if (step === 'views') { const views = Object.entries(info.views).filter(([n]) => !opt.views || opt.views.split(',').includes(n)); let card = opt.card;
      await pg.evaluate(() => { __ARA.ui.layers.hud.style.visibility = 'hidden'; const v = __ARA.weapons?.root ?? null; if (v) v.visible = false; });
      for (const [n, [p, l]] of views) { await pg.evaluate(([p, l]) => __ARA.debug.view(p, l), [p, l]); await pg.waitForTimeout(1500); await snap(`view-${n}`);
        if (card) { card = false; const shot = `${out}/view-${n}.png`; const { execFileSync } = await import('node:child_process'); execFileSync(process.env.PYTHON ?? 'python3', ['-I', new URL('./card.py', import.meta.url).pathname, shot, `public/maps/${opt.map}/card.webp`]); say('card written'); } }
      await pg.evaluate(() => { __ARA.ui.layers.hud.style.visibility = ''; __ARA.debug.pinned = false; }); }
    if (step === 'play') { await pg.waitForTimeout(2500); await snap('play'); const m = await pg.locator('.map__view').first(); await m.screenshot({ path: `${out}/minimap.png` }); }
    if (step === 'pause') { await pg.evaluate(() => __ARA.mode.pause()); await pg.waitForTimeout(1500); await snap('pause'); await pg.evaluate(() => __ARA.mode.quit()); await pg.waitForTimeout(500); }
    if (step.startsWith('switch:')) {
      const to = step.slice(7), name = await pg.evaluate(async (to) => (await import('/src/map/maps/index.js')).mapInfo(to).name, to);
      await pg.evaluate(() => document.querySelector('.here').click()); await pg.waitForTimeout(500); await Promise.all([pg.waitForNavigation({ waitUntil: 'commit' }), pg.evaluate((name) => [...document.querySelectorAll('.site')].find((s) => s.querySelector('.mode__name').textContent === name).click(), name)]);
      await pg.waitForFunction(() => window.__ARA?.ready !== true); await up(); await pg.waitForTimeout(1000); const now = await pg.evaluate(() => ({ id: __ARA.world.id, stored: JSON.parse(localStorage.getItem('ara.settings.v1')).map, focus: document.activeElement?.className, shown: document.querySelector('.here__name')?.textContent, errors: __ARA.errors.length, back: sessionStorage.getItem('ara.return'), url: location.search }));
      check(now.id === to && now.stored === to && now.focus === 'here' && now.shown === name && !now.errors && !now.back, `change of map comes back to the menu: ${JSON.stringify(now)}`); await snap(`switched-${to}`);
    }
  }
} catch (e) { check(false, e.message); } finally { await br.close(); await server.close(); fs.rmSync(`${out}/.vite`, { recursive: true, force: true }); }
process.exitCode = bad ? 1 : 0;
