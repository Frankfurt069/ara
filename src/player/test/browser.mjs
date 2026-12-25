// node src/player/test/browser.mjs [outDir] [--all]   Runs map.js in the real map and takes a few pictures from the player's own camera.
// Hot reload is off and systems the player does not need are left out, so other people's edits cannot disturb the check; --all loads everything.
import { createRequire } from 'node:module'; import { createServer } from 'vite'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const { chromium } = createRequire(import.meta.url)('/opt/node22/lib/node_modules/playwright'), args = process.argv.slice(2), all = args.includes('--all'), out = args.find((a) => !a.startsWith('--'));
const server = await createServer({ server: { port: 0, host: '127.0.0.1', hmr: false, watch: null }, cacheDir: fs.mkdtempSync(path.join(os.tmpdir(), 'ara-player-')), logLevel: 'silent' }); await server.listen();
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } }); page.on('pageerror', (e) => console.log('[pageerror]', e.message)); page.on('console', (m) => m.type() === 'error' && console.log('[error]', m.text().slice(0, 300)));
  if (!all) await page.route(/\/src\/(ui|ai|audio|fx|characters|weapons)\/index\.js/, (r) => r.fulfill({ contentType: 'text/javascript', body: 'export async function create() { return {}; }' }));
  await page.addInitScript(() => localStorage.setItem('ara.settings.v1', JSON.stringify({ dynamicResolution: false, quality: 'low' })));
  await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/?autostart=1&noai=1`); await page.waitForFunction(() => window.__ARA?.ready, null, { timeout: 80000 });
  console.log('parts', JSON.stringify(await page.evaluate(() => Object.fromEntries(Object.entries(__ARA.player.parts).map(([k, v]) => [k, v.isDefault ? 'default' : 'own'])))));
  for (const [k, v] of Object.entries(await page.evaluate("import('/src/player/test/map.js').then((m) => m.run())"))) console.log(k, JSON.stringify(v));
  if (out) { fs.mkdirSync(out, { recursive: true }); for (const name of ['stand', 'slide', 'stairs', 'dead']) { await page.evaluate((n) => import('/src/player/test/map.js').then((m) => m.pose(n)), name); await page.waitForTimeout(1200); await page.screenshot({ path: `${out}/${name}.png`, timeout: 60000 }); } }
} catch (e) { console.log('FAILED', e.message); process.exitCode = 1; } finally { await browser.close(); await server.close(); fs.rmSync(server.config.cacheDir, { recursive: true, force: true }); }
