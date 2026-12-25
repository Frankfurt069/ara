// Plays sounds through the real engine in a browser and writes what the player would hear.
//   node tools/audio/listen.mjs out.wav [seconds] "<code>"      code sees: audio, ctx, V(x,y,z), wait(ms)
//   e.g. node tools/audio/listen.mjs /tmp/x.wav 3 "ctx.events.emit('weapon:fire',{weapon:'falk7'}); await wait(500); audio.play('falk7.fire',{pos:V(30,1,0)})"
// Prints peak, RMS left/right, the biggest sample step and the engine's stats. Then: build.py look out.png out.wav
import { createRequire } from 'node:module'; import { createServer } from 'vite'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('/opt/node22/lib/node_modules/playwright'), root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const a = process.argv.slice(2), out = a.shift(), seconds = Number.isFinite(+a[0]) ? +a.shift() : 3, code = a.join(' ');
const s = await createServer({ root, server: { port: 0, host: '127.0.0.1', hmr: false, watch: null }, cacheDir: `/tmp/claude-0/s/922367658858/scratchpad/work/audio/vite-${process.pid}`, logLevel: 'error' }); await s.listen();
const br = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
try {
  const pg = await br.newPage(); pg.on('console', (m) => ['error', 'warning'].includes(m.type()) && console.log(`[${m.type()}]`, m.text().slice(0, 400))); pg.on('pageerror', (e) => console.log('[pageerror]', e.message));
  await pg.goto(`http://127.0.0.1:${s.httpServer.address().port}/tools/audio/harness.html`); await pg.waitForFunction(() => window.harness, null, { timeout: 60000 });
  const r = await pg.evaluate(async ([sec, code]) => { const V = (x, y, z) => new ctx.THREE.Vector3(x, y, z), wait = (ms) => new Promise((r) => setTimeout(r, ms)); let ret; const fn = new (Object.getPrototypeOf(async function () {}).constructor)('audio', 'ctx', 'V', 'wait', code); const w = await record(sec, async () => { ret = await fn(audio, ctx, V, wait); }); return { ret, level: measure(w), stats: audio.stats, wav: wav() }; }, [seconds, code]);
  const pcm = Buffer.from(r.wav, 'base64'), h = Buffer.alloc(44); h.write('RIFF'); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(48000, 24); h.writeUInt32LE(192000, 28); h.writeUInt16LE(4, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
  fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true }); fs.writeFileSync(out, Buffer.concat([h, pcm])); console.log(JSON.stringify({ ret: r.ret, level: r.level, stats: r.stats }, null, 1));
} catch (e) { console.log('FAILED', e.message); process.exitCode = 1; } finally { await br.close(); await s.close(); fs.rmSync(`/tmp/claude-0/s/922367658858/scratchpad/work/audio/vite-${process.pid}`, { recursive: true, force: true }); }
