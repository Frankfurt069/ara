// node src/player/test/slide.mjs [--curve]   Checks slide.js on floors, ramps and ledges without a browser. --curve prints speed over time.
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createHeadless } from './harness.js';
import { TUNING } from '../base/tuning.js';
import * as slide from '../slide.js';
const near = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol, `${what}: ${a} is not ${b} +- ${tol}`), deg = (r) => r * 180 / Math.PI, r2 = (v) => +v.toFixed(2);
// Ground given as height over z; the player runs towards -z. wall: nothing gets past this z.
function heightWorld(h, { wall = -Infinity, surface = 'concrete' } = {}) {
  const normal = (z) => new Vector3(0, 1, -(h(z + 0.001) - h(z - 0.001)) / 0.002).normalize();
  return {
    raycast(o, d, max = 200) { if (d.y >= 0) return null; const t = o.y - h(o.z); return t >= 0 && t <= max ? { point: new Vector3(o.x, h(o.z), o.z), normal: normal(o.z), distance: t, surface } : null; },
    capsuleMove(pos, vel, dt) {
      pos.addScaledVector(vel, dt); if (pos.z < wall) { pos.z = wall; vel.z = Math.max(0, vel.z); }
      const y = h(pos.z), grounded = pos.y <= y, n = normal(pos.z); if (grounded) { pos.y = y; vel.y = Math.max(vel.y, 0); } return { pos, vel, grounded, normal: n, surface };
    },
  };
}
const ramp = (grade, from = -4, to = -400) => (z) => (z > from ? 0 : (Math.max(z, to) - from) * grade); // grade > 0: downhill towards -z
const SPRINT = ['forward', 'sprint'];
async function start(h, opt, modules = {}) { const g = await createHeadless({ specialists: false, modules: { slide, ...modules }, world: h && heightWorld(h, opt) }); g.ends = []; g.ctx.events.on('player:slide:end', (e) => g.ends.push(e.reason)); g.place(0, 0, 0); g.run(0.55, SPRINT); return g; }
// Slides until the stance changes; returns time, distance, peak speed.
function go(g, { hold = SPRINT, fps = 120, limit = 8, each } = {}) {
  const at = g.p.pos.clone(); let time = 0, peak = 0, exit = 0; g.run(1 / fps, hold, { fps, press: ['crouch'] }); assert.equal(g.p.stance, 'slide'); time = 1 / fps;
  while (g.p.stance === 'slide' && time < limit) { peak = Math.max(peak, g.speed()); exit = g.speed(); each?.(time, g); g.run(1 / fps, hold, { fps }); time += 1 / fps; }
  return { time: r2(time), dist: r2(Math.hypot(g.p.pos.x - at.x, g.p.pos.z - at.z)), peak: r2(peak), exit: r2(exit) };
}
const tests = {
  async 'flat: length, peak, exit; same at 30 to 240 fps'() {
    const res = []; for (const fps of [30, 60, 144, 240]) { const g = await start(); res.push(go(g, { fps })); assert.equal(g.count('slide'), 1); assert.deepEqual(g.ends, ['slow']); }
    console.log('   ', JSON.stringify(res)); for (const r of res) { near(r.time, TUNING.slideTime, 0.06, 'time'); near(r.peak, TUNING.slideSpeed, 0.1, 'peak'); near(r.dist, res[3].dist, 0.25, 'distance'); }
  },
  async 'speed curve has no jump and falls faster and faster'() {
    const g = await start(), v = []; go(g, { each: (t) => v.push(g.speed()) });
    for (let i = 1; i < v.length; i++) assert.ok(Math.abs(v[i] - v[i - 1]) < 0.4, `jump at ${i}: ${v[i - 1]} ${v[i]}`);
    const top = v.indexOf(Math.max(...v)); let drop = 0; for (let i = top + 2; i < v.length - 1; i++) { const d = v[i - 1] - v[i]; assert.ok(d >= drop - 1e-6); drop = d; }
  },
  async 'slopes'() {
    const flat = go(await start()), res = {}; for (const [name, grade] of [['up 30 %', -0.3], ['up 10 %', -0.1], ['down 10 %', 0.1], ['down 30 %', 0.3], ['stairs down', 0.55]]) res[name] = go(await start(ramp(grade)), { limit: 4 });
    console.log('    flat', JSON.stringify(flat)); for (const k in res) console.log('   ', k, JSON.stringify(res[k]));
    assert.ok(res['up 30 %'].dist < res['up 10 %'].dist && res['up 10 %'].dist < flat.dist && flat.dist < res['down 10 %'].dist); assert.ok(res['down 30 %'].time >= 4); assert.ok(res['stairs down'].peak <= slide.SLIDE.maxSpeed + 1e-6);
    const g = await start(ramp(0.4, -4, -12)), r = go(g); assert.ok(r.time < 2.5 && g.ends[0] === 'slow', 'ends on the flat after the slope'); assert.equal(g.p.grounded, true);
  },
  async 'cancel by crouch, sprint and jump'() {
    let g = await start(); g.run(0.3, SPRINT, { press: ['crouch'] }); g.run(0.02, SPRINT, { press: ['crouch'] }); assert.equal(g.p.stance, 'stand'); assert.deepEqual(g.ends, ['crouch']); g.run(0.15, SPRINT); assert.ok(g.p.sprinting); near(g.speed(), TUNING.sprint, 0.3, 'sprint after cancel');
    g = await start(); g.run(0.3, ['forward'], { press: ['crouch'] }); g.run(0.02, SPRINT, { press: ['sprint'] }); assert.deepEqual(g.ends, ['sprint']); assert.equal(g.p.stance, 'stand');
    g = await start(); g.run(0.25, SPRINT, { press: ['crouch'] }); g.run(0.1, SPRINT, { press: ['jump'] }); assert.deepEqual(g.ends, ['jump']); assert.equal(g.p.grounded, false); assert.ok(g.speed() > 8 && g.speed() <= 8.9, `jump keeps speed: ${g.speed()}`);
  },
  async 'crouch in the air slides on landing'() {
    let g = await start(); g.run(0.3, SPRINT, { press: ['jump'] }); g.run(0.2, [...SPRINT, 'crouch'], { press: ['crouch'] }); assert.equal(g.p.stance, 'stand'); assert.equal(g.count('slide'), 0); g.run(0.3, [...SPRINT, 'crouch']); assert.equal(g.p.stance, 'slide');
    g = await start(); g.run(0.55, SPRINT, { press: ['jump'] }); g.run(0.02, SPRINT, { press: ['crouch'] }); g.run(0.2, SPRINT); assert.equal(g.p.stance, 'slide', 'short tap just before landing');
    g = await start(); g.run(0.1, SPRINT, { press: ['jump'] }); g.run(0.02, SPRINT, { press: ['crouch'] }); g.run(0.8, SPRINT); assert.equal(g.count('slide'), 0, 'old tap is forgotten'); assert.equal(g.p.stance, 'stand');
  },
  async 'a remembered press that finds no speed crouches'() {
    const g = await start(() => 0, { wall: -9 }); go(g); g.run(0.02, SPRINT, { press: ['crouch'] }); g.p.vel.set(0, 0, 0); g.run(0.4); assert.equal(g.p.stance, 'crouch');
  },
  async 'holding crouch ends crouched, letting go runs on'() {
    const g = await start(); g.run(1.2, [...SPRINT, 'crouch'], { press: ['crouch'] }); assert.equal(g.p.stance, 'crouch'); g.run(0.4, SPRINT); assert.equal(g.p.stance, 'stand'); assert.ok(g.p.sprinting);
  },
  async 'chained slides get a weaker push and gain little on sprinting'() {
    const g = await start(), a = go(g); g.run(0.02, SPRINT); g.run(0.28, SPRINT, { press: ['crouch'] }); assert.equal(g.p.stance, 'slide', 'press during the last part of the cooldown is kept'); let peak = 0; g.run(0.3, SPRINT, { each: () => (peak = Math.max(peak, g.speed())) }); assert.ok(peak < a.peak - 0.5, `${peak} < ${a.peak}`);
    const h = await start(), z = h.p.pos.z; for (let i = 0; i < 60; i++) h.run(0.1, SPRINT, { press: i % 3 ? [] : ['crouch'] }); const pace = (z - h.p.pos.z) / 6; console.log('    crouch spam', r2(pace), 'm/s, sprint', TUNING.sprint); assert.ok(pace < TUNING.sprint * 1.15);
  },
  async 'wall, ledge, steering, pulling back'() {
    let g = await start(null, null); g = await start(() => 0, { wall: -6 }); g.run(0.05, SPRINT, { press: ['crouch'] }); g.run(1, SPRINT); assert.deepEqual(g.ends, ['wall']); assert.equal(g.p.stance, 'stand');
    g = await start((z) => (z < -5 ? -0.9 : 0)); const low = go(g); assert.deepEqual(g.ends, ['slow'], 'a low ledge does not end the slide'); assert.ok(low.dist > 7); assert.equal(g.p.pos.y, -0.9);
    g = await start((z) => (z < -5 ? -4 : 0)); g.run(0.9, SPRINT, { press: ['crouch'] }); assert.equal(g.ends[0], 'air');
    g = await start(); go(g, { hold: ['right'] }); assert.ok(g.p.pos.x > 0.5, 'steers right'); g = await start(); const brake = go(g, { hold: ['back'] }), g2 = await start(); assert.ok(brake.dist < go(g2, { hold: [] }).dist - 0.5);
  },
  async 'slow or crouched: no slide; heavy weapon can slide'() {
    let g = await start(); g.run(0.6); g.run(0.4, ['forward']); g.run(0.1, ['forward'], { press: ['crouch'] }); assert.equal(g.p.stance, 'crouch'); g.run(1.5, ['forward']); g.run(0.1, ['forward'], { press: ['crouch'] }); assert.equal(g.p.stance, 'stand'); assert.equal(g.count('slide'), 0);
    g = await createHeadless({ specialists: false, modules: { slide }, ctx: { weapons: { mobility: 0.78 } } }); g.place(0, 0, 0); g.run(0.6, SPRINT); const r = go(g); assert.ok(r.peak > 7 && r.peak < TUNING.slideSpeed - 0.5);
  },
  async 'camera: tilt follows the view, comes back to rest, fps independent'() {
    const tilt = async (turn, fps = 120) => { const g = await start(); g.p.yaw = 0; g.run(1 / fps, [], { fps, press: ['crouch'] }); g.p.yaw = turn; g.run(0.3, [], { fps }); const c = g.ctx.camera; return { g, roll: deg(c.rotation.z), pitch: deg(c.rotation.x) }; };
    const a = await tilt(0), back = await tilt(Math.PI), side = await tilt(Math.PI / 2), slow = await tilt(0, 30); console.log('    roll deg: ahead', r2(a.roll), 'back', r2(back.roll), 'side', r2(side.roll), 'at 30 fps', r2(slow.roll));
    assert.ok(a.roll > 3 && a.roll < 5.5); assert.ok(back.roll < -3); assert.ok(Math.abs(side.roll) < 1); near(slow.roll, a.roll, 0.5, '30 fps');
    a.g.run(2); near(deg(a.g.ctx.camera.rotation.z), 0, 0.05, 'roll at rest'); near(deg(a.g.ctx.camera.rotation.x), 0, 0.05, 'pitch at rest'); near(a.g.p.eye.y, TUNING.eyes.stand, 0.005, 'eye at rest');
    const calm = await createHeadless({ specialists: false, modules: { slide } }); calm.ctx.settings.cameraShake = 0; calm.place(0, 0, 0); calm.run(0.6, SPRINT); calm.run(0.3, SPRINT, { press: ['crouch'] }); assert.ok(deg(calm.ctx.camera.rotation.z) < a.roll * 0.5);
  },
  async 'death and respawn while sliding'() {
    const g = await start(); g.run(0.2, SPRINT, { press: ['crouch'] }); g.p.damage(999, null); assert.notEqual(g.p.stance, 'slide'); g.run(1); assert.equal(g.speed(), 0); g.place(0, 0, 0); assert.equal(g.p.slide.amount, 0); g.run(0.6, SPRINT); go(g); assert.equal(g.ctx.errors.length, 0); assert.equal(g.p.parts.slide.isDefault, false);
  },
};
if (process.argv.includes('--curve')) for (const [n, w] of [['flat', null], ['down 30 %', ramp(0.3, -4, -16)], ['up 30 %', ramp(-0.3)]]) { const g = await start(w); let next = 0; console.log(n); go(g, { limit: 3, each: (t) => { if (t >= next) { next += 0.05; const c = g.ctx.camera; console.log(`  ${t.toFixed(2)} s ${g.speed().toFixed(2).padStart(5)} m/s ${'#'.repeat(Math.round(g.speed() * 4))}  roll ${deg(c.rotation.z).toFixed(1)} pitch ${deg(c.rotation.x).toFixed(1)} eye ${(g.p.eye.y - g.p.pos.y).toFixed(2)} fov ${c.fov.toFixed(0)}`); } } }); }
let failed = 0; for (const [name, fn] of Object.entries(tests)) { try { await fn(); console.log('ok  ', name); } catch (e) { failed++; console.log('FAIL', name, '\n    ', e.message); } } process.exitCode = failed ? 1 : 0;
