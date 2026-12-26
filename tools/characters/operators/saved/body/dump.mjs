// dump.mjs <out.json>: poses of the game's soldiers (bone matrices in model space, three.js axes) and the rifle as triangles in socket space. Run from the project folder.
import { createRequire } from 'node:module'; import fs from 'node:fs'; import { pathToFileURL } from 'node:url';
const root = '/home/user/ara', { createServer } = await import(pathToFileURL(root + '/node_modules/vite/dist/node/index.js')); const { chromium } = createRequire(import.meta.url)('/opt/node22/lib/node_modules/playwright');
const W = '/tmp/claude-0/s/922367658858/scratchpad/work/operators/body';
const s = await createServer({ root, cacheDir: W + '/vite', server: { port: 0, host: '127.0.0.1', hmr: false, watch: null }, logLevel: 'error' }); await s.listen();
const br = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  const pg = await br.newPage({ viewport: { width: 320, height: 180 } }); pg.on('pageerror', (e) => console.log('[pageerror]', e.message)); pg.on('console', (m) => m.type() === 'error' && console.log(m.text().slice(0, 300)));
  await pg.goto(`http://127.0.0.1:${s.httpServer.address().port}/src/characters/dev/index.html?still=1&quality=low&soldiers=stand,fire,walk,run,crouch,up,down,strafe,reload,dead`); await pg.waitForFunction(() => window.__DEV?.ready, null, { timeout: 110000 });
  await pg.waitForTimeout(6000);
  const r = await pg.evaluate(() => {
    const D = __DEV, names = ['stand', 'fire', 'walk', 'run', 'crouch', 'up', 'down', 'strafe', 'reload', 'dead'], list = D.characters.active, out = { poses: {}, weapon: null, bones: Object.keys(list[0].bones) }; let T = 0;
    const grab = (c, key) => { c.root.updateWorldMatrix(true, true); const inv = c.model.matrixWorld.clone().invert(), m = {}; for (const [k, b] of Object.entries(c.bones)) m[k] = inv.clone().multiply(b.matrixWorld).elements.map((x) => +x.toFixed(5)); m.socket = inv.clone().multiply(c.socket.matrixWorld).elements.map((x) => +x.toFixed(5)); out.poses[key] = m; };
    list[8]?.play('reload');
    for (const t of [0.2, 0.45, 0.7, 1.0, 2.2]) { for (; T < t - 1e-4; T += 1 / 60) { D.time += 1 / 60; D.characters.update(1 / 60, D.time); } list.forEach((c, i) => grab(c, names[i] + '@' + t)); }
    const c = list[0], inv = c.socket.matrixWorld.clone().invert(), P = [], F = []; c.socket.updateWorldMatrix(true, true); inv.copy(c.socket.matrixWorld).invert();
    c.socket.traverseVisible((o) => { if (!o.isMesh) return; const m = inv.clone().multiply(o.matrixWorld), g = o.geometry, p = g.attributes.position, v = c.socket.position.clone(), b = P.length / 3; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m); P.push(+v.x.toFixed(4), +v.y.toFixed(4), +v.z.toFixed(4)); } const ix = g.index; const n = ix ? ix.count : p.count; for (let i = 0; i < n; i++) F.push(b + (ix ? ix.getX(i) : i)); });
    out.weapon = { P, F }; return out;
  });
  fs.writeFileSync(process.argv[2], JSON.stringify(r)); console.log(Object.keys(r.poses).length, r.bones.length, 'weapon', r.weapon.P.length / 3, r.weapon.F.length / 3);
} finally { await br.close(); await s.close(); }
