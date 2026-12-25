// node src/player/test/mantle.mjs [--curve] [--map]   Checks mantle.js against boxes with the real collision code.
// --curve prints the way of the feet and eyes over time; --map builds the real level (no browser) and tries every ledge on a grid.
import assert from 'node:assert/strict';
import { BoxGeometry, Vector3 } from 'three';
import { createCollision } from '../../map/collision.js';
import { createHeadless } from './harness.js';
import * as mantle from '../mantle.js';
const near = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol, `${what}: ${a} is not ${b} +- ${tol}`), r2 = (v) => +v.toFixed(2), RUN = ['forward', 'sprint'];
// Boxes [x, y, z, w, h, d, only] standing on y. The player starts at the origin and looks towards -z.
const boxes = (...list) => createCollision([[0, -1, 0, 80, 1, 80], ...list].map(([x, y, z, w, h, d, only]) => ({ geometry: new BoxGeometry(w, h, d).translate(x, y + h / 2, z), surface: 'concrete', only })));
const wall = (h, depth, face = -2, y = 0, only) => [0, y, face - depth / 2, 8, h, depth, only];
async function start(...list) { const g = await createHeadless({ modules: { mantle }, world: boxes(...list) }); g.events = []; for (const e of ['mantle', 'mantle:end', 'mantle:hand']) g.ctx.events.on(`player:${e}`, (d) => g.events.push([e, { ...d }])); return g; }
// Holds the keys and presses jump `gap` metres before the face. Watches the eyes: distance to geometry, speed, jumps of the picture.
function go(g, { keys = ['forward'], gap = 0.3, face = -2, fps = 120, after = 0.8, hold = false, pitch = 0, x = 0, yaw = 0 } = {}) {
  g.place(x, 0, 0, yaw); g.p.pitch = pitch; g.events.length = 0; let guard = 0; const { p, ctx } = g; g.run(0.1); while (p.pos.z - 0.35 > face + gap && guard++ < 2000) g.run(1 / fps, keys, { fps });
  const res = { top: 0, eyeStep: 0, eyeKink: 0, clip: 0, time: 0, roll: 0, trace: [] }; let last = p.eye.clone(), lastV = null, was = false;
  const each = () => {
    res.top = Math.max(res.top, p.pos.y); const v = p.eye.clone().sub(last).multiplyScalar(fps); res.eyeStep = Math.max(res.eyeStep, v.length() / fps); if (lastV && (p.mantling || was) && v.distanceTo(lastV) > res.eyeKink) { res.eyeKink = v.distanceTo(lastV); res.kinkAt = `${r2(p.mantle.progress)} of ${p.mantle.kind}: ${v.toArray().map(r2)} after ${lastV.toArray().map(r2)}`; } lastV = v; last.copy(p.eye);
    if (!ctx.world.fits(new Vector3(p.eye.x, p.eye.y - 0.1, p.eye.z), { radius: 0.1, height: 0.2 })) res.clip++; if (p.mantling) res.time += 1 / fps; was = p.mantling; res.roll = Math.max(res.roll, Math.abs(ctx.camera.rotation.z));
    if (p.mantling || res.trace.length) res.trace.push([p.pos.y, p.eye.y, p.eye.z, g.speed(), p.mantling]);
  };
  g.run(hold ? after : 1 / fps, [...keys, ...(hold ? ['jump'] : [])], { fps, press: ['jump'], each }); if (!hold) g.run(after, keys, { fps, each }); res.kind = g.events[0]?.[1].kind ?? ''; return res;
}
const clean = (r, what = '') => { assert.equal(r.clip, 0, `${what} eye inside geometry`); assert.ok(r.eyeKink < 3.2, `${what} eye speed jumps by ${r.eyeKink} at ${r.kinkAt}`); };

