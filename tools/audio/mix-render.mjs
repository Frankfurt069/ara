// Renders a scripted scene through the real engine, sample by sample and independent of the load of the machine.
//   node tools/audio/mix-render.mjs out.wav seconds scene.js     scene.js sees: audio, ctx, V(x,y,z), at(t, fn), every(from, to, step, fn), set(state), mark(t, name)
//   node tools/audio/mix-render.mjs out.wav seconds "at(1, () => ctx.events.emit('weapon:fire', { weapon: 'falk7' }))"
// Writes out.wav and out.json (marks, voice count, side-chain levels and depths). tools/audio/mix-scenes/ has the scenes the mix was made with.
import { createRequire } from 'node:module'; import { createServer } from 'vite'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('/opt/node22/lib/node_modules/playwright'), root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const [out, sec, code] = process.argv.slice(2), script = fs.existsSync(code) ? fs.readFileSync(code, 'utf8') : code, cacheDir = fs.mkdtempSync(path.join(process.env.ARA_TMP ?? os.tmpdir(), 'mix-vite-'));
const s = await createServer({ root, server: { port: 0, host: '127.0.0.1', hmr: false, watch: null }, cacheDir, logLevel: 'error' }); await s.listen(); const br = await chromium.launch();
try {
  const pg = await br.newPage(); pg.on('console', (m) => ['error', 'warning'].includes(m.type()) && console.log(`[${m.type()}]`, m.text().slice(0, 300))); pg.on('pageerror', (e) => console.log('[pageerror]', e.message));
  await pg.goto(`http://127.0.0.1:${s.httpServer.address().port}/tools/audio/mix-harness.html?s=${sec}`); for (let i = 0, was = ''; ; i++) { const now = await pg.evaluate(() => (window.harness ? 'ready' : `${window.stage ?? 'start'} ${window.audio?.stats.loaded ?? 0}/${window.audio?.stats.files ?? 0}`)); if (now === 'ready') break; if (now !== was && process.env.VERBOSE) console.log(now); was = now; if (i > 600) throw new Error('not ready: ' + now); await new Promise((r) => setTimeout(r, 1000)); }
  const r = await pg.evaluate((c) => window.render(c), script), pcm = Buffer.from(r.wav, 'base64'), h = Buffer.alloc(44);
  h.write('RIFF'); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(48000, 24); h.writeUInt32LE(192000, 28); h.writeUInt16LE(4, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
  fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true }); fs.writeFileSync(out, Buffer.concat([h, pcm])); delete r.wav; fs.writeFileSync(out.replace(/\.wav$/, '') + '.json', JSON.stringify(r)); console.log(JSON.stringify({ peak: +r.peak.toFixed(3), stats: r.stats }));
} catch (e) { console.log('FAILED', e.message); process.exitCode = 1; } finally { await br.close(); await s.close(); fs.rmSync(cacheDir, { recursive: true, force: true }); }
