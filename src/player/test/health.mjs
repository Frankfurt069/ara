// node src/player/test/health.mjs   Damage, plates, healing, falls and the death camera on a flat floor.
import assert from 'node:assert/strict'; import { Vector3 } from 'three';
import { createHeadless } from './harness.js'; import * as health from '../health.js'; import * as camera from '../camera.js'; import { TUNING as T } from '../base/tuning.js';
const near = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol, `${what}: ${a} is not ${b} +- ${tol}`), r2 = (x) => +x.toFixed(2), DEG = 180 / Math.PI;
async function start() {
  const g = await createHeadless({ specialists: false, modules: { health, camera } }); assert.equal(g.p.parts.health.isDefault, false); g.plates = []; g.heals = []; g.hurts = [];
  for (const [e, l] of [['plate', g.plates], ['heal', g.heals], ['hurt', g.hurts]]) g.ctx.events.on(`player:${e}`, (d) => l.push(e === 'hurt' ? d : d.action)); g.place(0, 0, 0); g.clean = () => assert.deepEqual(g.ctx.errors, []); return g;
}
const tests = {
  async 'plates take their share, crack one by one, head shots pass'() {
    const g = await start(), { p } = g; assert.deepEqual([p.maxArmor, p.vitals.plates, p.vitals.slots, p.vitals.carried], [50, 2, 2, 2]);
    p.damage(30, null); near(p.health, 88, 1e-6, 'health'); near(p.armor, 32, 1e-6, 'armour'); p.damage(20, null); assert.equal(p.vitals.plates, 1); assert.deepEqual(g.plates, ['break']); assert.ok(g.hurts[1].broke && g.hurts[1].absorbed === 12);
    const h = p.health; p.damage(40, null, { part: 'head' }); near(h - p.health, 40 - 40 * 0.6 * 0.35, 1e-6, 'head shot'); g.p.respawn(); p.damage(20, null, { kind: 'fall' }); assert.equal(p.armor, 50); g.clean();
  },
  async 'healing: pause, soft start, same at every frame rate'() {
    for (const fps of [30, 60, 144, 240]) { const g = await start(); g.p.damage(110, null); near(g.p.health, 40, 1e-6, 'health'); g.run(4.4, [], { fps }); near(g.p.health, 40, 1e-6, 'pause'); let t = 0; g.run(4, [], { fps, each: (p, s) => { if (!t && p.health >= 100) t = s; } }); console.log(`   ${fps} fps: 40 to 100 in ${r2(t - 0.1)} s`); near(t - 0.1, 1.88, 0.06, 'healing time'); assert.deepEqual(g.heals, ['start', 'full']); assert.equal(g.p.armor, 0); g.clean(); }
  },
  async 'pushing in plates'() {
    const g = await start(), { p } = g, v = p.vitals; g.run(0.1, [], { press: ['plate'] }); assert.equal(v.plating, 0, 'vest is full'); p.damage(200, null, { kind: 'x' }); p.respawn(); p.damage(90, null); assert.equal(p.armor, 0); g.plates.length = 0;
    g.run(0.5, ['forward', 'sprint'], { press: ['plate'] }); assert.ok(v.plating > 0.4); assert.ok(g.speed() < T.walk + 0.1, 'walks'); g.run(0.1, [], { press: ['fire'] }); assert.equal(v.plating, 0); assert.equal(v.carried, 2); assert.deepEqual(g.plates, ['start', 'cancel']);
    g.plates.length = 0; g.run(2.4, ['plate'], { press: ['plate'] }); assert.equal(p.armor, 50); assert.equal(v.carried, 0); assert.deepEqual(g.plates, ['start', 'insert', 'start', 'insert']); p.damage(20, null); g.run(0.1, [], { press: ['plate'] }); assert.equal(g.plates.at(-1), 'empty');
    assert.equal(p.addPlates(9), 3); assert.equal(p.addPlates(1), 0); g.clean();
  },
  async 'direction of hits follows the view'() {
    const g = await start(), { p } = g, h = p.vitals.hits; p.damage(5, new Vector3(10, 0, 0)); near(h[0].angle * DEG, 90, 0.01, 'from the right'); p.damage(5, new Vector3(10, 0, 1)); assert.equal(h.filter((x) => x.active).length, 1); near(h[0].amount, 10, 1e-6, 'merged');
    p.damage(5, new Vector3(0, 0, 9)); near(Math.abs(h[1].angle * DEG), 180, 0.01, 'from behind'); p.yaw = -Math.PI / 2; g.run(0.05); near(h[0].angle * DEG, 6, 0.5, 'turned towards it'); for (let i = 0; i < 20; i++) p.damage(0.1, new Vector3(Math.sin(i) * 9, 0, Math.cos(i) * 9)); g.run(2.4); assert.equal(h.filter((x) => x.active).length, 0); g.clean();
  },
  async 'falls'() {
    const res = []; for (const m of [1.5, 5, 7, 10, 15]) { const g = await start(); g.place(0, m, 0); g.p.grounded = false; g.run(2); res.push([m, r2(g.p.health)]); if (m === 5) assert.equal(g.p.health, 100); if (m === 15) assert.equal(g.p.alive, false); g.clean(); } console.log('   metres, health left:', JSON.stringify(res));
  },
  async 'death: smooth fall, rests above the floor, same at every frame rate, respawn'() {
    const cases = { front: [new Vector3(0, 0, -9), {}], right: [new Vector3(9, 0, 0), {}], behind: [new Vector3(0, 0, 9), { part: 'head' }], blast: [new Vector3(2, 0, -2), { weapon: 'granate' }], none: [null, {}] };
    for (const [name, [from, info]] of Object.entries(cases)) for (const keys of [[], ['forward', 'sprint']]) {
      const ends = []; for (const fps of [30, 60, 240]) {
        const g = await start(), { p } = g, cam = g.ctx.camera; g.ctx.settings.cameraShake = 0; g.run(1, keys, { fps }); p.damage(999, from && from.clone().add(p.pos), info); let low = 9, jerk = 0, turn = 0, hit = 0, prev = cam.position.clone(), pr = cam.rotation.z;
        g.run(5, [], { fps, each: (q, t) => { low = Math.min(low, cam.position.y); jerk = Math.max(jerk, cam.position.distanceTo(prev) * fps); turn = Math.max(turn, Math.abs(cam.rotation.z - pr) * fps); prev.copy(cam.position); pr = cam.rotation.z; if (!hit && q.eye.y < 0.3) hit = t; } });
        assert.ok(p.deathView.resting); assert.equal(g.count('death'), 1); assert.ok(low > 0.1, `eye ${low} m above the floor`); assert.ok(jerk < 11, `${name}: ${jerk} m/s`); ends.push([cam.position.x - p.pos.x, cam.position.y, cam.position.z - p.pos.z, cam.rotation.x, cam.rotation.y, cam.rotation.z]);
        if (fps === 240) console.log(`   ${name}${keys.length ? ' sprinting' : ''}: down after ${r2(hit)} s, ${r2(Math.hypot(ends[2][0], ends[2][2]))} m away, pitch ${Math.round(ends[2][3] * DEG)}, yaw ${Math.round(ends[2][4] * DEG)}, roll ${Math.round(ends[2][5] * DEG)} deg, fastest ${r2(jerk)} m/s, ${Math.round(turn * DEG)} deg/s`);
        p.respawn(); g.run(0.1); assert.ok(p.alive && !p.deathView.active && p.vitals.death === null && p.armor === 50); near(cam.rotation.z, 0, 0.01, 'upright'); near(p.eye.y, 1.66, 0.02, 'eye'); g.clean();
      }
      if (name !== 'none' && name !== 'front' && name !== 'behind') for (const i of [0, 1, 2, 3, 4, 5]) near(ends[0][i], ends[2][i], 0.12, `${name}: 30 and 240 fps, value ${i}`);
    }
  },
  async 'cost'() { const g = await start(); g.p.damage(80, new Vector3(5, 0, 5)); const t = performance.now(); g.run(60); console.log(`   whole player ${r2(((performance.now() - t) / 7200) * 1000)} microseconds per frame`); },
};
let failed = 0; for (const [name, fn] of Object.entries(tests)) { try { await fn(); console.log('ok  ', name); } catch (e) { failed++; console.log('FAIL', name, '\n    ', e.message); } } process.exitCode = failed ? 1 : 0;
