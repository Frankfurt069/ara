// node src/ai/test/smoke.mjs [seeds=12]   Smoke in the rules: sight, aim, what the soldiers do about it, their own smoke, counts and cleaning up.
import * as THREE from 'three';
import { Events } from '../../core/events.js';
import { createAI } from '../core.js';
import * as perception from '../perception.js';
import * as cover from '../cover.js';
import * as squad from '../squad.js';
import * as combat from '../combat.js';
import { SIGHT } from '../perception/tuning.js';
import { SMOKE } from '../smoke.js';
import { createTestWorld } from './world.mjs';

let failed = 0; const check = (ok, text) => { if (!ok) failed++; console.log(ok ? 'ok  ' : 'FAIL', text); };
const V = (x, y, z) => new THREE.Vector3(x, y, z), DT = 1 / 60, SEEDS = Number(process.argv[2]) || 12;

/** boxes: [x, z, w, d, h]; world: 'yard' for the small level of world.mjs. post: the soldiers do nothing but look. */
function scene({ boxes = [], yard = false, seed = 1, level = 'soldat', post = false, fx = null } = {}) {
  const random = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const events = new Events(), ray = new THREE.Ray(), at = V(0, 0, 0), solid = boxes.map(([x, z, w, d, h]) => new THREE.Box3(V(x - w / 2, 0, z - d / 2), V(x + w / 2, h, z + d / 2)));
  const plain = {
    raycast(o, dir, max = 200) {
      let best = null; ray.origin.copy(o); ray.direction.copy(dir);
      if (dir.y < -1e-6) { const t = -o.y / dir.y; if (t >= 0 && t < max) best = { point: V(o.x + dir.x * t, 0, o.z + dir.z * t), normal: V(0, 1, 0), distance: t, surface: 'concrete' }; }
      for (const b of solid) if (!b.containsPoint(o) && ray.intersectBox(b, at)) { const distance = at.distanceTo(o); if (distance < (best?.distance ?? max)) best = { point: at.clone(), normal: V(0, 0, 1), distance, surface: 'concrete' }; }
      return best;
    }, nav: { findPath: (a, b) => [b.clone()], randomPoint: () => V(0, 0, 0), isFree: () => true }, spawns: { player: [], enemy: [] },
  };
  const world = yard ? createTestWorld(random) : plain, player = { pos: V(0, 0, 0), vel: V(0, 0, 0), height: 1.8, alive: true, taken: 0, damage(n) { this.taken += n; } };
  const ctx = { events, world, player, fx, state: 'playing', settings: { difficulty: level }, params: new URLSearchParams('skirmish=0'), errors: [] }, ai = createAI(ctx, { perception, cover, squad, combat }, { random });
  const log = []; for (const n of ['smoke', 'enemy:smoke', 'enemy:grenade', 'explosion', 'enemy:callout', 'enemy:fire']) events.on(n, (e) => log.push({ n, t: ai.time, e, kind: e.kind, pos: e.pos?.clone?.() }));
  ai.states.post = { update() {} };
  const spawn = (x, z, yaw = Math.PI, kit = 'rifle', opts = {}) => { const e = ai.spawn({ pos: V(x, 0, z), yaw }, { kit, ...opts }); if (post) ai.go(e, 'post'); return e; };
  const run = (seconds, until, each) => { for (let t = 0; t < seconds; t += DT) { each?.(); if (player.move) world.capsuleMove?.(player.pos, player.vel, DT, {}); ai.update(DT); if (until?.()) return t + DT; } return until ? Infinity : seconds; };
  return { ai, ctx, events, player, spawn, run, log, smoke: (x, z, o = {}) => events.emit('smoke', { pos: V(x, 0, z), radius: 6, seconds: 14, ...o }) };
}

