// Works out every grip ahead of time and writes src/weapons/hands/solved.js. From the project folder, no browser needed, seconds per weapon:
//   node tools/arms/grips.mjs                 everything
//   node tools/arms/grips.mjs falk7 dorn45    only these weapons, the rest of the file stays
// Run it after a change to a weapon model, an attachment under or beside the barrel, the arms, or the tables in grips.js. Without it the game works the changed grips out itself.
import fs from 'node:fs';
const FILE = 'src/weapons/hands/solved.js', only = process.argv.slice(2);
// Just enough of a browser for GLTFLoader; pictures are not needed.
globalThis.self ??= globalThis; const fake = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 1 : k === 'width' || k === 'height' ? 8 : k === 'data' ? new Uint8ClampedArray(256) : fake()), set: () => true, apply: () => fake() });
globalThis.document ??= { createElement: fake, createElementNS: () => ({ addEventListener(t, f) { if (t === 'error') setTimeout(() => f.call(this, new Error('none')), 0); }, removeEventListener() {}, style: {} }) };
const warn = console.warn; console.warn = (...a) => (/texture|compressed|color|normal|orm/i.test(String(a[0])) ? 0 : warn(...a));
const { createServer } = await import('vite'), THREE = await import('three'), { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js'), { MeshoptDecoder } = await import('three/examples/jsm/libs/meshopt_decoder.module.js');
const server = await createServer({ cacheDir: process.env.GRIPS_CACHE ?? 'node_modules/.vite-grips', logLevel: 'error', server: { middlewareMode: true, hmr: false, ws: false, watch: null }, appType: 'custom', optimizeDeps: { noDiscovery: true } }), load = (f) => server.ssrLoadModule(f);
const { buildWeapon } = await load('/src/weapons/attachments/index.js'), { WEAPONS } = await load('/src/weapons/data.js'), { loadRegistry } = await load('/src/weapons/attachments/registry.js').catch(() => ({})), { createGrips } = await load('/src/weapons/hands/grips.js'), { loadGrenades } = await load('/src/weapons/equipment/models.js');
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), files = {}, gltf = (u) => (files[u] ??= loader.parseAsync(new Uint8Array(fs.readFileSync(`public/${u}`)).buffer, ''));
const out = (await load(`/${FILE}`)).default, UNDER = [null, 'griff_senkrecht', 'griff_schraeg', 'zweibein'], SIDE = [null, 'laser', 'lampe'], BARREL = [null, 'kurz', 'lang'];
const setups = []; for (const arms of ['models/arms/arms.glb', 'models/arms/arms.lo.glb']) {
  const ctx = { renderer: { initTexture() {} }, settings: { quality: 'low' }, errors: [], state: 'menu', events: { on() {}, emit() {} }, assets: { texture: () => null, gltf } }, scene = new THREE.Scene(), view = new THREE.Group(), mount = new THREE.Group(); scene.add(view); view.add(mount);
  const rig = { view, mount, hands: { r: new THREE.Object3D(), l: new THREE.Object3D() }, models: new Map(), model: null }; mount.add(rig.hands.r, rig.hands.l); const root = (await gltf(arms)).scene; view.add(root); await loadGrenades(ctx); setups.push({ ctx, mount, rig, arms, grips: createGrips({ rig, machine: {}, freshGrips: true }, ctx, { root }) });
}
for (let i = setups.length - 1; i > 0; i--) if (setups.slice(0, i).some((s) => s.grips.mark === setups[i].grips.mark)) setups.splice(i, 1); // the light model has the same bones: the fine one counts
await new Promise((r) => setTimeout(r, 1500)); const marks = new Set(setups.map((s) => s.grips.mark)); for (const k in out) if (!marks.has(k)) delete out[k];
const save = () => { for (const s of setups) out[s.grips.mark] = { ...out[s.grips.mark], ...s.grips.made }; fs.writeFileSync(FILE, `// Written by tools/arms/grips.mjs, do not edit. { mark of the arm model: { grip: { s: mark of the weapon, w: wrist, p: fingers, t: trigger, i: index finger pulled, j: index finger along the frame } } }\nexport default {\n${Object.entries(out).map(([m, t]) => `'${m}': {\n${Object.entries(t).map(([k, e]) => `${JSON.stringify(k)}:${JSON.stringify(e).replace(/"(\w)":/g, '$1:').replace(/([[,:]-?)0\./g, '$1.')}`).join(',\n')},\n}`).join(',\n')},\n};\n`); };
for (const id of only.length ? only : Object.keys(WEAPONS)) {
  const has = (a) => a === null || WEAPONS[id].attachments.includes(a), t0 = Date.now(), list = []; for (const u of UNDER) for (const s of SIDE) for (const b of BARREL) if ([u, s, b].every(has) && !(s && b)) list.push([u, s, b].filter(Boolean)); for (const m of ['gross', 'schnell']) if (has(m)) list.push([m]);
  for (const s of setups) { const model = await buildWeapon(s.ctx, id, { attachments: [] }); s.mount.add(model.root); model.root.visible = true; if (model.placeholder) { console.log(id, 'has no model yet'); break; } for (const a of list) { await model.equip(['kimme', ...a]); s.grips.solve(model); } model.root.removeFromParent(); if (s.ctx.errors.length) console.log(s.ctx.errors.splice(0)); }
  save(); console.log(id, `${list.length} fits, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
}
await server.close(); process.exit(0);
