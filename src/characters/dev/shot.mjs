// node src/characters/dev/shot.mjs <outDir> [--q "soldiers=stand,run&hitboxes=1"] [--size 1600x800] [--view name:x,y,z:lx,ly,lz[:fov]] [--times 0.2,0.4] [--js "code"]
import { createRequire } from 'node:module'; import { createServer } from 'vite'; import fs from 'node:fs';
const { chromium } = createRequire(import.meta.url)('/opt/node22/lib/node_modules/playwright'); const a = process.argv.slice(2), out = a[0], o = { q: '', size: '1600x800', js: null, times: null }, views = [];
for (let i = 1; i < a.length; i += 2) { const k = a[i].slice(2); if (k === 'view') { const [n, p, l, f] = a[i + 1].split(':'); views.push([n, p.split(',').map(Number), l.split(',').map(Number), f ? +f : undefined]); } else o[k] = a[i + 1]; }
fs.mkdirSync(out, { recursive: true }); const [width, height] = o.size.split('x').map(Number), root = new URL('../../..', import.meta.url).pathname;
const s = await createServer({ root, cacheDir: '/tmp/claude-0/s/922367658858/scratchpad/work/characters/vite', server: { port: 0, host: '127.0.0.1', hmr: false, watch: null }, logLevel: 'error' }); await s.listen();
const br = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  const pg = await br.newPage({ viewport: { width, height } }); pg.on('console', (m) => (['error', 'info'].includes(m.type()) && !/vite/.test(m.text())) && console.log(`[${m.type()}]`, m.text().slice(0, 600))); pg.on('pageerror', (e) => console.log('[pageerror]', e.message));
  await pg.goto(`http://127.0.0.1:${s.httpServer.address().port}/src/characters/dev/index.html?still=1&${o.q}`); await pg.waitForFunction(() => window.__DEV?.ready, null, { timeout: 90000 }); if (o.js) console.log('js ->', JSON.stringify(await pg.evaluate(o.js)));
  const snap = async (n, v) => { const d = await pg.evaluate((v) => { const c = __DEV; if (v) c.view(...v); c.renderer.render(c.scene, c.camera); return [c.canvas.toDataURL('image/png'), c.renderer.info.render.calls, c.renderer.info.render.triangles]; }, v); fs.writeFileSync(`${out}/${n}.png`, Buffer.from(d[0].split(',')[1], 'base64')); console.log(n, 'calls', d[1], 'tris', d[2]); };
  if (!views.length) views.push(['main', [1.5, 1.6, 9], [0, 0.95, 0]]);
  if (o.times) { let t = 0; for (const x of o.times.split(',').map(Number)) { await pg.evaluate((d) => __DEV.advance(d), x - t); t = x; for (const v of views) await snap(`${v[0]}_${x}`, v.slice(1)); } } else for (const v of views) await snap(v[0], v.slice(1));
  console.log('errors', JSON.stringify(await pg.evaluate(() => __DEV.errors)));
} catch (e) { console.log('FAILED', e.message); process.exitCode = 1; } finally { await br.close(); await s.close(); }
