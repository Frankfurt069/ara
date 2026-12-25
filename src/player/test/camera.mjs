// node --expose-gc src/player/test/camera.mjs [curves.json]   Measures the camera on a flat floor: input delay, recoil, bob, landing, lean, shake, field of view.
import assert from 'node:assert/strict'; import fs from 'node:fs';
import { createHeadless } from './harness.js'; import * as cameraModule from '../camera.js';
const DEG = 180 / Math.PI, near = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol, `${what}: ${a} is not ${b} +- ${tol}`), r3 = (x) => +x.toFixed(3);
// Only the camera is a specialist here, so work on the other files cannot change the numbers.
async function start(settings = {}, weapons) { const g = await createHeadless({ specialists: false, modules: { camera: cameraModule } }); Object.assign(g.ctx.settings, settings); g.ctx.weapons = weapons; assert.equal(g.p.parts.camera.isDefault, false); g.place(0, 0, 0); return g; }
const cam = (g) => { const q = g.ctx.camera.rotation; return { pitch: q.x, yaw: q.y, roll: q.z, y: g.p.eye.y - g.p.pos.y, x: (g.p.eye.x - g.p.pos.x) * Math.cos(g.p.yaw) - (g.p.eye.z - g.p.pos.z) * Math.sin(g.p.yaw), fov: g.ctx.camera.fov, t: 0 }; };
function record(g, seconds, keys = [], opt = {}) { const out = []; g.run(seconds, keys, { ...opt, each: (p, t) => { out.push({ ...cam(g), t }); opt.each?.(p, t); } }); return out; }
const span = (l, k) => Math.max(...l.map((e) => e[k])) - Math.min(...l.map((e) => e[k])), peak = (l, k, base = 0) => l.reduce((m, e) => (Math.abs(e[k] - base) > Math.abs(m.v) ? { v: e[k] - base, t: e.t } : m), { v: 0, t: 0 });
const curves = {};
const tests = {
  async 'mouse: whole movement in the same frame, no drift, any frame rate'() {
    for (const fps of [30, 120, 240]) {
      const g = await start(); g.run(0.5); const a = cam(g); g.ctx.input.mouse.dx = -200; g.ctx.input.mouse.dy = 90; g.run(1 / fps, [], { fps }); const b = cam(g);
      near(b.yaw - a.yaw, 200 * 0.0021, 1e-9, 'yaw in the first frame'); near(b.pitch - a.pitch, -90 * 0.0021, 1e-9, 'pitch'); g.run(1, [], { fps }); near(cam(g).yaw, b.yaw, 1e-9, 'no after-movement');
    }
    const g = await start(); let sum = 0; for (let i = 0; i < 600; i++) { const d = Math.round(Math.sin(i * 0.7) * 80); sum += d; g.ctx.input.mouse.dx = d; g.run(1 / 120); } near(g.p.yaw, -sum * 0.0021, 1e-9, 'sum of counts');
    g.p.adsAmount = 1; const y = g.p.yaw; g.ctx.input.mouse.dx = 100; g.run(1 / 120); near(y - g.p.yaw, 0.21 * 0.8 * 0.75, 1e-9, 'aiming');
  },
  async 'recoil: peak, climb, return, pulling against it'() {
    for (const fps of [60, 144]) { const g = await start({ cameraShake: 0 }); g.p.addRecoil(0.5 / DEG / 0.045, 0); const l = record(g, 1, [], { fps }), k = peak(l, 'pitch'); console.log(`   ${fps} fps: one shot of 0.5 deg peaks at ${r3(k.v * DEG)} deg after ${Math.round(k.t * 1000)} ms, left after 0.5 s ${r3(l[Math.floor(fps / 2)].pitch * DEG)}`); near(k.v * DEG, 0.5, 0.06, 'peak'); near(l.at(-1).pitch, 0, 1e-4, 'returns'); }
    const g = await start(), burst = (g, pull) => { const l = []; for (let i = 0; i < 30; i++) { g.p.addRecoil((0.36 / DEG) / 0.045, 0); l.push(...record(g, 0.075, [], { each: () => { g.ctx.input.mouse.dy = pull; } })); } g.ctx.input.mouse.dy = 0; return l; };
    const free = burst(g, 0), after = record(g, 0.8); console.log(`   30 shots at 800 rpm climb ${r3(peak(free, 'pitch').v * DEG)} deg`); near(after.at(-1).pitch, 0, 2e-3, 'back on target'); near(g.p.pitch, 0, 1e-12, 'aim untouched'); curves.recoil = [...free, ...after];
    const h = await start(), held = burst(h, 0.33), end = cam(h).pitch; h.run(1); console.log(`   pulled down: view at the last shot ${r3(end * DEG)}, one second later ${r3(cam(h).pitch * DEG)}, worst ${r3(peak(held, 'pitch').v * DEG)} deg`);
    // One count at a time against a live kick: the picture moves by exactly the count.
    const m = await start({ cameraShake: 0 }); m.p.addRecoil(1, 0); m.run(0.05); const p0 = m.p.pitch, e = await start({ cameraShake: 0 }); e.p.addRecoil(1, 0); e.run(0.05); m.ctx.input.mouse.dy = 3; m.p.parts.camera.look(0); m.ctx.input.mouse.dy = 0; m.p.parts.camera.update(1e-9, { eye: 1.66, x: 0, y: 0, z: 0, pitch: 0, yaw: 0, roll: 0, fov: 0 }); near(cam(m).pitch, cam(e).pitch - 3 * 0.0021, 1e-6, 'mouse during recoil'); near(p0, m.p.pitch, 1e-9, 'recoil paid first');
  },
  async 'bob: lowest at the footfall, crosshair steady'() {
    for (const [name, keys, ads] of [['walk', ['forward'], 0], ['sprint', ['forward', 'sprint'], 0], ['aim walk', ['forward'], 1]]) {
      const g = await start(); g.p.adsAmount = ads; g.run(1.5, keys); g.log.length = 0; const steps = []; g.ctx.events.on('player:step', () => steps.push(-1)); const l = record(g, 3, keys, { each: () => { for (let i = 0; i < steps.length; i++) if (steps[i] === -1) steps[i] = g.p.view.phase / Math.PI; } });
      const off = Math.max(...steps.map((s) => Math.abs(s - Math.round(s)))); console.log(`   ${name}: up/down ${r3(span(l, 'y') * 100)} cm, sideways ${r3(span(l, 'x') * 100)} cm, pitch ${r3(span(l, 'pitch') * DEG)}, yaw ${r3(span(l, 'yaw') * DEG)}, roll ${r3(span(l, 'roll') * DEG)} deg, ${steps.length} steps, phase error ${r3(off)}`);
      assert.ok(off < 0.06, 'step sound and bob in time'); if (name !== 'sprint') { assert.ok(span(l, 'pitch') < 1e-4 && span(l, 'yaw') < 1e-9, 'crosshair moves'); } curves[name] = l;
    }
    const g = await start({ cameraShake: 0 }); g.run(1.5, ['forward', 'sprint']); assert.ok(span(record(g, 2, ['forward', 'sprint']), 'y') < 1e-6, 'bob can be switched off');
  },
  async 'landing, crouch, jump'() {
    for (const [name, v] of [['jump', 5.4], ['3 m drop', 9.6], ['7 m drop', 14.7]]) { const g = await start(); g.run(0.3); const base = cam(g); g.p.parts.camera.land(v); const l = record(g, 1), k = peak(l, 'y', base.y), n = peak(l, 'pitch'); console.log(`   ${name}: dip ${r3(k.v * 100)} cm at ${Math.round(k.t * 1000)} ms, nod ${r3(n.v * DEG)} deg, rest after ${Math.round((l.findLast((e) => Math.abs(e.y - base.y) > 0.004)?.t ?? 0) * 1000)} ms`); curves[`land ${name}`] = l; near(l.at(-1).y, base.y, 0.004, 'back up'); }
    const g = await start(); g.run(0.3); const l = record(g, 0.6, [], { press: ['crouch'] }); console.log(`   crouch: 90 % after ${Math.round(l.find((e) => e.y < 1.08 + 0.058).t * 1000)} ms`); near(l.at(-1).y, 1.08, 0.004, 'crouch height'); curves.crouch = l; g.run(0.1, [], { press: ['crouch'] }); curves.jump = record(g, 1.4, ['forward'], { press: ['jump'] });
  },
  async 'same picture at 30, 60, 144 and 240 fps'() {
    const res = []; for (const fps of [30, 60, 144, 240]) { const g = await start(); g.run(1, ['forward', 'sprint'], { fps }); g.p.parts.camera.land(9); g.run(0.1, [], { fps, press: ['crouch'] }); g.run(0.1, [], { fps }); const e = cam(g); res.push([fps, r3(e.y), r3(e.pitch * DEG), r3(e.roll * DEG), r3(e.fov)]); }
    console.log('   fps, eye, pitch, roll, fov:', JSON.stringify(res)); for (const r of res.slice(1)) { near(r[1], res[3][1], 0.03, 'eye'); near(r[2], res[3][2], 0.35, 'pitch'); near(r[4], res[3][4], 0.5, 'fov'); }
  },
  async 'field of view and aiming'() {
    const g = await start({}, { adsFov: 0.24, zoomSens: 0.3 }), H = (v) => 2 * Math.atan(Math.tan(v / DEG / 2) * 16 / 9) * DEG; g.run(1); near(H(cam(g).fov), 90, 0.05, 'hip'); g.run(1.2, ['forward', 'sprint']); near(H(cam(g).fov), 96, 0.2, 'sprint'); g.run(1.5);
    const list = []; for (let i = 0; i <= 4; i++) { g.p.adsAmount = i / 4; g.run(0.01); list.push(r3(H(cam(g).fov))); } console.log('   hip to 4x scope in quarters:', list.join(' ')); near(list[4], 21.6, 0.05, 'scope');
    g.p.shake(1); const l = record(g, 0.8); console.log(`   full shake while aiming: pitch ${r3(span(l, 'pitch') * DEG)} yaw ${r3(span(l, 'yaw') * DEG)} roll ${r3(span(l, 'roll') * DEG)} deg`); g.p.adsAmount = 0; g.run(1); g.p.shake(1); const s = record(g, 1); curves.shake = s; console.log(`   from the hip: pitch ${r3(span(s, 'pitch') * DEG)} yaw ${r3(span(s, 'yaw') * DEG)} roll ${r3(span(s, 'roll') * DEG)} deg, eye ${r3(span(s, 'y') * 100)} cm`); near(s.at(-1).pitch, 0, 2e-3, 'shake over');
  },
  async 'lean: reach, wall, not in a sprint'() {
    const g = await start(); g.ctx.input.binds.leanR = ['KeyE']; g.run(0.4, ['leanR']); near(cam(g).x, 0.34, 0.01, 'reach'); assert.ok(cam(g).roll < -0.15); g.run(0.5); near(cam(g).x, 0, 0.003, 'back'); const ray = g.ctx.world.raycast; g.ctx.world.raycast = (o, d, m) => (Math.abs(d.x) > 0.9 ? { distance: 0.36, point: o, normal: o, surface: 'concrete' } : ray(o, d, m)); g.run(0.4, ['leanR']); near(cam(g).x, 0.16, 0.01, 'stops at a wall');
  },
  async 'hit, death, pause, respawn'() {
    const g = await start(); g.run(0.2); g.p.damage(40, { x: 10, y: 0, z: 0 }); assert.ok(peak(record(g, 0.3), 'roll').v > 0.004); g.ctx.state = 'paused'; const a = cam(g); g.run(0.5); near(cam(g).y, a.y, 1e-9, 'still while paused'); near(cam(g).roll, a.roll, 1e-9, 'still while paused'); g.ctx.state = 'playing'; g.p.damage(999, null); g.run(1.2); assert.ok(cam(g).y < 0.4); g.p.addRecoil(3, 1); g.p.shake(1); g.p.respawn({ pos: { x: 0, y: 0, z: 0 }, yaw: 1 }); g.run(1 / 120); const e = cam(g); near(e.y, 1.66, 0.003, 'eye'); near(e.pitch, 0, 1e-9, 'pitch'); near(e.yaw, 1, 1e-9, 'yaw'); assert.equal(g.ctx.errors.length, 0);
  },
  async 'cost'() {
    const g = await start(), { camera } = g.p.parts, rig = { eye: 1.66, x: 0, y: 0, z: 0, pitch: 0, yaw: 0, roll: 0, fov: 0 }, go = (n) => { for (let i = 0; i < n; i++) { g.ctx.input.mouse.dx = 3; g.ctx.input.mouse.dy = i & 1 ? 2 : -2; if (i % 9 === 0) { g.p.addRecoil(0.2, 0.02); g.p.shake(0.2); } camera.look(0.008); camera.update(0.008, rig); } };
    g.p.vel.set(3, 0, -4); go(2e4); globalThis.gc?.(); const h = process.memoryUsage().heapUsed, t = performance.now(); go(1e5); console.log(`   ${r3((performance.now() - t) / 100)} us per frame, ${r3((process.memoryUsage().heapUsed - h) / 1e5)} bytes per frame`);
  },
};
let failed = 0; for (const [name, fn] of Object.entries(tests)) { try { await fn(); console.log('ok  ', name); } catch (e) { failed++; console.log('FAIL', name, '\n    ', e.message); } }
if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify(curves)); process.exitCode = failed ? 1 : 0;
