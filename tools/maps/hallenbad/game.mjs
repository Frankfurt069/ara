// tools/test/heavy.sh node tools/maps/hallenbad/game.mjs <outDir> [--q "quality=high"] [--size 1280x720] [--views hall,basin] [--at "x,y,z>x,y,z;..."] [--phone]
// Pictures of the Hallenbad in the running game, weapon and picture chain included. Edits of other people do not reload the page.
import { createRequire } from 'node:module'; import { createServer } from 'vite'; import fs from 'node:fs';
const { chromium } = createRequire(import.meta.url)('/opt/node22/lib/node_modules/playwright'), a = process.argv.slice(2), out = a.shift(), opt = { q: 'quality=high', size: '1280x720', views: '', at: '' }; while (a.length) { const k = a.shift().slice(2); opt[k] = k === 'phone' ? true : a.shift(); }
const [width, height] = opt.size.split('x').map(Number), t0 = Date.now(), say = (...x) => console.log(((Date.now() - t0) / 1000).toFixed(0).padStart(3), ...x); fs.mkdirSync(out, { recursive: true });
const s = await createServer({ cacheDir: `${fs.realpathSync(out)}/.vite`, server: { port: 0, host: '127.0.0.1', hmr: false, watch: null }, logLevel: 'error' }); await s.listen();
const br = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  const pg = await br.newPage({ viewport: { width, height } }); pg.setDefaultTimeout(150000); pg.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver|parallel_shader/.test(m.text()) && say(`[${m.type()}]`, m.text().slice(0, 500))); pg.on('pageerror', (e) => say('page error', e.message));
  await pg.addInitScript(() => localStorage.setItem('ara.settings.v1', JSON.stringify({ dynamicResolution: false })));
  await pg.goto(`http://127.0.0.1:${s.httpServer.address().port}/?map=hallenbad&autostart=1&mode=wellen&god=1&${opt.phone ? 'phone=1' : opt.q}`); await pg.waitForFunction(() => window.__ARA?.ready && __ARA.state === 'playing', null, { polling: 500 }); say('playing');
  await pg.evaluate(() => { __ARA.debug.freeze?.(); }); const views = await pg.evaluate(() => __ARA.world.layout.views), list = [...Object.entries(views).filter(([n]) => opt.views.split(',').includes(n)), ...(opt.at ? opt.at.split(';').map((v, i) => [`at${i}`, v.split('>').map((p) => p.split(',').map(Number))]) : [])];
  await pg.waitForTimeout(4000);
  for (const [n, [p, l]] of list) { await pg.evaluate(([p, l]) => __ARA.debug.view(p, l), [p, l]); await pg.waitForTimeout(2500); await pg.screenshot({ path: `${out}/${n}.png`, timeout: 100000 }); say(n, JSON.stringify(await pg.evaluate(() => ({ calls: __ARA.renderer.info.render.calls, tris: __ARA.renderer.info.render.triangles, errors: __ARA.errors.length })))); }
} catch (e) { say('FAIL', e.message.slice(0, 400)); process.exitCode = 1; } finally { await br.close(); await s.close(); fs.rmSync(`${out}/.vite`, { recursive: true, force: true }); }
