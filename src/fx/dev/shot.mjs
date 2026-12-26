// node src/fx/dev/shot.mjs <outDir> [--size 1280x720] [--q high (with --page: the setting)] [--js file.js] [--page "/?autostart=1&noai=1"] - stills of the fx range, or of the game with --page.
// The js file is a function body with (ctx, fx, THREE, shot); effects stand still, advance them with fx.step(seconds):
//   ctx.view([0, 1.7, 6], [0, 1, -4]); fx.explosion(new THREE.Vector3(0, 0, -1)); fx.step(0.2); await shot('fireball');
import { createRequire } from 'node:module'; import { createServer } from 'vite'; import fs from 'node:fs';
const { chromium } = createRequire(import.meta.url)('/opt/node22/lib/node_modules/playwright'), a = process.argv.slice(2), opt = (n, d) => { const i = a.indexOf('--' + n); return i < 0 ? d : a[i + 1]; };
const out = a[0], [width, height] = opt('size', '1280x720').split('x').map(Number), code = opt('js') ? fs.readFileSync(opt('js'), 'utf8') : "await shot('main');"; fs.mkdirSync(out, { recursive: true });
const s = await createServer({ server: { port: 0, host: '127.0.0.1', hmr: false }, logLevel: 'error' }); await s.listen();
const br = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  const pg = await br.newPage({ viewport: { width, height } }); pg.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver|KHR_parallel/.test(m.text()) && console.log(`[${m.type()}]`, m.text().slice(0, 1500))); pg.on('pageerror', (e) => console.log('[pageerror]', e.message));
  await pg.exposeFunction('__shot', async (n) => { await pg.screenshot({ path: `${out}/${n}.png`, timeout: 60000 }); });
  if (opt('page') && opt('q')) await pg.addInitScript((q) => localStorage.setItem('ara.settings.v1', JSON.stringify({ quality: q, dynamicResolution: false, autotune: false })), opt('q'));
  await pg.goto(`http://127.0.0.1:${s.httpServer.address().port}${opt('page', `/src/fx/dev/range.html?q=${opt('q', 'high')}`)}`); await pg.waitForFunction(() => window.__ARA?.ready, null, { timeout: 150000 });
  console.log(JSON.stringify(await pg.evaluate(`(async () => { const ctx = __ARA, fx = ctx.fx, THREE = ctx.THREE, frame = () => new Promise((r) => { let n = 0; const t = () => (++n > 3 ? r() : requestAnimationFrame(t)); t(); }); fx.timeScale = 0; const info = {}; const shot = async (n) => { await frame(); info[n] = { calls: ctx.renderer.info.render.calls, tris: ctx.renderer.info.render.triangles }; await window.__shot(n); }; const result = await (async () => { ${code}\n })(); return { info, result, errors: ctx.errors, gl: ctx.renderer.getContext().getError() }; })()`)));
} catch (e) { console.log('FAILED', e.message); process.exitCode = 1; } finally { await br.close(); await s.close(); }
