// tools/test/heavy.sh node tools/maps/gerbergasse/look.mjs <outDir> <view,view|name@x,y,z@lx,ly,lz ...> [query] [1280x720]   Clean pictures (no HUD, no soldiers) of views in the running game, with draws and triangles of the whole frame.
import { createRequire } from 'node:module'; import { createServer } from 'vite'; import fs from 'node:fs';
const { chromium } = createRequire(import.meta.url)('/opt/node22/lib/node_modules/playwright'), [out, list, q = 'quality=high', size = '1280x720'] = process.argv.slice(2), [width, height] = size.split('x').map(Number), t0 = Date.now();
fs.mkdirSync(out, { recursive: true }); const s = await createServer({ cacheDir: `${fs.realpathSync(out)}/.vite`, server: { port: 0, host: '127.0.0.1', hmr: false, watch: null }, logLevel: 'error' }); await s.listen(); const br = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-dev-shm-usage'] });
try {
  const pg = await br.newPage({ viewport: { width, height } }); pg.setDefaultTimeout(200000); pg.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver|parallel_shader/.test(m.text())) console.log(`[${m.type()}]`, m.text().slice(0, 300)); }); pg.on('pageerror', (e) => console.log('page error', e.message));
  await pg.addInitScript(() => localStorage.setItem('ara.settings.v1', JSON.stringify({ dynamicResolution: false, ...JSON.parse(localStorage.getItem('ara.settings.v1') || '{}') })));
  await pg.goto(`http://127.0.0.1:${s.httpServer.address().port}/?map=gerbergasse&autostart=1&god=1&${q}`); await pg.waitForFunction(() => window.__ARA?.ready); await pg.addStyleTag({ content: 'body * { visibility: hidden !important } canvas:not(.map canvas) { visibility: visible !important }' });
  await pg.evaluate(() => { const v = __ARA.weapons?.viewmodelScene; if (v) v.visible = false; const A = __ARA; if (A.ai) { A.ai.clear?.(); A.ai.spawn = () => null; } });
  for (const v of list.split(',').join(' ').includes('@') ? list.split(';') : list.split(',')) {
    const [name, p, l] = v.split('@'); await pg.evaluate(([n, p, l]) => { const w = __ARA.world.layout.views[n], num = (t) => t.split(',').map(Number); __ARA.ai?.clear?.(); __ARA.debug.view(p ? num(p) : w[0], l ? num(l) : w[1]); }, [name, p, l]);
    await pg.waitForTimeout(2500); await pg.screenshot({ path: `${out}/${name}.png`, timeout: 60000 });
    console.log(((Date.now() - t0) / 1000).toFixed(0), name, JSON.stringify(await pg.evaluate(() => { const i = __ARA.renderer.info; return { calls: i.render.calls, tris: i.render.triangles, tex: i.memory.textures, tier: __ARA.tier?.id ?? __ARA.settings?.quality, errors: __ARA.errors.length }; })));
  }
} catch (e) { console.log('FAILED', e.message.slice(0, 300)); process.exitCode = 1; } finally { await br.close(); await s.close(); fs.rmSync(`${out}/.vite`, { recursive: true, force: true }); }
