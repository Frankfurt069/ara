// node tools/ui/loading_soldier.mjs <out.glb> [pose=walk] [seconds=1.62]   Bakes a posed soldier of the game into a plain mesh for loading_art.py --soldier.
import { createRequire } from 'node:module'; import { createServer } from 'vite'; import fs from 'node:fs'; import path from 'node:path';
const { chromium } = createRequire(import.meta.url)('/opt/node22/lib/node_modules/playwright'), [out, pose = 'walk', t = '1.62'] = process.argv.slice(2), root = new URL('../..', import.meta.url).pathname, cache = path.dirname(path.resolve(out)) + '/.vite-' + process.pid;
const s = await createServer({ root, cacheDir: cache, server: { port: 0, host: '127.0.0.1', hmr: false, watch: null }, logLevel: 'error' }); await s.listen();
const br = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  const pg = await br.newPage({ viewport: { width: 640, height: 360 } }); pg.on('pageerror', (e) => console.log('[pageerror]', e.message));
  await pg.goto(`http://127.0.0.1:${s.httpServer.address().port}/src/characters/dev/index.html?still=1&soldiers=${pose}&t=${t}`); await pg.waitForFunction(() => window.__DEV?.ready, null, { timeout: 90000 });
  const data = await pg.evaluate(async () => {
    const { GLTFExporter } = await import('/node_modules/three/examples/jsm/exporters/GLTFExporter.js'), { THREE, scene, characters } = __DEV, group = new THREE.Group(), v = new THREE.Vector3(), c = characters.active?.[0] ?? null, base = c?.root ?? scene; scene.updateMatrixWorld(true);
    const home = c ? new THREE.Matrix4().copy(c.root.matrixWorld).invert() : new THREE.Matrix4(), seen = (o) => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
    base.traverse((o) => {
      if (!o.isMesh || !seen(o) || o.geometry.type === 'CircleGeometry') return; const g = new THREE.BufferGeometry(), p = o.geometry.attributes.position, a = new Float32Array(p.count * 3), m = new THREE.Matrix4().multiplyMatrices(home, o.matrixWorld);
      for (let i = 0; i < p.count; i++) { o.getVertexPosition(i, v); v.applyMatrix4(m).toArray(a, i * 3); } g.setAttribute('position', new THREE.BufferAttribute(a, 3)); if (o.geometry.attributes.uv) g.setAttribute('uv', o.geometry.attributes.uv.clone()); if (o.geometry.index) g.setIndex(o.geometry.index.clone()); g.computeVertexNormals();
      const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ name: 'fig_' + (o.isSkinnedMesh ? (Array.isArray(o.material) ? o.material[0] : o.material).name : 'weapon') })); mesh.name = mesh.material.name; group.add(mesh);
    });
    const buf = await new GLTFExporter().parseAsync(group, { binary: true }), b = new Uint8Array(buf); let str = ''; for (let i = 0; i < b.length; i += 32768) str += String.fromCharCode(...b.subarray(i, i + 32768)); return { b64: btoa(str), parts: group.children.map((x) => [x.name, x.geometry.attributes.position.count]) };
  });
  fs.writeFileSync(out, Buffer.from(data.b64, 'base64')); console.log(out, JSON.stringify(data.parts));
} catch (e) { console.log('FAILED', e.message); process.exitCode = 1; } finally { await br.close(); await s.close(); fs.rmSync(cache, { recursive: true, force: true }); }
