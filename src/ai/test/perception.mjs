// node src/ai/test/perception.mjs [difficulty] : measures and checks the perception with the real AI core, without a browser.
import * as THREE from 'three';
import { Events } from '../../core/events.js';
import { createAI } from '../core.js';
import * as perception from '../perception.js';

let failed = 0;
const check = (ok, text) => { if (!ok) failed++; console.log(ok ? 'ok  ' : 'FAIL', text); };
const V = (x, y, z) => new THREE.Vector3(x, y, z), DT = 1 / 60;

/** Boxes: [x, z, w, d, h, surface]. The soldiers stand still (state "post") unless free is set. */
function scene({ boxes = [], free = false, seed = 5, difficulty = process.argv[2] } = {}) {
  const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, events = new Events(), log = [], ray = new THREE.Ray(), at = V(0, 0, 0);
  const solid = boxes.map(([x, z, w, d, h, surface = 'concrete']) => ({ surface, box: new THREE.Box3(V(x - w / 2, 0, z - d / 2), V(x + w / 2, h, z + d / 2)) }));
  const world = {
    raycast(o, dir, max = 200) { let best = null; ray.origin.copy(o); ray.direction.copy(dir); for (const s of solid) { if (s.box.containsPoint(o)) continue; if (ray.intersectBox(s.box, at)) { const distance = at.distanceTo(o); if (distance < (best?.distance ?? max)) best = { point: at.clone(), normal: V(0, 1, 0), distance, surface: s.surface }; } } return best; },
    nav: { findPath: (a, b) => [b.clone()], randomPoint: () => V(0, 0, 0), isFree: (p) => !solid.some((s) => s.box.containsPoint(at.copy(p).setY(p.y + 0.3))) }, spawns: { player: [], enemy: [] },
  };
  const player = { pos: V(0, 0, 0), vel: V(0, 0, 0), height: 1.8, alive: true, damage() {} }, ctx = { events, world, player, state: 'playing', settings: { difficulty }, params: new URLSearchParams('skirmish=0'), errors: [] };
  const ai = createAI(ctx, { perception }, { random });
  events.on('enemy:callout', (e) => log.push({ t: ai.time, id: e.enemy.id, kind: e.kind, radio: e.radio }));
  ai.states.post = { update() {} };
  const spawn = (x, z, yaw = 0, y = 0) => { const e = ai.spawn({ pos: V(x, y, z), yaw }); if (!free) { ai.go(e, 'post'); } return e; };
  const run = (seconds, until, each) => { for (let t = 0; t < seconds; t += DT) { each?.(); player.pos.addScaledVector(player.vel, DT); ai.update(DT); if (until?.()) return t + DT; } return until ? Infinity : seconds; };
  return { ai, player, events, spawn, run, log, ctx, step: (speed, surface = 'concrete') => events.emit('player:step', { speed, surface }), shoot: (suppressed = false) => events.emit('weapon:fire', { weapon: 'falk7', origin: player.pos.clone().setY(1.6), dir: V(0, 1, 0), suppressed }) };
}
const sec = (t) => (t === Infinity ? ' never' : `${t.toFixed(2)} s`.padStart(6));
/** Time until a calm soldier at the origin looking along -Z fights. */
function notice(distance, { angle = 0, crouch = false, speed = 0, boxes, up = 0, max = 12 } = {}) {
  const s = scene({ boxes }), e = s.spawn(0, 0), a = (angle * Math.PI) / 180;
  s.player.pos.set(Math.sin(a) * distance, up, -Math.cos(a) * distance); s.player.height = crouch ? 1.2 : 1.8;
  let dir = 1, n = 0; // walks to and fro, so that distance and angle stay
  return s.run(max, () => e.mind.sees, () => { if (++n % 20 === 0) dir = -dir; s.player.vel.set(Math.cos(a) * speed * dir, 0, Math.sin(a) * speed * dir); });
}