const tests = {
  async 'kinds by height and depth'() {
    const table = [[0.35, 9, ''], [0.6, 9, 'hop'], [1, 9, 'climb'], [1.35, 9, 'climb'], [1.7, 9, 'pull'], [2.05, 9, 'pull'], [2.3, 9, ''], [0.6, 0.6, 'vault'], [0.95, 0.6, 'vault'], [1.1, 0.06, 'vault'], [1.2, 1.2, 'climb'], [1.65, 0.7, 'pull'], [1.9, 0.2, 'over']];
    for (const [h, depth, kind] of table) { const g = await start(wall(h, depth)), r = go(g, { after: 1.1 }); assert.equal(r.kind, kind, `${h} m high, ${depth} m deep`); if (kind) { clean(r, `${h}/${depth}`); assert.ok(g.p.pos.z < -2.3, 'gets across'); assert.equal(g.ctx.errors.length, 0); assert.equal(g.p.parts.mantle.isDefault, false); assert.equal(g.p.mantling, false); if (depth === 9) near(g.p.pos.y, h, 0.02, 'stands on top'); } else assert.equal(g.count('jump'), 1, 'a normal jump instead'); }
  },
  async 'sprint vault keeps the pace'() {
    const g = await start(wall(0.95, 0.6)), r = go(g, { keys: RUN, gap: 0.6, after: 0.45 }); assert.equal(r.kind, 'vault'); clean(r); assert.ok(g.speed() > 6, `speed ${g.speed()}`); assert.equal(g.p.pos.y < 0.03, true); assert.ok(g.p.sprinting); for (const gap of [1.3, 1.6, 2]) { const h = await start(wall(0.95, 0.6, -6)), q = go(h, { keys: RUN, gap, face: -6 }); assert.equal(q.kind, 'vault', `tapped ${gap} m early`); clean(q); } assert.ok(r.time < 0.5, `takes ${r.time} s`); assert.equal(g.count('land'), 1); assert.equal(g.count('jump'), 1); assert.ok(r.roll > 0.05);
  },
  async 'railing that rays cannot see, long drop'() {
    const g = await start([0, 0, 10.4, 40, 5, 24], [0, 5, -1.5, 40, 1.15, 0.05, 'move']); g.place(0, 5, 0); g.run(0.4, ['forward']); g.run(0.01, ['forward'], { press: ['jump'] }); assert.equal(g.p.mantling, true); g.run(2, ['forward']); assert.equal(g.events[0][1].kind, 'vault'); near(g.p.pos.y, 0, 0.02, 'lands below'); assert.equal(g.count('land'), 1);
  },
  async 'refuses walls, low ceilings, missing ground, water edge'() {
    let g = await start(wall(1, 4), [0, 1.5, -4, 8, 1, 4]); assert.equal(go(g).kind, '', 'half a metre of room');
    g = await start(wall(1, 4), [0, 1.9, 0, 8, 0.2, 3.6]); assert.equal(go(g).kind, '', 'ceiling above the player');
    g = await start(wall(1, 0.4, -40)); g.place(0, 0, -39.2); g.run(0.02, ['forward'], { press: ['jump'] }); assert.equal(g.p.mantling, false, 'nothing behind it'); g = await start(wall(5, 1)); assert.equal(go(g).kind, '');
  },
  async 'low room on top: arrives crouched'() { const g = await start(wall(1, 4), [0, 2.4, -4, 8, 1, 4]), r = go(g); assert.equal(r.kind, 'climb'); clean(r); assert.equal(g.p.stance, 'crouch'); near(g.p.eye.y, 2.08, 0.05, 'eye'); },
  async 'through a window'() { const g = await start(wall(1, 0.4), wall(1.4, 0.4, -2, 2.6)), r = go(g, { keys: RUN, gap: 0.5 }); assert.equal(r.kind, 'vault'); clean(r); assert.ok(g.p.pos.z < -3); const h = await start(wall(1, 0.4), wall(1.6, 0.4, -2, 2.12)), q = go(h); clean(q); assert.equal(q.kind, 'vault'); },
  async 'looking up climbs on top'() { const g = await start(wall(1, 0.7)), r = go(g, { pitch: 0.7, after: 0.5 }); assert.equal(r.kind, 'climb'); clean(r); },
  async 'holding jump grabs a ledge in the air'() {
    const g = await start(wall(2.6, 4)), r = go(g, { keys: ['forward'], hold: true, after: 1.6 }); assert.equal(r.kind, 'pull'); near(g.p.pos.y, 2.6, 0.02, 'height'); assert.equal(r.clip, 0); const h = await start(wall(2.6, 4)); go(h, { after: 1.2 }); assert.equal(h.p.pos.y < 0.01, true, 'a single tap only jumps');
  },
  async 'letting go, dying, slide into it'() {
    let g = await start(wall(2, 4)); g.place(0, 0, -1.4); g.run(0.1, ['forward']); g.run(0.1, ['forward'], { press: ['jump'] }); assert.ok(g.p.mantling); g.run(0.05, ['back']); assert.equal(g.p.mantling, false); g.run(1); near(g.p.pos.y, 0, 0.01, 'back on the floor'); assert.equal(g.events.at(-1)[1].reason, 'drop');
    g = await start(wall(2, 4)); g.place(0, 0, -1.4); g.run(0.1, ['forward']); g.run(0.3, ['forward'], { press: ['jump'] }); g.p.damage(999, null); assert.equal(g.p.mantling, false); g.run(1); g.place(0, 0, 0); g.run(0.1); near(g.p.eye.y, 1.66, 0.01, 'clean after respawn');
    g = await start(wall(0.95, 0.6, -5)); g.place(0, 0, 0); g.run(0.55, RUN); g.run(0.15, RUN, { press: ['crouch'] }); assert.equal(g.p.stance, 'slide'); g.run(0.02, RUN, { press: ['jump'] }); if (g.p.mantling) assert.equal(g.p.stance, 'stand'); assert.equal(g.ctx.errors.length, 0);
  },
  async 'angled approach and sideways speed'() { for (const yaw of [0.5, 0.9, -0.9]) { const g = await start([0, 0, -2.3, 30, 0.95, 0.6]), r = go(g, { yaw, keys: RUN, gap: 0.45 }); assert.equal(r.kind, 'vault', `yaw ${yaw}`); clean(r); assert.ok(g.p.pos.z < -2.9); } const g = await start([0, 0, -2.3, 30, 0.95, 0.6]); g.place(0, 0, -1.5, 1.45); g.run(0.02, ['forward'], { press: ['jump'] }); assert.equal(g.p.mantling, false, 'running along a wall'); },
  async 'slopes and stairs are not ledges'() { const list = Array.from({ length: 14 }, (_, i) => [0, 0, -2 - i * 0.3, 4, 0.19 * (i + 1), 0.3]), g = await start(...list), r = go(g, { after: 0.3 }); assert.equal(r.kind, ''); },
  async 'same result at 30 to 240 fps'() { const all = []; for (const fps of [30, 60, 144, 240]) { const g = await start(wall(0.95, 0.6)), r = go(g, { keys: RUN, gap: 0.5, fps, after: 0.6 }); assert.equal(r.kind, 'vault'); all.push([fps, r2(g.p.pos.z), r2(r.time), r2(g.speed())]); } console.log('   fps, z, time, speed:', JSON.stringify(all)); for (const a of all) { near(a[1], all[3][1], 0.35, 'position'); near(a[2], all[3][2], 0.05, 'time'); } },
  async 'hand marks, weapon weight and hint'() { const g = await start(wall(0.95, 0.6)); g.place(0, 0, -0.9); g.run(0.15, ['forward']); assert.equal(g.p.mantle.ready, 'vault'); let hand = 0, weight = 0; g.run(0.5, ['forward'], { press: ['jump'], each: (p) => { hand = Math.max(hand, p.mantle.left.weight); weight = Math.max(weight, p.mantle.weight); assert.equal(p.mantle.right.weight, 0); } }); assert.ok(hand > 0.95 && weight > 0.4, `${hand} ${weight}`); near(g.p.mantle.left.pos.y, 0.95, 0.03, 'hand height'); assert.ok(g.p.mantle.left.pos.z < -2 && g.p.mantle.left.pos.z > -2.2); assert.equal(g.p.mantle.active, false); assert.ok(g.events.some((e) => e[0] === 'mantle:hand')); },
};
if (process.argv.includes('--curve')) for (const [name, list, opt] of [['sprint vault 0.95 m', [wall(0.95, 0.6)], { keys: RUN, gap: 0.5 }], ['walk vault 1.15 m rail', [wall(1.15, 0.06)], {}], ['hop 0.6', [wall(0.6, 4)], { keys: RUN, gap: 0.4 }], ['climb 1.2 m', [wall(1.2, 4)], {}], ['pull 2 m', [wall(2, 4)], {}], ['over 1.9 m', [wall(1.9, 0.2)], { after: 1.2 }]]) {
  const g = await start(...list), r = go(g, opt); console.log(`${name}: ${r.kind}, ${r.time.toFixed(2)} s, eye kink ${r.eyeKink.toFixed(2)} m/s, clip ${r.clip}`); r.trace.forEach(([y, ey, z, v, m], i) => { if (i % 6 === 0 && i < 110) console.log(`  ${(i / 120).toFixed(2)} ${m ? 'M' : ' '} feet ${y.toFixed(2)} eye ${ey.toFixed(2)} z ${z.toFixed(2)} ${v.toFixed(1)} m/s |${' '.repeat(Math.max(0, Math.round((ey - 0.5) * 24)))}o`); });
}
let failed = 0; for (const [name, fn] of Object.entries(tests)) { try { await fn(); console.log('ok  ', name); } catch (e) { failed++; console.log('FAIL', name, '\n    ', e.message.split('\n')[0], e.stack.split('\n').find((l) => /mantle\.mjs/.test(l))?.trim()); } } process.exitCode = failed ? 1 : 0;
// The real level: stand on a grid, look in eight directions, jump at whatever is there. Every mantle must end free, inside the map and with clean eyes.
if (process.argv.includes('--map')) {
  const { createServer } = await import('vite'), THREE = await import('three'), server = await createServer({ server: { middlewareMode: true, hmr: false, watch: null }, appType: 'custom', logLevel: 'error' });
  try {
    const { create } = await server.ssrLoadModule('/src/map/index.js'), log = console.error, warn = console.warn; console.error = console.warn = () => {};
    const world = await create({ THREE, scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(), renderer: { capabilities: { getMaxAnisotropy: () => 8 } }, settings: { quality: 'high' }, params: new URLSearchParams('base=all'), errors: [], events: { on() {}, emit() {} },
      assets: { texture: () => new THREE.Texture(), material: (name) => Object.assign(new THREE.MeshStandardMaterial(), { name }), tile: () => 3, hdri: () => Promise.reject(new Error('-')), gltf: () => Promise.reject(new Error('-')) } }); console.error = log; console.warn = warn;
    let probes = 0; const { capsuleMove } = world; world.capsuleMove = (...a) => { probes++; return capsuleMove(...a); }; const counts = [], g = await createHeadless({ modules: { mantle }, world }), { p, ctx } = g, b = world.layout.bounds, seen = {}, bad = [], eye = new Vector3(), at = () => p.pos.toArray().map(r2); let kind = '', height = 0, spots = 0, tries = 0, spent = 0, times = [], misses = 0; ctx.events.on('player:mantle', (e) => { kind = e.kind; height = e.height; });
    const step = Number(process.argv.find((a) => a.startsWith('step='))?.slice(5) ?? 1.7), heights = [0.05, 3.5, 5.1]; // floor, upper floor and catwalk, bridge
    for (const y of heights) for (let x = b.x0 + 1; x < b.x1; x += step) for (let z = b.z0 + 1; z < b.z1; z += step) {
      const base = new Vector3(x, world.layout.groundY(x, z) + y, z); if (!ctx.world.raycast(new Vector3(x, base.y + 0.3, z), new Vector3(0, -1, 0), 0.6)) continue; const moved = base.clone(); world.capsuleMove(moved, new Vector3(), 1 / 120, { radius: 0.35, height: 1.8 }); if (moved.distanceTo(base) > 0.12) continue; spots++;
      for (let k = 0; k < 8; k++) {
        g.place(base.x, base.y, base.z, k * Math.PI / 4 + 0.1); g.run(0.15, k % 2 ? RUN : ['forward'], { fps: 60 }); kind = ''; tries++; const from = at(), yaw = r2(p.yaw), t0 = performance.now(); probes = 0; g.run(1 / 60, ['forward'], { fps: 60, press: ['jump'] }); const ms = performance.now() - t0; spent += ms; counts.push(probes); if (!p.mantling) { misses++; continue; } times.push(ms);
        let clip = 0, late = 0; for (let i = 0; i < 90 && p.mantling; i++) { g.run(1 / 60, ['forward'], { fps: 60 }); late = i; if (world.raycast(eye.copy(p.eye), new Vector3(0, 1, 0), 0.05) || world.raycast(eye, new Vector3(-Math.sin(p.yaw), 0, -Math.cos(p.yaw)), 0.1)) clip++; }
        const end = at(); seen[kind] = (seen[kind] ?? 0) + 1; const before = p.pos.clone(); world.capsuleMove(before, new Vector3(), 1 / 120, { radius: 0.3, height: p.height }); const stuck = before.distanceTo(p.pos) > 0.12; g.run(1.2, [], { fps: 60 });
        const out = p.pos.x < b.x0 || p.pos.x > 43.7 || p.pos.z < b.z0 || p.pos.z > b.z1 || p.pos.y < -0.4; if (clip || stuck || out || !p.grounded || late > 80) bad.push({ kind, h: r2(height), from, yaw, end, rest: at(), clip, stuck, out, air: !p.grounded });
      }
    }
    console.log(`map: ${spots} places, ${tries} tries, ${JSON.stringify(seen)}, search ${(spent / tries).toFixed(2)} ms on average with a whole player update, with a find: median ${times.sort((a, b) => a - b)[times.length >> 1].toFixed(2)}, 99 % under ${times[Math.floor(times.length * 0.99)].toFixed(1)} ms; collision probes per try: median ${counts.sort((a, b) => a - b)[counts.length >> 1]}, 99 % under ${counts[Math.floor(counts.length * 0.99)]}, most ${counts.at(-1)}; ${bad.length} problems`); for (const e of bad.slice(0, 14)) console.log('  ', JSON.stringify(e)); if (ctx.errors.length) console.log(ctx.errors); if (bad.length > tries * 0.002 || ctx.errors.length) process.exitCode = 1;
  } finally { await server.close(); }
}
process.exit();
