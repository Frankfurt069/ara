// node src/player/test/foundation.mjs   Checks the controller, the slots and their fallbacks on a flat floor with the default parts.
import assert from 'node:assert/strict';
import { createHeadless } from './harness.js';
import { TUNING } from '../base/tuning.js';
const near = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol, `${what}: ${a} is not ${b} +- ${tol}`), quiet = async (fn) => { const e = console.error; console.error = () => {}; try { return await fn(); } finally { console.error = e; } };
const tests = {
  async 'walk, sprint and stop'() {
    const g = await createHeadless({ specialists: false }); g.place(0, 0, 0);
    g.run(0.5, ['forward']); near(g.speed(), TUNING.walk, 0.1, 'walk'); g.run(0.5, ['forward', 'sprint']); near(g.speed(), TUNING.sprint, 0.15, 'sprint'); assert.ok(g.p.pos.z < -4);
    g.run(0.5); assert.equal(g.speed(), 0); assert.ok(g.count('step') > 1);
  },
  async 'same movement at 30, 60, 144 and 240 fps'() {
    const res = [];
    for (const fps of [30, 60, 144, 240]) { const g = await createHeadless({ specialists: false }); g.place(0, 0, 0); g.run(1, ['forward', 'sprint'], { fps }); const z = g.p.pos.z; let top = 0; g.run(1 / fps, [], { fps, press: ['jump'], each: (p) => (top = Math.max(top, p.pos.y)) }); g.run(1, [], { fps, each: (p) => (top = Math.max(top, p.pos.y)) }); res.push([fps, +z.toFixed(3), +top.toFixed(3)]); }
    console.log('   fps, distance in 1 s, jump height:', JSON.stringify(res)); for (const [, z, top] of res) { near(z, res[3][1], 0.06, 'distance'); near(top, TUNING.jump ** 2 / 2 / TUNING.gravity, 0.03, 'jump height'); }
  },
  async 'jump buffer, one landing per jump'() {
    const g = await createHeadless({ specialists: false }); g.place(0, 0, 0); g.run(0.65, [], { press: ['jump'] }); assert.equal(g.p.grounded, false);
    g.run(0.3, [], { press: ['jump'] }); assert.equal(g.count('jump'), 2, 'buffered jump'); g.run(1.5); assert.equal(g.count('land'), 2); assert.equal(g.p.pos.y, 0);
  },
  async 'stances and slide'() {
    const g = await createHeadless({ specialists: false }); g.place(0, 0, 0);
    g.run(0.1, [], { press: ['crouch'] }); assert.equal(g.p.stance, 'crouch'); assert.equal(g.p.height, 1.2); g.run(0.1, [], { press: ['prone'] }); assert.equal(g.p.stance, 'prone'); g.run(0.1, [], { press: ['jump'] }); assert.equal(g.p.stance, 'stand');
    g.run(1); g.run(0.6, ['forward', 'sprint']); g.run(0.1, ['forward', 'sprint'], { press: ['crouch'] }); assert.equal(g.p.stance, 'slide'); assert.ok(g.speed() > 8); g.run(1.2); assert.equal(g.p.stance, 'stand'); assert.equal(g.count('slide'), 1);
  },
  async 'health, death, respawn'() {
    const g = await createHeadless({ specialists: false }); g.place(0, 0, 0); g.p.damage(50, null); near(g.p.health, 80, 1e-6, 'health'); near(g.p.armor, 20, 1e-6, 'armour'); g.run(6); assert.equal(g.p.health, 100);
    g.p.damage(999, null); assert.equal(g.p.alive, false); g.p.damage(5, null); assert.equal(g.count('death'), 1); g.run(1, ['forward']); assert.equal(g.speed(), 0); assert.ok(g.p.eye.y < 0.4);
    g.p.respawn(); assert.ok(g.p.alive && g.p.health === 100 && g.p.stance === 'stand'); g.ctx.state = 'paused'; g.p.damage(20, null); assert.equal(g.p.health, 100);
  },
  async 'broken specialist files fall back'() {
    await quiet(async () => {
      let g = await createHeadless({ specialists: false, modules: { slide: { create() { throw new Error('x'); } }, mantle: {}, camera: { create: () => ({ look() {} }) } } });
      assert.equal(g.ctx.errors.length, 3); assert.ok(g.p.parts.slide.isDefault && g.p.parts.camera.isDefault); g.place(0, 0, 0); g.run(0.5, ['forward']); assert.ok(g.speed() > 4);
      const bad = { create: (p, ctx, { base }) => ({ ...base, update() { throw new Error('later'); } }) }; g = await createHeadless({ specialists: false, modules: { slide: bad, camera: bad, health: bad } }); assert.equal(g.p.parts.slide.isDefault, false); g.place(0, 0, 0);
      g.run(0.6, ['forward', 'sprint']); g.run(0.2, ['forward', 'sprint'], { press: ['crouch'] }); g.run(1); assert.ok(g.p.parts.slide.isDefault && g.p.parts.camera.isDefault && g.p.parts.health.isDefault); assert.equal(g.ctx.errors.length, 3); assert.notEqual(g.p.stance, 'slide'); assert.ok(g.p.eye.y > 1);
    });
  },
  async 'own hooks are called'() {
    const seen = new Set(), wrap = { create: (p, ctx, { base }) => ({ ...base, tick() { seen.add('tick'); }, land(s) { seen.add('land'); base.land?.(s); }, camera(rig) { seen.add('camera'); rig.x += 1; } }) };
    const g = await createHeadless({ specialists: false, modules: { mantle: wrap } }); g.place(0, 0, 0); g.run(1.2, [], { press: ['jump'] }); assert.deepEqual([...seen].sort(), ['camera', 'land', 'tick']); near(g.p.eye.x, 1, 0.01, 'rig offset');
  },
};
let failed = 0; for (const [name, fn] of Object.entries(tests)) { try { await fn(); console.log('ok  ', name); } catch (e) { failed++; console.log('FAIL', name, '\n    ', e.message); } } process.exitCode = failed ? 1 : 0;