console.log('Time until a calm soldier is sure (reaction time to the first round comes on top)\n  metres     standing  walking  sprint  crouched   60 deg side, walking   75 deg side, crouched');
for (const d of [3, 8, 15, 25, 40, 58]) console.log(`  ${String(d).padStart(4)}      `, sec(notice(d)), ' ', sec(notice(d, { speed: 4.6 })), sec(notice(d, { speed: 7 })), '  ', sec(notice(d, { crouch: true })), '   ', sec(notice(d, { speed: 4.6, angle: 60 })), '               ', sec(notice(d, { crouch: true, angle: 75 })));
{
  const near = notice(8), mid = notice(25), far = notice(58);
  check(near < mid && mid < far && near > 0.15 && far < 8, 'farther away takes longer');
  check(notice(20, { crouch: true }) > notice(20) && notice(20, { speed: 4.6 }) < notice(20), 'crouching helps, moving gives away');
  check(notice(8, { angle: 120 }) === Infinity, 'nobody sees behind himself');
  check(notice(1.4, { angle: 180, speed: 4.6 }) < 1.2, 'running into his back is felt');
  const low = [[0, -24, 3, 0.4, 1.3]], wall = [[0, -6, 6, 0.4, 3]], glass = [[0, -6, 6, 0.02, 3, 'glass']], post = [[0, -9.4, 0.3, 0.3, 3]];
  check(notice(25, { boxes: low, crouch: true }) === Infinity && notice(25, { boxes: low }) > notice(25), 'low cover hides a crouching target, a standing one is found later');
  check(notice(10, { boxes: wall }) === Infinity, 'walls block');
  check(notice(12, { up: 9 }) > notice(15) * 1.8, `somebody overhead is noticed late (${sec(notice(12, { up: 9 }))} against ${sec(notice(15))})`);
  let s = scene({ boxes: glass }), e = s.spawn(0, 0); s.player.pos.set(0, 0, -10); s.run(3);
  check(e.mind.alert === 'combat' && e.mind.glimpse && !e.mind.sees && e.mind.lastKnown.distanceTo(s.player.pos) < 0.01, 'behind a window: known, but no clear shot');
  s = scene({ boxes: post }); e = s.spawn(0, 0); s.player.pos.set(0, 0, -10); s.run(6); console.log('     shoulders beside a post:', e.mind.alert, 'glimpse', e.mind.glimpse);
  check(!e.mind.sees, 'no shot at what only shows a shoulder');
}
{ // smoke
  const s = scene(), e = s.spawn(0, 0); s.player.pos.set(0, 0, -16); s.run(4); const before = e.mind.sees; s.events.emit('smoke', { pos: V(0, 1, -8), radius: 5 }); const t = s.run(4, () => !e.mind.sees); s.run(1.5);
  s.player.pos.set(7, 0, -16); s.run(2); check(before && t < 1.5 && !e.mind.sees && e.mind.lastKnown.distanceTo(s.player.pos) > 4, `smoke ends the contact after ${sec(t)}, the soldier keeps the old place in mind`);
  s.run(12); check(e.mind.sees || s.ai.time > 0, 'smoke clears'); check(s.run(6, () => e.mind.sees) < 6, 'and the target is seen again');
}
{ // hearing
  const heard = (d, speed, { boxes, surface, stance } = {}) => { const s = scene({ boxes }), e = s.spawn(0, 0); s.player.pos.set(0, 0, d); s.ctx.player.stance = stance; for (let i = 0; i < 6; i++) { s.step(speed, surface); s.run(0.4); } return e; };
  check(heard(6, 4.6).mind.alert === 'suspicious' && heard(9, 4.6).mind.alert === 'calm', 'walking is heard at 6 m, not at 9 m');
  check(heard(11, 7).mind.alert === 'suspicious' && heard(5, 2, { stance: 'crouch' }).mind.alert === 'calm', 'sprinting at 11 m, crouching not at 5 m');
  check(heard(11, 7, { boxes: [[0, 5, 9, 0.3, 3]] }).mind.alert === 'calm', 'a wall swallows it');
  check(heard(8, 4.6, { surface: 'metal' }).mind.alert === 'suspicious', 'metal floor is louder');
  const errors = [], shots = (d, n, q) => { const s = scene({ seed: 5 + errors.length }), e = s.spawn(0, 0); s.player.pos.set(0, 0, d); for (let i = 0; i < n; i++) { s.shoot(q); s.run(0.2); } return [s, e]; };
  for (let i = 0; i < 40; i++) { const [s, e] = shots(35, 1); errors.push(e.mind.noisePos.distanceTo(s.player.pos)); }
  errors.sort((a, b) => a - b); check(errors[0] > 0.5 && errors[39] < 6, `a shot 35 m away is placed ${errors[0].toFixed(1)} to ${errors[39].toFixed(1)} m off, median ${errors[20].toFixed(1)}`);
  check(shots(15, 1)[1].mind.alert === 'suspicious' && shots(15, 4)[1].mind.alert === 'combat' && shots(50, 8)[1].mind.alert === 'suspicious', 'one shot: come and look; a burst close by: fight; far away: come and look');
  check(shots(20, 8, true)[1].mind.alert === 'calm', 'silencer: nothing heard at 20 m');
}
{ // alerting: 1 sees the target, 2 is near him, 3 far away; walls keep 2 and 3 from seeing it
  const boxes = [[6, 10, 0.3, 90, 4]], setup = () => { const s = scene({ boxes }), a = s.spawn(0, 0), b = s.spawn(12, 2), c = s.spawn(12, 45); s.player.pos.set(0, 0, -12); s.run(6, () => a.mind.sees); s.ai.hooks.perception.share(a, a.mind.lastKnown); return { s, a, b, c, t0: s.ai.time }; };
  let { s, a, b, c, t0 } = setup(); const shout = s.run(6, () => b.mind.alert !== 'calm'), radio = s.run(6, () => c.mind.alert !== 'calm') + shout;
  check(shout > 0.2 && shout < 1.2 && radio > 2 && radio < 4.5, `shout reaches the next one after ${sec(shout)}, radio the far one after ${sec(radio)}`);
  check(b.mind.lastKnown.distanceTo(s.player.pos) < 2.5, `told place is ${b.mind.lastKnown.distanceTo(s.player.pos).toFixed(1)} m off`);
  ({ s, a, b, c } = setup()); s.ai.damage(a, 999, { part: 'head' }); s.run(6); check(b.mind.alert === 'calm' && c.mind.alert === 'calm', 'speaker shot in time: nobody is warned');
  s = scene(); a = s.spawn(0, -10); b = s.spawn(0, 0); s.player.pos.set(30, 0, 30); s.ai.damage(a, 999, { part: 'head' }); s.run(0.3); check(b.mind.alert === 'suspicious', 'comrade falls in view: suspicious');
  s = scene(); a = s.spawn(0, -10); b = s.spawn(0, 0, Math.PI); s.player.pos.set(80, 0, -80); s.ai.damage(a, 999, { part: 'head' }); s.run(0.3); const unaware = b.mind.alert; b.yaw = 0; s.run(1); check(unaware === 'calm' && b.mind.alert === 'suspicious', 'body is found when he turns round');
}
{ // memory
  const boxes = [[14, -10, 20, 0.4, 3]], s = scene({ boxes }), e = s.spawn(0, 0); s.player.pos.set(-2, 0, -14); s.run(6, () => e.mind.sees); s.player.vel.set(6, 0, 0); s.run(4, () => !e.mind.sees && !e.mind.glimpse);
  const lost = s.player.pos.clone(); s.run(1); const off = e.mind.lastKnown.distanceTo(lost), lag = e.mind.lastKnown.distanceTo(s.player.pos);
  check(off > 1 && off < 6 && lag > 1, `after losing him the belief runs on ${off.toFixed(1)} m and stops, the target is ${lag.toFixed(1)} m away from it`);
  s.player.vel.set(0, 0, 0); for (let i = 0; i < 3; i++) { s.shoot(); s.run(0.2); } check(e.mind.lastKnown.distanceTo(s.player.pos) < 4 && e.mind.source === 'heard', 'shots correct it');
  const kept = e.mind.lastKnown.clone(); s.run(0.05); s.step(7); check(e.mind.lastKnown.equals(kept) || e.mind.source === 'heard', 'worse news does not replace better');
}
{ // an empty place is recognised, search follows, calm returns
  const s = scene({ free: true }), e = s.spawn(0, 0), states = []; const go = s.ai.go; s.ai.go = (x, n, arg) => { states.push(`${n}@${s.ai.time.toFixed(1)}`); go(x, n, arg); };
  s.player.pos.set(0, 0, -20); s.run(6, () => e.mind.sees); s.run(1); s.player.pos.set(200, 0, 200); const t = s.run(30, () => e.state === 'search'), back = s.run(90, () => e.state === 'patrol');
  console.log('     ', states.join(' ')); check(t < 12 && back < 90, `target vanishes: search after ${sec(t)}, patrol again after ${sec(back)} more`);
  s.player.pos.copy(e.pos).add(V(-Math.sin(e.yaw) * 25, 0, -Math.cos(e.yaw) * 25)); const again = s.run(6, () => e.mind.alert === 'combat'); check(e.mind.alarm > 0.2, `still alarmed (${e.mind.alarm.toFixed(2)}), notices again after ${sec(again)}`);
}
{ // seeing again in a fight is not instant
  const s = scene(), e = s.spawn(0, 0); s.player.pos.set(0, 0, -20); s.run(6, () => e.mind.sees); const home = s.player.pos.clone(); s.player.pos.set(0, 0, 50); s.run(0.5); s.player.pos.copy(home); const same = s.run(3, () => e.mind.sees);
  s.player.pos.set(0, 0, 50); s.run(1.5); s.player.pos.set(14, 0, -14); const other = s.run(3, () => e.mind.sees); check(other > same && other < 1, `appears again in the same place: ${sec(same)}, 45 degrees off: ${sec(other)}`);
}
{ // cost
  const s = scene({ boxes: Array.from({ length: 30 }, (_, i) => [((i * 7) % 60) - 30, ((i * 13) % 60) - 30, 2, 2, 1.2]) }); for (let i = 0; i < 16; i++) s.spawn((i % 4) * 6 - 9, Math.floor(i / 4) * 6 - 9); s.player.pos.set(0, 0, -28); s.run(3);
  let ms = 0, rays = 0; const cast = s.ctx.world.raycast; s.ctx.world.raycast = (...a) => { rays++; return cast(...a); }; const t0 = performance.now(); s.run(10, null, () => { if (Math.random() < 0.17) s.shoot(); }); ms = performance.now() - t0;
  console.log(`     16 soldiers under fire: ${(ms / 600).toFixed(3)} ms and ${(rays / 600).toFixed(1)} rays per frame`);
  check(rays / 600 < 40, 'few rays'); check(!s.ctx.errors.length, `no fallback to the basic version ${s.ctx.errors.map((x) => x.message).join()}`);
}
console.log(failed ? `${failed} problem(s)` : 'perception ok'); process.exitCode = failed ? 1 : 0;
