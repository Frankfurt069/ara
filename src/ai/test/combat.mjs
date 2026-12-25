// node src/ai/test/combat.mjs [runs=40] [seed=1] [--basic] [--fight]
// Firing range without a browser: soldiers in the open shoot at a player with the real health rules (100 health, 50 armour, regeneration).
// Prints a table per tier and checks what makes it fair: reaction, first rounds past the target, moving helps, tiers in order, same result at any frame rate.
// --fight adds whole fights on the small test level against a player who uses cover badly, averagely or well.
import * as THREE from 'three';
import { Events } from '../../core/events.js';
import { createAI } from '../core.js';
import { SPECIALISTS } from '../hooks.js';
import { shootAt } from '../states/common.js';
import { createTestWorld } from './world.mjs';
import { existsSync } from 'node:fs';

const args = process.argv.slice(2).filter((a) => !a.startsWith('--')), has = (f) => process.argv.includes(f), runs = Number(args[0]) || 40, seed0 = Number(args[1]) || 1;
const rng = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const specialists = {};
for (const name of SPECIALISTS) { if (has('--basic') && name === 'combat') continue; const url = new URL(`../${name}.js`, import.meta.url); if (existsSync(url)) specialists[name] = await import(url); }
let bad = 0;
const check = (ok, text) => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', text); };
const median = (a) => (a.length ? [...a].sort((x, y) => x - y)[a.length >> 1] : NaN), mean = (a) => a.reduce((s, x) => s + x, 0) / Math.max(1, a.length), r1 = (n) => Math.round(n * 10) / 10, r2 = (n) => Math.round(n * 100) / 100;
const TIERS = ['rekrut', 'soldat', 'veteran', 'elite'];

/** Health as in src/player/health.js. */
function makePlayer(ai, armor = 50) {
  return { pos: new THREE.Vector3(), vel: new THREE.Vector3(), yaw: 0, height: 1.8, health: 100, armor, alive: true, stance: 'stand', last: -99, taken: 0,
    damage(n) { if (!this.alive) return; const soaked = Math.min(this.armor, n * 0.6); this.armor -= soaked; this.health -= n - soaked; this.taken += n; this.last = ai().time; if (this.health < 0.5) this.alive = false; },
    heal(dt, now) { if (this.alive && now - this.last > 4.5) this.health = Math.min(100, this.health + 38 * dt); } };
}

