// tools/test/heavy.sh node tools/maps/gerbergasse/render.mjs <outDir> [--views square,hall|all] [--q "quality=high"] [--size 1280x720] [--at "x,y,z>x,y,z;..."] [--js file]
// Quick pictures of the map alone, without the game around it (tools/maps/hallenbad/page.js). Prints draw calls and triangles of every view, shader errors and parts that fell back.
import { createRequire } from 'node:module'; import { createServer } from 'vite'; import fs from 'node:fs';
const { chromium } = createRequire(import.meta.url)('/opt/node22/lib/node_modules/playwright'), a = process.argv.slice(2), out = a.shift(), opt = { views: "square", q: '', size: '1280x720', at: '' };
while (a.length) { const k = a.shift().slice(2); opt[k] = a.shift(); } const [width, height] = opt.size.split('x').map(Number), t0 = Date.now(), say = (...x) => console.log(((Date.now() - t0) / 1000).toFixed(0).padStart(3), ...x);
fs.mkdirSync(out, { recursive: true });
const page = { name: 'page', configureServer(s) { s.middlewares.use((q, r, next) => { if (!q.url.startsWith('/hb.html')) return next(); r.setHeader('content-type', 'text/html'); r.end('<!doctype html><style>body{margin:0;overflow:hidden}</style><script type="module" src="/tools/maps/hallenbad/page.js"></script>'); }); } };
const server = await createServer({ plugins: [page], cacheDir: `${fs.realpathSync(out)}/.vite`, server: { port: 0, host: '127.0.0.1', hmr: false, watch: null }, logLevel: 'error' }); await server.listen();
const br = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-dev-shm-usage'] });
try {
  const pg = await br.newPage({ viewport: { width, height } }); pg.setDefaultTimeout(80000); pg.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver|parallel_shader/.test(m.text())) say(`[${m.type()}]`, m.text().slice(0, 1600)); }); pg.on('pageerror', (e) => say('page error', e.message));
  await pg.goto(`http://127.0.0.1:${server.httpServer.address().port}/hb.html?map=gerbergasse&${opt.q}`); await pg.waitForFunction(() => window.done || window.failed, null, { polling: 300 });
  say(JSON.stringify(await pg.evaluate(() => window.failed ?? { ms: buildMs, errors: ctx.errors, parts: Object.values(ctx.world.parts).map((p) => `${p.name}:${p.source}`).join(' '), MB: Math.round(ctx.assets.library.bytes / 1e6), hits: ctx.world.collisionTriangles })));
  const views = await pg.evaluate(() => ctx.world.layout.views), list = opt.at ? opt.at.split(';').map((s, i) => [`at${i}`, s.split('>').map((v) => v.split(',').map(Number))]) : Object.entries(views).filter(([n]) => opt.views === 'all' || opt.views.split(',').includes(n));
  if (opt.js) say(JSON.stringify(await pg.evaluate(fs.readFileSync(opt.js, 'utf8'))));
  for (const [n, [p, l]] of list) { const i = await pg.evaluate(([p, l]) => view(p, l), [p, l]); await pg.screenshot({ path: `${out}/${n}.png`, timeout: 70000 }); say(n, `${i.calls} calls, ${Math.round(i.tris / 1000)}k triangles`); }
} catch (e) { say('FAIL', e.message); process.exitCode = 1; } finally { await br.close(); await server.close(); fs.rmSync(`${out}/.vite`, { recursive: true, force: true }); }
