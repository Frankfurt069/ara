// node src/player/test/feel.mjs [--curve]   Drives the real controller without a browser and prints how it moves: version 1, now, and the allowed range.
import assert from 'node:assert/strict';
import { createHeadless } from './harness.js';
import { measure, hopSpeed } from './feelMeasure.js';
import { TUNING as live, DEFAULTS, applyTuning } from '../base/tuning.js';
import { TUNING as own } from '../tuning.js';
import { WEAPONS } from '../../weapons/data.js';
// name: [text, unit, from, to]. The ranges are design targets: quick enough for close fights, heavy enough to feel like a body with a rifle.
const TARGETS = {
  walkSpeed: ['walk, top speed', 'm/s', 4.5, 4.9], sprintSpeed: ['sprint, top speed', 'm/s', 6.7, 7.3], strafeSpeed: ['sideways', 'm/s', 4.5, 4.9], diagonalSpeed: ['diagonal, no bonus', 'm/s', 4.5, 4.9], backSpeed: ['backwards', 'm/s', 3.7, 4.3],
  adsSpeed: ['aiming', 'm/s', 2.6, 3.1], crouchSpeed: ['crouched', 'm/s', 2.2, 2.7], proneSpeed: ['prone', 'm/s', 0.8, 1.2],
  walkTime: ['0 to 95 % of walk', 's', 0.09, 0.16], sprintTime: ['0 to 95 % of sprint', 's', 0.2, 0.34], walkToSprint: ['walk to 95 % of sprint', 's', 0.08, 0.2], sprintToSlide: ['standstill to slide speed', 's', 0.12, 0.25],
  walkStop: ['walk to standstill', 's', 0.1, 0.19], walkStopWay: ['  way', 'm', 0.15, 0.4], sprintStop: ['sprint to standstill', 's', 0.14, 0.24], sprintStopWay: ['  way', 'm', 0.3, 0.65],
  strafeFlip: ['full left to full right', 's', 0.14, 0.24], peek: ['0.7 m out of cover', 's', 0.17, 0.25], peekAds: ['  while aiming', 's', 0.24, 0.34],
  jumpHeight: ['jump height', 'm', 0.85, 1], jumpTime: ['jump, time in the air', 's', 0.6, 0.7], landSpeed: ['  speed on landing', 'm/s', 5, 6.2], sprintJumpWay: ['sprint jump, length', 'm', 4.2, 5], airChange: ['speed one jump can turn', 'm/s', 3.5, 6],
  slideWay: ['slide, length', 'm', 5, 6.5], slideTime: ['slide, time', 's', 0.65, 0.85], slidePeak: ['slide, top speed', 'm/s', 9, 9.8], slideExit: ['slide, speed at the end', 'm/s', 4, 5],
  walkSteps: ['steps while walking', '/s', 2.4, 2.9], sprintSteps: ['steps while sprinting', '/s', 2.8, 3.3],
};
const load = async (opt) => { const g = await createHeadless(opt); g.ctx.tuneForTest = live; return g; };
const old = measure(await load({ modules: { tuning: {} } })), g = await load(), now = measure(g);
let failed = 0; const test = async (name, fn) => { try { await fn(); console.log('ok  ', name); } catch (e) { failed++; console.log('FAIL', name, '\n    ', e.message); } };

