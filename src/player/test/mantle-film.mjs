// node src/player/test/mantle-film.mjs <outDir> [name ...]   Freezes a mantle in the real map at several moments and takes a picture of each, from the player's own camera.
import { createRequire } from 'node:module'; import { createServer } from 'vite'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const { chromium } = createRequire(import.meta.url)('/opt/node22/lib/node_modules/playwright'), [out, ...only] = process.argv.slice(2);
// x, y, z, yaw, seconds of run-up, keys, moments in seconds after the jump key
const films = { barrier: [-8, 0.05, 12.4, 0, 0.32, ['forward', 'sprint'], [0.05, 0.15, 0.24, 0.36]], rail: [2, 5.05, -1.6, Math.PI, 0.1, ['forward'], [0.05, 0.2, 0.4, 0.8]], pull: [15, -0.07, 13.6, 0, 0.12, ['forward'], [0.1, 0.25, 0.45, 0.65]] };
fs.mkdirSync(out, { recursive: true }); const server = await createServer({ server: { port: 0, host: '127.0.0.1', hmr: false, watch: null }, cacheDir: fs.mkdtempSync(path.join(os.tmpdir(), 'ara-mantle-')), logLevel: 'silent' }); await server.listen();
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: 800, height: 450 } }); page.on('pageerror', (e) => console.log('[pageerror]', e.message));
  await page.route(/\/src\/(ui|ai|audio|fx|characters)\/index\.js/, (r) => r.fulfill({ contentType: 'text/javascript', body: 'export async function create() { return {}; }' }));
  await page.addInitScript(() => localStorage.setItem('ara.settings.v1', JSON.stringify({ dynamicResolution: false, quality: 'low' })));
  await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/?autostart=1&noai=1`); await page.waitForFunction(() => window.__ARA?.ready, null, { timeout: 80000 });
  for (const [name, film] of Object.entries(films)) if (!only.length || only.includes(name)) for (const [i, at] of film[6].entries()) {
    const state = await page.evaluate(async ([film, at]) => {
      const { attach } = await import('/src/player/test/harness.js'), [x, y, z, yaw, runUp, keys] = film, { player: p } = window.__ARA, update = (p.realUpdate ??= p.update); p.update = update; const g = attach(window.__ARA); g.place(x, y, z, yaw); g.run(runUp, keys); g.run(1 / 120, keys, { press: ['jump'] }); if (at) g.run(at, keys); p.update = () => {};
      return { kind: p.mantle.kind, active: p.mantling, u: +p.mantle.progress.toFixed(2), eye: p.eye.toArray().map((v) => +v.toFixed(2)), errors: window.__ARA.errors.filter((e) => /player/.test(e.name)) };
    }, [film, at]);
    console.log(name, at, JSON.stringify(state)); await page.waitForTimeout(400); await page.screenshot({ path: `${out}/${name}-${i}.png`, timeout: 60000 });
  }
} catch (e) { console.log('FAILED', e.message); process.exitCode = 1; } finally { await browser.close(); await server.close(); fs.rmSync(server.config.cacheDir, { recursive: true, force: true }); }
