// node src/ai/test/smoke-level.mjs [seeds=16] [level=soldat]   Smoke on the real map without a browser: where the soldiers' smoke lands, and what it does to sight.
import { createServer } from 'vite'; import { fileURLToPath } from 'node:url';
const [seeds = 16, level = 'soldat'] = process.argv.slice(2), root = fileURLToPath(new URL('../../..', import.meta.url)); let seed = 1, bad = 0; const check = (ok, text) => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', text); };
const random = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const server = await createServer({ root, server: { middlewareMode: true, hmr: false, watch: null }, appType: 'custom', logLevel: 'error' });
try {
  const load = (p) => server.ssrLoadModule(p), THREE = await load('three'), { Events } = await load('/src/core/events.js'), { createAI } = await load('/src/ai/core.js'), all = {}; for (const n of ['perception', 'cover', 'combat', 'squad']) all[n] = await load(`/src/ai/${n}.js`);
  const ctx = { THREE, scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(), renderer: { capabilities: { getMaxAnisotropy: () => 8 } }, settings: { quality: 'high', difficulty: level }, params: new URLSearchParams('base=all&skip=vegetation,decals,lighting,optimise&skirmish=0'), errors: [], events: new Events(), state: 'playing',
    assets: { texture: () => new THREE.Texture(), material: (name) => { const m = new THREE.MeshStandardMaterial(); m.name = name; return m; }, tile: () => 3, hdri: () => Promise.reject(new Error('no sky here')), gltf: () => Promise.reject(new Error('no models here')) } };
  const mute = console.error; console.error = () => {}; const world = (ctx.world = await (await load('/src/map/index.js')).create(ctx)); console.error = mute; ctx.errors.length = 0;
  const c = { landed: 0, thrown: 0, near: [], off: [], blocked: 0, sight: 0, pushes: 0, frags: 0, answers: 0, worst: 0 }, clear = (ai, a, b) => ai.sight.clear(a, b);
  for (let k = 0; k < seeds; k++) {
    seed = 100 + k; ctx.events = new Events(); let p; do p = world.nav.randomPoint(); while (p.y > 1.5);
    ctx.player = { pos: p.clone(), vel: new THREE.Vector3(), height: 1.8, alive: true, yaw: 0, damage() {} }; const ai = createAI(ctx, all, { random }), eye = new THREE.Vector3(p.x, p.y + 1.6, p.z), aimed = new Map();
    for (let n = 0, i = 0; n < 4000 && i < 6; n++) { const q = world.nav.randomPoint(), d = q.distanceTo(p); if (d > 14 && d < 34 && clear(ai, eye, new THREE.Vector3(q.x, q.y + 1.6, q.z))) { ai.spawn({ pos: q, yaw: Math.atan2(q.x - p.x, q.z - p.z) }, { kit: ['rifle', 'rifle', 'rusher', 'gunner', 'rifle', 'breacher'][i++], alerted: true }); } }
    const go = ai.go; ai.go = (e, s, arg) => { if (s === 'smoke') aimed.set(e, arg.clone()); go(e, s, arg); };
    let measureAt = -1, own = null; ctx.events.on('smoke', (e) => { if (e.source !== 'enemy') return; c.landed++; c.near.push(e.pos.distanceTo(p)); c.off.push(e.pos.distanceTo(aimed.get(e.owner))); own = ai.smoke.clouds.at(-1); measureAt = ai.time + 2.5; });
    // Half of the fights: the player hides behind smoke of his own after 6 s.
    let mine = k % 2 === 0;
    for (let t = 0; t < 40; t += 1 / 60) {
      if (mine && t > 6) { mine = false; const e = ai.enemies.find((x) => x.mind.sees); if (e) { const at = p.clone().lerp(e.pos, 0.3); ctx.events.emit('smoke', { pos: at, radius: 6, seconds: 14 }); c.answers++; } }
      const t0 = performance.now(); ai.update(1 / 60); if (t > 2) c.worst = Math.max(c.worst, performance.now() - t0);
      if (own && ai.time > measureAt) { for (const e of ai.enemies) if (e.pos.distanceTo(own.pos) < 16 && clear(ai, e.eye, ai.target.eye)) { c.sight++; if (ai.smoke.hides(e.eye, ai.target.eye)) c.blocked++; } own = null; }
    }
    const s = ai.smoke.stats; c.thrown += s.thrown; c.pushes += s.pushes; c.frags += s.frags; ai.clear();
  }
  const mid = (a) => a.slice().sort((x, y) => x - y)[a.length >> 1]?.toFixed(1);
  console.log(`${level}: ${seeds} fights of 40 s, ${c.thrown} smokes thrown, ${c.landed} opened; ${mid(c.near)} m (median) and at least ${Math.min(...c.near).toFixed(1)} m from the player, ${mid(c.off)} m (median) and at most ${Math.max(...c.off).toFixed(1)} m from the planned place`);
  console.log(`   hides ${c.blocked} of ${c.sight} soldiers near it who would be in the open; after ${c.answers} smokes of the player ${c.frags} frags; ${c.pushes} pushes; slowest update ${c.worst.toFixed(1)} ms`);
  check(c.landed >= c.thrown * 0.9 && c.thrown > 0, 'thrown smoke opens'); check(Math.min(...c.near) > 4.5, 'none on top of the player'); check(Number(mid(c.off)) < 3, 'lands where it is meant to'); check(!ctx.errors.length, `no errors ${ctx.errors.map((e) => e.message).join().slice(0, 300)}`);
  console.log(JSON.stringify({ near: c.near.map((n) => +n.toFixed(1)), off: c.off.map((n) => +n.toFixed(1)) }));
} finally { await server.close(); }
process.exitCode = bad ? 1 : 0;
