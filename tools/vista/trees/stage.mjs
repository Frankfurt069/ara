// Small render stage for the tree tools: a local server plus one headless Chromium page with three.js.
// const s = await openStage({ out }); await s.page.evaluate(...); await s.close();
// Served paths: /three/* (node_modules/three), /ph/* (raw Poly Haven folder), /out/* (work folder; POST writes there), / (stage.html)
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.resolve(here, '../../..');
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT ?? '/opt/node22/lib/node_modules/playwright');
const TYPES = { '.js': 'text/javascript', '.html': 'text/html', '.png': 'image/png', '.jpg': 'image/jpeg', '.wasm': 'application/wasm', '.json': 'application/json' };
export async function openStage({ out, polyhaven = process.env.POLYHAVEN, size = [64, 64] }) {
  const roots = { three: path.join(root, 'node_modules/three'), ph: polyhaven, out, pub: path.join(root, 'public'), vista: path.join(root, 'public/vista'), src: path.join(root, 'src') };
  const server = http.createServer((q, r) => {
    const [, top, ...rest] = decodeURIComponent(q.url.split('?')[0]).split('/'); if (!top) { r.writeHead(200, { 'content-type': 'text/html' }); return r.end(fs.readFileSync(path.join(here, 'stage.html'))); }
    const base = roots[top], file = base && path.normalize(path.join(base, ...rest)); if (!file || !file.startsWith(base + path.sep)) { r.writeHead(404); return r.end(); }
    if (q.method === 'POST' && top === 'out') { fs.mkdirSync(path.dirname(file), { recursive: true }); const w = fs.createWriteStream(file); q.pipe(w); w.on('finish', () => { r.writeHead(200); r.end(); }); return; }
    fs.stat(file, (e, s) => { if (e || !s.isFile()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream', 'content-length': s.size }); fs.createReadStream(file).pipe(r); });
  });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  const br = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await br.newPage({ viewport: { width: size[0], height: size[1] } });
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver/.test(m.text()) && console.log(`[${m.type()}]`, m.text().slice(0, 900))); page.on('pageerror', (e) => console.log('[pageerror]', e.message));
  await page.goto(`http://127.0.0.1:${server.address().port}/`); await page.waitForFunction(() => window.stageReady, null, { timeout: 60000 });
  return { page, close: async () => { await br.close(); server.close(); } };
}
