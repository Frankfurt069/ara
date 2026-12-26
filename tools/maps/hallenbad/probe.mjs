// tools/test/heavy.sh node tools/maps/hallenbad/probe.mjs <tmpDir>   Takes the picture of the hall that wet and glossy things reflect: public/maps/hallenbad/probe.webp (2048x1024).
// Run it again after a change of light, walls or colours of the hall. The furniture is left out: it would be reflected in the wrong place.
import { createRequire } from 'node:module'; import { createServer } from 'vite'; import fs from 'node:fs'; import { execFileSync } from 'node:child_process';
const { chromium } = createRequire(import.meta.url)('/opt/node22/lib/node_modules/playwright'), out = process.argv[2]; fs.mkdirSync(out, { recursive: true });
const page = { name: 'page', configureServer(s) { s.middlewares.use((q, r, next) => { if (!q.url.startsWith('/hb.html')) return next(); r.setHeader('content-type', 'text/html'); r.end('<!doctype html><script type="module" src="/tools/maps/hallenbad/page.js"></script>'); }); } };
const server = await createServer({ plugins: [page], cacheDir: `${fs.realpathSync(out)}/.vite`, server: { port: 0, host: '127.0.0.1', hmr: false, watch: null }, logLevel: 'error' }); await server.listen();
const br = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  const pg = await br.newPage({ viewport: { width: 320, height: 180 } }); pg.setDefaultTimeout(90000); pg.on('console', (m) => m.type() === 'error' && console.log(m.text().slice(0, 600)));
  await pg.goto(`http://127.0.0.1:${server.httpServer.address().port}/hb.html?map=hallenbad&quality=high&noprobe=1`); await pg.waitForFunction(() => window.done || window.failed, null, { polling: 300 }); console.log(await pg.evaluate(() => window.failed ?? 'map ready'));
  const url = await pg.evaluate(async () => {
    const { PROBE, RANGE } = await import('/src/map/maps/hallenbad/surface/mirror.js'), { renderer, scene, world } = ctx; world.update(0.016, 1);
    world.root.traverse((o) => { if (/^(props|vegetation|shafts)$/.test(o.name)) o.visible = false; });
    const cube = new THREE.WebGLCubeRenderTarget(1024, { type: THREE.HalfFloatType }), cam = new THREE.CubeCamera(0.05, 300, cube); cam.position.set(...PROBE); scene.add(cam); renderer.toneMapping = THREE.NoToneMapping; cam.update(renderer, scene);
    const W = 2048, H = 1024, flat = new THREE.WebGLRenderTarget(W, H), q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { t: { value: cube.texture } }, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: `varying vec2 u; uniform samplerCube t; void main(){ float a = (u.x - .5) * 6.2831853, b = (u.y - .5) * 3.14159265; vec3 d = vec3(cos(a) * cos(b), sin(b), sin(a) * cos(b)); gl_FragColor = vec4(sqrt(clamp(textureCube(t, d).rgb / ${RANGE.toFixed(1)}, 0., 1.)), 1.); }` }));
    const s2 = new THREE.Scene(); s2.add(q); renderer.setRenderTarget(flat); renderer.render(s2, new THREE.Camera()); const px = new Uint8Array(W * H * 4); renderer.readRenderTargetPixels(flat, 0, 0, W, H, px); renderer.setRenderTarget(null);
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), im = g.createImageData(W, H); for (let y = 0; y < H; y++) im.data.set(px.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4); g.putImageData(im, 0, 0); return c.toDataURL('image/webp', 0.9);
  });
  const b = Buffer.from(url.split(',')[1], 'base64'); fs.writeFileSync('public/maps/hallenbad/probe.webp', b); console.log('probe.webp', b.length);
} catch (e) { console.log('FAIL', e.message); process.exitCode = 1; } finally { await br.close(); await server.close(); fs.rmSync(`${out}/.vite`, { recursive: true, force: true }); }