// ---- range: no cover, soldiers stand and shoot
const flat = { raycast(o, d, max = 200) { if (d.y > -1e-6) return null; const t = -o.y / d.y; return t <= max ? { point: new THREE.Vector3().copy(d).multiplyScalar(t).add(o), normal: new THREE.Vector3(0, 1, 0), distance: t, surface: 'concrete' } : null; }, nav: { findPath: () => [], randomPoint: () => new THREE.Vector3(), isFree: () => true } };
const drill = { update(ai, e, dt) { if (e.mind.sees) { e.lookAt(ai.target.chest, true); shootAt(ai, e, ai.target.chest, dt); } } };
const MOVES = {
  still: () => {},
  strafe(p, t, dt, m, random) { if (!m.dir || t > m.at) { m.at = t + 0.45 + random() * 0.6; m.dir = m.dir > 0 ? -1 : 1; } p.vel.x += Math.max(-34 * dt, Math.min(34 * dt, m.dir * 4.7 - p.vel.x)); },
  sprint(p, t, dt, m) { if (!m.dir || Math.abs(p.pos.x) > 12) m.dir = p.pos.x > 0 ? -1 : 1; p.vel.x += Math.max(-34 * dt, Math.min(34 * dt, m.dir * 7 - p.vel.x)); },
};
function range({ tier, kit = 'rifle', distance = 15, count = 1, move = 'still', seed = 1, limit = 25, dt = 1 / 60, rear = false, probe = null }) {
  const random = rng(seed), events = new Events(); let ai;
  const player = makePlayer(() => ai), ctx = { events, world: flat, player, state: 'playing', settings: { difficulty: tier }, params: new URLSearchParams('skirmish=0'), errors: [] };
  ai = createAI(ctx, { perception: specialists.perception, combat: specialists.combat }, { random }); for (const name of Object.keys(ai.states)) ai.states[name] = drill;
  if (rear) player.yaw = Math.PI;
  const out = { seen: null, first: null, firstHit: null, death: null, shots: 0, early: 0, earlyHits: 0, maxPerFrame: 0, times: [] }, memo = {}, d = new THREE.Vector3();
  let now = 0; events.on('enemy:fire', () => { out.shots++; now++; out.first ??= ai.time; out.times.push(ai.time); });
  for (let i = 0; i < count; i++) { const a = (i - (count - 1) / 2) * 0.5; ai.spawn({ pos: new THREE.Vector3(Math.sin(a) * distance, 0, -Math.cos(a) * distance), yaw: Math.PI }, { kit }).mind.alert = 'calm'; }
  for (let frame = 0; frame * dt < limit && player.alive; frame++) {
    MOVES[move](player, ai.time, dt, memo, random); player.pos.addScaledVector(player.vel, dt); player.heal(dt, ai.time);
    const s0 = ai.stats.shots, h0 = ai.stats.hits; ai.update(dt); const s = ai.stats.shots - s0, h = ai.stats.hits - h0;
    if (out.seen === null && ai.enemies.some((e) => e.mind.sees)) out.seen = ai.time;
    if (h && out.firstHit === null) out.firstHit = ai.time;
    if (out.first !== null && ai.time - out.first < 0.35) { out.early += s; out.earlyHits += h; }
    out.maxPerFrame = Math.max(out.maxPerFrame, now); now = 0;
    probe?.(ai, player, frame);
    if (!Number.isFinite(player.pos.x + player.vel.x + player.health)) throw new Error(`test player broken: ${tier} ${move}`);
  }
  if (ctx.errors.length) { bad++; console.log(ctx.errors[0].message); }
  return Object.assign(out, { death: player.alive ? null : ai.time - out.seen, reaction: out.first - out.seen, hitRate: ai.stats.hits / Math.max(1, ai.stats.shots), dps: player.taken / Math.max(0.1, ai.time - out.seen), limit });
}
function batch(options, n = runs) {
  const all = Array.from({ length: n }, (_, i) => range({ ...options, seed: seed0 * 1000 + i }));
  return { all, ttk: median(all.map((r) => r.death ?? r.limit)), fastest: Math.min(...all.map((r) => r.death ?? r.limit)), reaction: median(all.map((r) => r.reaction)), minReaction: Math.min(...all.map((r) => r.reaction)), hit: mean(all.map((r) => r.hitRate)), early: all.reduce((s, r) => s + r.earlyHits, 0) / Math.max(1, all.reduce((s, r) => s + r.early, 0)), dps: mean(all.map((r) => r.dps)), survived: all.filter((r) => r.death === null).length / n };
}
const show = (b) => `${b.survived > 0.5 ? '>25' : r1(b.ttk)}`;