{ // the shape
  const s = scene(); s.smoke(0, 0); const { smoke } = s.ai, a = V(-15, 1.6, 0), b = V(15, 1.6, 0); s.run(0.05); const young = smoke.depth(a, b); s.run(3);
  check(young < smoke.depth(a, b) * 0.6 && smoke.hides(a, b), `grows from ${young.toFixed(1)} to ${smoke.depth(a, b).toFixed(1)} m on the way through`);
  check(!smoke.hides(V(-15, 5.5, 0), V(15, 5.5, 0)), 'from above the look goes over it'); check(!smoke.hides(V(-15, 1.6, 7), V(15, 1.6, 7)), 'and past it');
  check(!smoke.hides(V(-15, 1.6, 0), V(-6.2, 1.6, 0)) && smoke.hides(V(-15, 1.6, 0), V(0, 1.6, 0)) && smoke.hides(V(0, 1.6, 0), V(15, 1.6, 0)), 'in front of it: visible; inside: neither in nor out');
  let steps = 0, last = 0, up = true; for (let z = 9; z >= 0; z -= 0.25) { const d = smoke.depth(V(-15, 1.6, z), V(15, 1.6, z)); if (d < last - 0.05) up = false; steps = Math.max(steps, d - last); last = d; } check(up && steps < 1.6, `thins out evenly towards the edge (largest step ${steps.toFixed(2)} m per 25 cm)`);
  s.run(9.5); check(smoke.count === 1, 'still there after 12 s'); s.run(2); check(smoke.count === 0 && smoke.depth(a, b) === 0, 'gone after 14 s');
}
{ // walls hold it back and the rest spreads farther
  const s = scene({ boxes: [[2, 0, 0.3, 30, 4]] }), { smoke } = s.ai; s.smoke(0, 0); s.run(3);
  check(!smoke.hides(V(4, 1.6, -12), V(4, 1.6, 12)) && smoke.hides(V(-2, 1.6, -12), V(-2, 1.6, 12)), 'no smoke behind a wall'); check(smoke.clouds[0].size > 6.2 && smoke.clouds[0].size < 7.4, `held back on one side: radius ${smoke.clouds[0].size.toFixed(1)} instead of 6 m`);
  const low = scene({ boxes: [[2, 0, 0.3, 30, 1.1]] }); low.smoke(0, 0); low.run(3); check(low.ai.smoke.hides(V(4, 1.6, -12), V(4, 1.6, 12)), 'but it does flow over a low barrier');
}
{ // reports
  let calls = 0; const fx = { smoke() { calls++; } }, s = scene({ fx }); fx.smoke(V(0, 0, 0), 6); s.smoke(0.2, 0); s.smoke(12, 0); check(s.ai.smoke.count === 2 && calls === 1, 'a call and an event for the same grenade are one cloud');
  s.events.emit('smoke', {}); s.events.emit('smoke', { pos: V(NaN, 0, 0) }); check(s.ai.smoke.count === 2, 'a report without a place is ignored'); s.ai.clear(); check(s.ai.smoke.count === 0, 'empty after clear()');
  const own = scene({ fx: { smoke: () => ({ seconds: 4, density: (x) => (x > 3 && x < 6 ? 1 : 0) }) } }); own.ctx.fx.smoke(V(0, 0, 0), 6); own.run(1); check(own.ai.smoke.hides(V(4, 1, -9), V(4, 1, 9)) && !own.ai.smoke.hides(V(0, 1, -9), V(0, 1, 9)), 'an effect can bring its own density'); own.run(3.2); check(own.ai.smoke.count === 0, 'and its own duration');
}
for (const level of ['rekrut', 'elite']) { // sight and aim
  const s = scene({ level, post: true }), e = s.spawn(0, 0, 0); s.player.pos.set(0, 0, -20); s.run(6, () => e.mind.sees); const before = e.mind.sees; s.smoke(0, -10); const t = s.run(4, () => !e.mind.sees && !e.mind.glimpse);
  s.run(2); s.player.pos.set(5, 0, -20); s.run(1.5); const { aimPoint } = await import('../states/common.js'), aim = aimPoint(s.ai, e); check(before && t < 1.6 && !e.mind.sees && Math.abs(aim.x) < 1.2, `${level}: sight gone after ${t.toFixed(2)} s, aims ${aim.distanceTo(s.player.pos).toFixed(1)} m beside the player who moved on`);
  s.player.pos.set(0, 0, -20); const back = s.run(16, () => e.mind.sees); check(back > 6 && back < 12.5, `${level}: seen again ${back.toFixed(1)} s later, when it thins out`);
}
{ // a calm one comes to look
  const s = scene(), e = s.spawn(0, 0, 0); s.player.pos.set(60, 0, 60); s.smoke(0, -18); s.run(1); check(e.mind.alert === 'suspicious' && e.state === 'investigate', 'smoke draws a calm soldier');
}