console.log(`${'measured at 240 fps'.padEnd(28)}${'version 1'.padStart(10)}${'now'.padStart(9)}   target`);
const out = []; for (const [k, [text, unit, a, b]] of Object.entries(TARGETS)) { const ok = now[k] >= a && now[k] <= b; if (!ok) out.push(k); console.log(`${text.padEnd(28)}${old[k].toFixed(3).padStart(10)}${now[k].toFixed(3).padStart(9)}   ${a} to ${b} ${unit}${ok ? '' : '   <-- outside'}`); }
await test('all values inside their targets', () => assert.deepEqual(out, []));
await test('tuning.js is loaded and only holds known names', () => {
  assert.deepEqual(g.ctx.errors.filter((e) => e.name.startsWith('player/tuning')), []); for (const [k, v] of Object.entries(own)) { assert.ok(k in DEFAULTS, `unknown name ${k}`); assert.ok(Number.isFinite(v) && v > 0, k); assert.equal(live[k], v, k); }
});
await test('same feel at 30, 60 and 144 fps', () => {
  for (const fps of [30, 60, 144]) { const m = measure(g, { fps }); for (const k in TARGETS) { const unit = TARGETS[k][1], tol = unit === 's' ? 1 / fps + 0.012 : /Steps$/.test(k) ? 0.51 : /Way$/.test(k) ? 0.12 + 7 / fps : /airChange/.test(k) ? 0.35 + 8 / fps : 0.12; assert.ok(Math.abs(m[k] - now[k]) <= tol, `${k} at ${fps} fps: ${m[k].toFixed(3)}, at 240 fps ${now[k].toFixed(3)}`); } }
});
await test('every weapon reaches its sprint speed and can slide', async () => {
  const list = Object.entries(WEAPONS).map(([id, w]) => [id, w.mobility]); assert.ok(list.length >= 6 && list.every(([, x]) => x > 0), 'weapon data not understood');
  const all = list.map(([, x]) => x); list.push(['lightest build', Math.max(...all) * 1.02], ['heaviest build', Math.min(...all) * 0.96 * 0.98 * 0.98]);
  for (const [id, mobility] of list) {
    const h = await load({ ctx: { weapons: { mobility } } }), m = measure(h); console.log(`     ${id.padEnd(15)} mobility ${mobility.toFixed(2)}   sprint ${m.sprintSpeed.toFixed(2)} m/s after ${m.sprintTime.toFixed(2)} s   slide ${m.slideWay.toFixed(1)} m`);
    assert.ok(Math.abs(m.sprintSpeed - live.sprint * mobility) < 0.03 * live.sprint, `${id} runs ${m.sprintSpeed}`); assert.ok(m.sprintTime < 0.42 && m.slideTime > 0.5 && m.slidePeak > m.sprintSpeed + 0.8, id);
  }
});
await test('jump forgives an early and a late press', () => {
  const t = live.jump * 2 / live.gravity; g.place(0, 0, 0); g.run(t - live.jumpBuffer * 0.7, [], { press: ['jump'] }); g.run(0.3, [], { press: ['jump'] }); assert.equal(g.count('jump'), 2, 'pressed just before landing');
  g.place(0, 0, 0); g.run(t - live.jumpBuffer * 2, [], { press: ['jump'] }); g.run(0.5, [], { press: ['jump'] }); assert.equal(g.count('jump'), 1, 'pressed far too early');
});
const hop = () => [1, 8].map((jumps) => hopSpeed(g, { jumps, sprint: live.sprint, airAccel: live.airAccel }).toFixed(1)).join(' and '), nowHop = hop();
applyTuning(DEFAULTS); const oldHop = hop(); applyTuning(own);
console.log(`     note: sideways steering with perfect timing reaches, after 1 and 8 jumps in a row, ${nowHop} m/s (version 1: ${oldHop}; sprint ${live.sprint}). Only motor.js can cap this.`);

if (process.argv.includes('--curve')) for (const [name, keys] of [['walk', ['forward']], ['sprint', ['forward', 'sprint']]]) {
  g.place(0, 0, 0); let next = 0; console.log(`${name}, let go after 0.5 s`); const line = (t) => { if (t >= next - 1e-6) { next += 0.025; console.log(`  ${t.toFixed(3)} s ${g.speed().toFixed(2)} ${'#'.repeat(Math.round(g.speed() * 6))}`); } }; g.run(0.5, keys, { fps: 240, each: (p, t) => line(t) }); g.run(0.25, [], { fps: 240, each: (p, t) => line(0.5 + t) });
}
process.exitCode = failed ? 1 : 0;