const table = {}, res = {};
for (const tier of TIERS) {
  const q = (res[tier] = { one: batch({ tier }), close: batch({ tier, distance: 7 }), far: batch({ tier, distance: 35 }), three: batch({ tier, count: 3 }), six: batch({ tier, count: 6, distance: 18 }), strafe: batch({ tier, move: 'strafe' }), sprint: batch({ tier, move: 'sprint' }), strafe3: batch({ tier, count: 3, move: 'strafe' }) });
  table[tier] = { 'reaction (min)': `${r2(q.one.reaction)} (${r2(q.one.minReaction)})`, 'first 0.35 s hit': `${Math.round(q.one.early * 100)}%`, 'hit 7 / 15 / 35 m': [q.close, q.one, q.far].map((b) => Math.round(b.hit * 100)).join(' / '), 'death 7 / 15 / 35 m': [q.close, q.one, q.far].map(show).join(' / '), 'strafing (hit)': `${show(q.strafe)} (${Math.round(q.strafe.hit * 100)}%)`, 'sprinting (hit)': `${show(q.sprint)} (${Math.round(q.sprint.hit * 100)}%)`, 'three (fastest)': `${show(q.three)} (${r1(q.three.fastest)})`, 'three, strafing': show(q.strafe3), 'six (fastest)': `${show(q.six)} (${r1(q.six.fastest)})` };
}
console.log('Median seconds from being seen to death, player in the open, rifles'); console.table(table);
const kits = {};
for (const kit of ['rifle', 'rusher', 'breacher', 'gunner']) { const at = (distance) => { const b = batch({ tier: 'soldat', kit, distance }); return `${show(b)} / ${Math.round(b.hit * 100)}%`; }; kits[kit] = { '5 m': at(5), '12 m': at(12), '22 m': at(22), '35 m': at(35) }; }
console.log('soldat, one soldier: seconds to death / hit rate'); console.table(kits);

if (!has('--basic')) {
  const S = res.soldat;
  check(TIERS.every((t) => res[t].one.minReaction >= { rekrut: 0.55, soldat: 0.4, veteran: 0.32, elite: 0.25 }[t]), 'nobody answers a first sighting faster than a person could');
  check(TIERS.every((t, i) => !i || (res[t].one.ttk < res[TIERS[i - 1]].one.ttk && res[t].three.ttk < res[TIERS[i - 1]].three.ttk && res[t].one.hit > res[TIERS[i - 1]].one.hit)), 'every tier is harder than the one before');
  check(TIERS.every((t) => res[t].one.early < res[t].one.hit * 0.75), 'the first rounds mostly pass the player');
  check(TIERS.every((t) => res[t].strafe.dps < res[t].one.dps * 0.75), 'changing direction takes away a quarter of the damage or more');
  check(TIERS.every((t) => res[t].strafe3.ttk > res[t].three.ttk * 1.25), 'and by a quarter or more against three');
  check(TIERS.every((t) => res[t].close.hit > res[t].one.hit && res[t].one.hit > res[t].far.hit), 'farther means worse');
  check(S.one.ttk > 5 && S.one.ttk < 10, `soldat: one rifle at 15 m needs ${r1(S.one.ttk)} s for a player who does not move`);
  check(S.three.ttk > 2.8 && S.three.fastest > 1.7, `soldat: three rifles need ${r1(S.three.ttk)} s, never less than ${r1(S.three.fastest)}`);
  check(S.six.ttk > S.three.ttk * 0.75, 'six soldiers are not twice as deadly as three');
  check(res.elite.three.fastest > 0.9, `elite: three rifles never kill in under ${r1(res.elite.three.fastest)} s`);

  const cadence = (dt) => { const b = Array.from({ length: runs }, (_, i) => range({ tier: 'soldat', seed: 500 + i, dt, limit: 12 })); return { shots: mean(b.map((r) => r.shots / (r.death ?? 12))), ttk: median(b.map((r) => r.death ?? 12)), most: Math.max(...b.map((r) => r.maxPerFrame)) }; };
  const a = cadence(1 / 144), b = cadence(1 / 30), c = cadence(1 / 12);
  check(Math.abs(a.shots / b.shots - 1) < 0.15 && Math.abs(a.ttk / b.ttk - 1) < 0.3 && c.most <= 3, `144, 30 and 12 pictures a second: ${[a, b, c].map((x) => `${r1(x.shots)} rounds/s`).join(', ')}; dead after ${[a, b, c].map((x) => r1(x.ttk)).join(', ')} s`);
  // Rounds inside a burst follow the rate of fire of the weapon.
  const gaps = range({ tier: 'soldat', kit: 'gunner', seed: 7, dt: 1 / 240, limit: 6 }).times.map((x, i, l) => x - l[i - 1]).filter((x) => x < 0.12);
  check(Math.abs(mean(gaps) - 60 / 700) < 0.004, `rounds in a burst are ${r1(mean(gaps) * 1000)} ms apart (${r1(60000 / 700)} wanted)`);
  const rear = batch({ tier: 'soldat', rear: true }); check(rear.ttk > S.one.ttk * 1.1, `from behind: ${r1(rear.ttk)} s instead of ${r1(S.one.ttk)}`);

  // Reload: only full after the whole time; the shotgun loads shell by shell and stops when needed.
  const watch = (kit, ammo) => { let start = null, end = null, mid = [], full = 0; range({ tier: 'soldat', kit, distance: 60, limit: 9, seed: 3, probe: (ai, p, f) => { const e = ai.enemies[0]; p.pos.set(0, 0, 60); if (f === 2) { e.gun.ammo = ammo; ai.hooks.combat.reload(e); start = ai.time; } if (f > 2 && end === null) { mid.push(e.gun.ammo); if (!e.gun.reloading) { end = ai.time; full = e.gun.ammo; } } } }); return { time: end - start, steps: new Set(mid).size, full }; };
  const dry = watch('rifle', 0), part = watch('rifle', 9), shells = watch('breacher', 1);
  check(dry.full === 30 && dry.steps === 2 && Math.abs(dry.time - 2.4) < 0.3 && part.time < dry.time * 0.93, `rifle: ${r2(dry.time)} s empty, ${r2(part.time)} s with a round in the chamber`);
  check(shells.full === 6 && shells.steps === 6, `shotgun: ${shells.steps - 1} shells one by one in ${r2(shells.time)} s`);

  // A hit takes the aim away for a moment.
  const flinch = (hurt) => { let shots = 0, base = 0; for (let i = 0; i < runs; i++) range({ tier: 'veteran', seed: 900 + i, limit: 6, probe: (ai, p, f) => { p.health = 100; if (f === 150) { if (hurt) ai.enemies[0].damage(20, { part: 'torso', source: 'enemy' }); base = ai.stats.shots; } if (f === 162) shots += ai.stats.shots - base; } }); return shots; };
  const calm = flinch(false), hurt = flinch(true); check(hurt < calm * 0.5, `rounds in the 0.2 s after a hit: ${hurt}, without the hit ${calm}`);
}