// ---- in the yard, many times: the player stands behind smoke and does nothing
const share = (n, d) => `${Math.round((100 * n) / d)}%`;
for (const level of ['rekrut', 'soldat', 'elite']) {
  const c = { hit: 0, open: 0, frag: 0, push: 0, fire: 0, close: 0, search: 0, both: 0 };
  for (let seed = 1; seed <= SEEDS; seed++) for (const smoked of [true, false]) {
    const s = scene({ yard: true, seed, level }); s.player.pos.set(-4, 0, 14); s.ai.states.smoke = {}; // their own smoke is looked at below
    for (const [x, z, kit] of [[-7, -6, 'rifle'], [6, -4, 'rifle'], [-3, -9, 'rusher'], [9, -9, 'gunner']]) s.spawn(x, z, Math.PI, kit, { alerted: true });
    s.run(8, () => s.ai.enemies.some((e) => e.mind.sees && e.mind.seenFor > 0.5)); s.player.taken = 0;
    if (smoked) { const near = s.ai.enemies.find((e) => e.mind.sees) ?? s.ai.enemies[0], p = s.player.pos.clone().lerp(near.pos, 0.3); s.smoke(p.x, p.z); s.run(1.8); s.player.taken = 0; s.player.move = true; s.player.pos.x -= 3; }
    let close = false, search = false; const st = s.ai.smoke.stats; s.run(9, null, () => { for (const e of s.ai.enemies) { if (e.pos.distanceTo(s.player.pos) < 9) close = true; if (e.state === 'search') search = true; } });
    if (smoked) { c.hit += s.player.taken; c.frag += st.frags; c.push += st.pushes; c.fire += st.blindFire; c.close += close; c.search += search; c.both += close || search || st.frags > 0; } else c.open += s.player.taken;
    if (s.ctx.errors.length) check(false, `no errors: ${s.ctx.errors.map((e) => e.message).join().slice(0, 300)}`);
  }
  console.log(`     ${level}: damage in 9 s ${(c.hit / SEEDS).toFixed(0)} behind smoke, ${(c.open / SEEDS).toFixed(0)} without; frags ${c.frag}, pushes ${c.push}, fire into the smoke ${c.fire}; came close ${share(c.close, SEEDS)}, searched ${share(c.search, SEEDS)}`);
  check(c.hit < c.open * 0.6, `${level}: smoke saves the player`); check(c.fire > 0 && c.push > 0 && c.both > SEEDS * 0.6, `${level}: they do not just wait`);
}

// ---- their own smoke: player shoots back, nobody gets forward
for (const level of ['rekrut', 'soldat', 'elite']) {
  const c = { thrown: 0, near: Infinity, between: 0, runs: 0, most: 0, clouds: 0, through: 0, frags: 0 };
  for (let seed = 1; seed <= SEEDS; seed++) {
    const s = scene({ yard: true, seed, level }); s.player.pos.set(-4, 0, 19);
    for (const [x, z, kit] of [[-7, -12, 'rifle'], [6, -14, 'rifle'], [-3, -13, 'rusher'], [12, -13, 'gunner'], [-14, -13, 'breacher']]) s.spawn(x, z, Math.PI, kit, { alerted: true });
    s.events.on('smoke', (e) => { if (e.source !== 'enemy') return; c.near = Math.min(c.near, e.pos.distanceTo(s.player.pos)); if (e.owner.pos.distanceTo(s.player.pos) > e.pos.distanceTo(s.player.pos)) c.between++; });
    s.run(45, null, () => { c.most = Math.max(c.most, s.ai.smoke.count + s.ai.grenades.flying); for (const e of s.ai.enemies) if (e.squad.pushUntil > s.ai.time && !e.seenThrough && s.ai.smoke.clouds.some((k) => k.source === 'enemy' && k.pos.distanceTo(e.pos) < k.size)) { e.seenThrough = true; c.through++; } });
    c.thrown += s.ai.smoke.stats.thrown; c.clouds += s.log.filter((l) => l.n === 'smoke').length; c.runs += s.ai.smoke.stats.pushes; c.frags += s.log.filter((l) => l.n === 'enemy:grenade').length; s.ai.clear(); if (s.ai.grenades.live || s.ai.grenades.flying) check(false, 'nothing flies on after clear()');
  }
  console.log(`     ${level}, 45 s: ${(c.thrown / SEEDS).toFixed(1)} smoke and ${(c.frags / SEEDS).toFixed(1)} frag grenades per fight, ${c.between}/${c.clouds} of the clouds lie ahead of the thrower, nearest ${c.near.toFixed(1)} m to the player, ${c.runs} pushes, ${c.through} soldiers ran through their own smoke`);
  check(c.thrown > 0 && c.between === c.clouds, `${level}: smoke lands ahead of them`); check(c.near > 5, `${level}: never on top of the player`); check(c.most <= SMOKE.together, `${level}: never more than ${SMOKE.together} clouds at once`); if (level !== 'rekrut') check(c.through > 0, `${level}: used to get forward`);
}
{ // cost with two clouds and sixteen men
  const s = scene({ yard: true }); for (let i = 0; i < 16; i++) s.spawn((i % 8) * 3 - 12, -18 + Math.floor(i / 8) * 3, Math.PI, 'rifle', { alerted: true }); s.player.pos.set(0, 0, 16); s.run(2); s.smoke(0, 6, { seconds: 60 }); s.smoke(8, 6, { seconds: 60 }); const t0 = performance.now(); s.run(10); const ms = (performance.now() - t0) / 600; console.log(`     16 soldiers, 2 clouds: ${ms.toFixed(3)} ms per frame for the whole AI`); check(ms < 1.5, 'cheap enough');
}
console.log(SIGHT.smokeDepth && failed ? `${failed} problem(s)` : 'smoke ok'); process.exitCode = failed ? 1 : 0;
