// node tools/vista/terrain/stage.mjs <outDir> [--parts town,trees] [--quality high] [--size 1280x720] name:x,y,z:tx,ty,tz[:fov] ...
import { createRequire } from 'node:module'; import { createServer } from 'vite'; import fs from 'node:fs';
const { chromium } = createRequire(import.meta.url)('/opt/node22/lib/node_modules/playwright'), a = process.argv.slice(2), out = a.shift(), o = { parts: '', quality: 'high', size: '1280x720' }, views = [];
while (a.length) { const v = a.shift(); if (v.startsWith('--')) o[v.slice(2)] = a.shift(); else views.push(v.split(':')); }
fs.mkdirSync(out, { recursive: true }); const [w, h] = o.size.split('x').map(Number), s = await createServer({ server: { port: 0, host: '127.0.0.1', hmr: false, watch: null }, logLevel: 'error' }); await s.listen();
const br = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  const pg = await br.newPage({ viewport: { width: w, height: h } }); pg.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/GPU stall/.test(m.text()) && console.log(`[${m.type()}]`, m.text().slice(0, 900))); pg.on('pageerror', (e) => console.log('[pageerror]', e.message));
  await pg.goto(`http://127.0.0.1:${s.httpServer.address().port}/tools/vista/terrain/stage.html?quality=${o.quality}&parts=${o.parts}`, { timeout: 90000 }); await pg.waitForFunction(() => window.ready, null, { timeout: 200000 }); console.log(JSON.stringify(await pg.evaluate(() => window.info)));
  for (const [n, p, l, f] of views) { const r = await pg.evaluate(([p, l, f]) => { const i = window.shot(p, l, f); return [i, document.getElementById('c').toDataURL('image/png')]; }, [p.split(',').map(Number), l.split(',').map(Number), Number(f ?? 60)]); fs.writeFileSync(`${out}/${n}.png`, Buffer.from(r[1].split(',')[1], 'base64')); console.log(n, JSON.stringify(r[0])); }
} catch (e) { console.log('FAILED', e.message); process.exitCode = 1; } finally { await br.close(); await s.close(); }