// ---- whole fights on the test level
if (has('--fight')) {
  const SKILL = { schlecht: { aim: 0.055, rate: 0.3, react: 0.8, hide: 0 }, mittel: { aim: 0.034, rate: 0.2, react: 0.58, hide: 45 }, gut: { aim: 0.02, rate: 0.14, react: 0.4, hide: 65 } }, SECONDS = 90, fights = {};
  for (const tier of TIERS) for (const [name, s] of Object.entries(SKILL)) {
    const total = { kills: 0, deaths: 0, shots: 0, hits: 0, time: 0 };
    for (let k = 0; k < Math.max(3, runs / 8); k++) {
      const random = rng(seed0 * 77 + k), world = createTestWorld(random), events = new Events(); let ai;
      const player = makePlayer(() => ai); player.pos.set(0, 0, 19);
      const ctx = { events, world, player, state: 'playing', settings: { difficulty: tier }, params: new URLSearchParams('skirmish=4'), errors: [] }; ai = createAI(ctx, specialists, { random });
      const DT = 1 / 60, dir = new THREE.Vector3(); let path = [], shotAt = 0, seenAt = null, foe = null, back = 0, side = 1, sideAt = 0;
      for (let f = 0; f < SECONDS * 60; f++) {
        if (!player.alive) { if (!back) { back = ai.time + 3; total.deaths++; } if (ai.time > back) { back = 0; Object.assign(player, { alive: true, health: 100, armor: 50 }); player.pos.copy(world.nav.randomPoint()); path = []; events.emit('player:respawn'); } } else {
          ai.target.refresh();
          if (f % 6 === 0) { const next = ai.enemies.filter((x) => ai.sight.clear(ai.target.eye, x.eye)).sort((a, b) => a.pos.distanceTo(player.pos) - b.pos.distanceTo(player.pos))[0] ?? null; if (next !== foe) { foe = next; const turn = next ? Math.abs(Math.atan2(player.pos.x - next.pos.x, player.pos.z - next.pos.z) - player.yaw) % (2 * Math.PI) : 0; seenAt = ai.time + Math.min(turn, 2 * Math.PI - turn) * 0.3; } }
          const hiding = player.health < s.hide;
          if (hiding && !player.hiding) { // the nearest place that nobody sees
            const spots = Array.from({ length: 24 }, () => world.nav.randomPoint()).filter((p) => ai.enemies.every((e) => !ai.sight.clearFrom(p, 1.6, e.eye))).sort((a, b) => a.distanceTo(player.pos) - b.distanceTo(player.pos)); path = spots[0] ? world.nav.findPath(player.pos, spots[0]) : [];
          }
          player.hiding = hiding;
          if (!hiding && !path.length && !foe) path = world.nav.findPath(player.pos, ai.enemies.length && random() < 0.7 ? ai.enemies[0].pos : world.nav.randomPoint());
          player.vel.set(0, 0, 0);
          if (foe && !hiding) { player.yaw = Math.atan2(player.pos.x - foe.pos.x, player.pos.z - foe.pos.z); path = []; if (ai.time > sideAt) { side = -side; sideAt = ai.time + 0.5 + random() * 0.7; } if (s.hide) player.vel.set(Math.cos(player.yaw) * side * 3.4, 0, -Math.sin(player.yaw) * side * 3.4); } else while (path.length) { dir.subVectors(path[0], player.pos).setY(0); if (dir.length() < 0.3) { path.shift(); continue; } player.vel.copy(dir.normalize().multiplyScalar(hiding ? 6.6 : 4.7)); player.yaw = Math.atan2(-dir.x, -dir.z); break; }
          world.capsuleMove(player.pos, player.vel, DT, {}); player.heal(DT, ai.time);
          if (foe?.alive && !hiding && ai.time - seenAt > s.react && ai.time > shotAt) {
            shotAt = ai.time + s.rate; dir.set(foe.pos.x, foe.pos.y + foe.height * 0.72, foe.pos.z).sub(ai.target.eye).normalize(); for (const a of ['x', 'y', 'z']) dir[a] += (random() + random() - 1) * s.aim * 1.6; dir.normalize();
            events.emit('weapon:fire', { weapon: 'falk7', origin: ai.target.eye, dir }); const h = ai.hitTest(ai.target.eye, dir, world.raycast(ai.target.eye, dir, 100)?.distance ?? 100);
            if (h) ai.damage(h.enemy, h.part === 'head' ? 40 : 27, { part: h.part, dir: dir.clone(), point: h.point, weapon: 'falk7' });
          }
        }
        ai.update(DT);
      }
      total.kills += ai.stats.kills; total.shots += ai.stats.shots; total.hits += ai.stats.hits; total.time += SECONDS;
      if (ctx.errors.length) { bad++; console.log(ctx.errors[0].message); }
    }
    (fights[tier] ??= {})[name] = `${total.deaths ? '' : '>'}${r1(total.kills / Math.max(1, total.deaths))} kills/death, ${r1((total.deaths * 60) / total.time)} deaths/min, ${Math.round((100 * total.hits) / Math.max(1, total.shots))}% hit`; total.kd = total.kills / Math.max(1, total.deaths); (res[tier].fight ??= {})[name] = total;
  }
  console.log('Fights against four soldiers at a time'); console.table(fights);
  check(res.rekrut.fight.mittel.kd > res.soldat.fight.mittel.kd && res.soldat.fight.mittel.kd > res.elite.fight.mittel.kd, 'fights get harder with the tier');
  check(TIERS.every((t) => res[t].fight.gut.kd > res[t].fight.schlecht.kd), 'a better player does better at every tier');
}
console.log(bad ? `${bad} PROBLEMS` : 'no problems'); process.exitCode = bad ? 1 : 0;
