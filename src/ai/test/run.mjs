// node src/ai/test/run.mjs [seconds=120] [seed=1] [difficulty] [--trace]
// Plays the AI without a browser against a simple scripted player and checks that the state machine holds together.
// Uses the specialist files when they exist; --basic leaves them out.
import * as THREE from 'three';
import { existsSync } from 'node:fs';
import { Events } from '../../core/events.js';
import { createAI } from '../core.js';
import { SPECIALISTS } from '../hooks.js';
import { createTestWorld } from './world.mjs';

const args = process.argv.slice(2).filter((a) => !a.startsWith('--')), trace = process.argv.includes('--trace'), seconds = Number(args[0]) || 120;
let seed = Number(args[1]) || 1;
const random = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

const events = new Events(), world = createTestWorld(random), count = {}, problems = [];
for (const name of ['enemy:fire', 'enemy:grenade', 'enemy:alert', 'enemy:reload', 'explosion', 'kill', 'hit', 'bullet:flyby']) events.on(name, () => { count[name] = (count[name] ?? 0) + 1; });
const player = {
  pos: new THREE.Vector3(0, 0, 19), vel: new THREE.Vector3(), height: 1.8, health: 100, alive: true, stance: 'stand', deaths: 0, taken: 0, lastHurt: -9, firstHurt: null,
  damage(n) { this.taken += n; this.health -= n; this.lastHurt = ai.time; if (this.health <= 0) { this.alive = false; this.deaths++; this.back = ai.time + 3; } },
};
const ctx = { events, world, player, state: 'playing', settings: { difficulty: args[2] }, params: new URLSearchParams(''), errors: [] };
const specialists = {};
if (!process.argv.includes('--basic')) for (const name of SPECIALISTS) { const url = new URL(`../${name}.js`, import.meta.url); if (existsSync(url)) specialists[name] = await import(url); }
const ai = createAI(ctx, specialists, { random });

const time = {}, moves = {}, dir = new THREE.Vector3(), reactions = [], DT = 1 / 60;
let shotAt = 0, stepAt = 0, goal = null, path = [], worst = 0, total = 0;
const go = ai.go;
ai.go = (enemy, name, arg) => { if (trace) console.log(ai.time.toFixed(2), `#${enemy.id} ${enemy.kitName}`, `${enemy.state || '-'} -> ${name}`); moves[`${enemy.state}>${name}`] = (moves[`${enemy.state}>${name}`] ?? 0) + 1; go(enemy, name, arg); };
events.on('enemy:fire', ({ enemy }) => { if (enemy.seenSince !== undefined && !enemy.answered) { enemy.answered = true; reactions.push(ai.time - enemy.seenSince); } });

for (let frame = 0; frame < seconds * 60; frame++) {
  if (player.alive) {
    if (!path.length) { goal = world.nav.randomPoint(); path = world.nav.findPath(player.pos, goal); }
    const p = path[0];
    if (p) { dir.subVectors(p, player.pos).setY(0); if (dir.length() < 0.3) path.shift(); else { player.vel.copy(dir.normalize().multiplyScalar(ai.time % 14 < 7 ? 4.6 : 0)); world.capsuleMove(player.pos, player.vel, DT, {}); } }
    if (player.vel.lengthSq() > 1 && ai.time > stepAt) { stepAt = ai.time + 0.45; events.emit('player:step', { surface: 'concrete', speed: 4.6 }); }
    if (ai.time - player.lastHurt > 4.5) player.health = Math.min(100, player.health + 38 * DT);
    // Shoots at the nearest visible enemy, four rounds a second, not very well.
    if (ai.time > shotAt) {
      ai.target.refresh();
      const e = ai.enemies.filter((x) => ai.sight.clear(ai.target.eye, x.eye)).sort((a, b) => a.pos.distanceTo(player.pos) - b.pos.distanceTo(player.pos))[0];
      if (e) {
        shotAt = ai.time + 0.25; dir.subVectors(e.eye, ai.target.eye).normalize(); dir.x += (random() - 0.5) * 0.06; dir.y += (random() - 0.8) * 0.05; dir.z += (random() - 0.5) * 0.06; dir.normalize();
        events.emit('weapon:fire', { weapon: 'falk7', origin: ai.target.eye, dir });
        const h = ai.hitTest(ai.target.eye, dir, world.raycast(ai.target.eye, dir, 100)?.distance ?? 100);
        if (h) ai.damage(h.enemy, h.part === 'head' ? 58 : 24, { part: h.part, dir: dir.clone(), point: h.point, weapon: 'falk7' });
      }
    }
  } else if (ai.time > player.back) { player.alive = true; player.health = 100; player.pos.copy(world.spawns.player[0].pos); path = []; }
  const t0 = performance.now(); ai.update(DT); const ms = performance.now() - t0; total += ms; if (frame > 300) worst = Math.max(worst, ms);
  for (const e of ai.enemies) {
    time[e.state] = (time[e.state] ?? 0) + DT;
    if (e.mind.sees && e.seenSince === undefined) e.seenSince = ai.time;
    if (!Number.isFinite(e.pos.x + e.pos.y + e.pos.z + e.yaw + e.aimPitch)) problems.push(`#${e.id} position is not a number in ${e.state}`);
    if (Math.abs(e.pos.x) > 30 || Math.abs(e.pos.z) > 22) problems.push(`#${e.id} left the map in ${e.state}`);
    if (e.stateTime > 45 && e.state !== 'patrol') { problems.push(`#${e.id} stuck in ${e.state} (${e.move.status})`); e.stateTime = 0; }
  }
}
const round = (o) => Object.fromEntries(Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, Math.round(v * 10) / 10]));
console.log('specialists', Object.keys(specialists).join(' ') || 'none', '| difficulty', ai.difficultyName);
console.log('events', count, '\nstats', ai.stats, `hit rate ${((100 * ai.stats.hits) / Math.max(1, ai.stats.shots)).toFixed(0)}%`, 'player deaths', player.deaths, 'damage taken', Math.round(player.taken));
console.log('seconds per state', round(time), '\nchanges', round(moves));
console.log('sight to first round', reactions.length ? `min ${Math.min(...reactions).toFixed(2)} s, median ${reactions.sort((a, b) => a - b)[reactions.length >> 1].toFixed(2)} s` : 'none', `| update mean ${(total / (seconds * 60)).toFixed(3)} ms, worst ${worst.toFixed(1)} ms`);
if (ctx.errors.length) problems.push(...ctx.errors.map((e) => `${e.name}: ${e.message}`));
console.log(problems.length ? `PROBLEMS\n${[...new Set(problems)].slice(0, 20).join('\n')}` : 'no problems');
process.exitCode = problems.length ? 1 : 0;
