// node src/ai/test/sides.mjs [seconds=240] [seed=1] [size=5]
// Two teams without a browser: who fights whom, how long a life lasts, and whether both sides are equally good. The player stands aside, or takes part as a dummy.
import * as THREE from 'three';
import { Events } from '../../core/events.js';
import { createAI } from '../core.js';
import { SPECIALISTS } from '../hooks.js';
import { createTestWorld } from './world.mjs';

const [seconds = 240, start = 1, size = 5] = process.argv.slice(2).map(Number); let seed = start, bad = 0;
const random = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const check = (ok, text) => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', text); };
const specialists = {}; for (const n of SPECIALISTS) specialists[n] = await import(`../${n}.js`);

function setup(player) {
  const events = new Events(), world = createTestWorld(random), ctx = { events, world, player, state: 'playing', settings: {}, params: new URLSearchParams(), errors: [] }, count = {};
  for (const n of ['enemy:fire', 'ally:fire', 'enemy:grenade', 'ally:grenade', 'kill', 'hit', 'bot:kill', 'ally:callout', 'bullet:flyby']) events.on(n, (e) => { count[n] = (count[n] ?? 0) + 1; if (n.startsWith('ally') && e.enemy && e.enemy.team !== 'own') count.wrong = (count.wrong ?? 0) + 1; });
  ctx.ai = createAI(ctx, specialists, { random }); return { ctx, events, world, ai: ctx.ai, count };
}
const corners = { own: [-26, 18], foe: [26, -18] }, near = (team) => new THREE.Vector3(corners[team][0] + (random() - 0.5) * 6, 0, corners[team][1] + (random() - 0.5) * 5);
const DT = 1 / 60, away = { pos: new THREE.Vector3(500, 0, 500), vel: new THREE.Vector3(), height: 1.8, health: 0, alive: false, yaw: 0, damage() {} };
{
  const g = setup(away), { ai } = g, sides = ai.startSides({ goal: (e, out) => { const list = e.team === 'own' ? ai.enemies : ai.friends.enemies, t = list[(random() * list.length) | 0]; if (!t) return false; out.copy(t.pos); out.x += (random() - 0.5) * 8; out.z += (random() - 0.5) * 8; return true; } });
  const add = (team) => { const e = (team === 'own' ? ai.friends : ai).spawn({ pos: near(team), yaw: 0 }, { name: team, team }); e.born = ai.time; }, back = [], score = { own: 0, foe: 0 }, lives = [], kinds = {}; let same = 0, states = {}, worst = 0, sum = 0;
  for (let i = 0; i < size; i++) { add('own'); add('foe'); }
  g.events.on('bot:kill', ({ killer, enemy, weapon }) => { if (killer.team === enemy.team) same++; score[killer.team]++; kinds[weapon] = (kinds[weapon] ?? 0) + 1; lives.push(ai.time - enemy.born); back.push({ at: ai.time + 4, team: enemy.team }); });
  for (let i = 0; i < 60; i++) ai.update(DT);
  check(!g.count['enemy:fire'] && !g.count['ally:fire'], 'peace: nobody shoots before the start'); sides.peace = false;
  for (let f = 0; f < seconds * 60; f++) {
    const t0 = performance.now(); ai.update(DT); const ms = performance.now() - t0; sum += ms; if (f > 200) worst = Math.max(worst, ms);
    for (let i = back.length - 1; i >= 0; i--) if (ai.time > back[i].at) add(back.splice(i, 1)[0].team);
    if (f % 30 === 0) for (const e of [...ai.enemies, ...ai.friends.enemies]) states[e.state] = (states[e.state] ?? 0) + 1;
    for (const e of [...ai.enemies, ...ai.friends.enemies]) if (!Number.isFinite(e.pos.x + e.pos.y + e.pos.z + e.yaw)) { check(false, 'position is a number'); f = 1e9; break; }
  }
  const total = score.own + score.foe; lives.sort((a, b) => a - b);
  console.log(JSON.stringify({ score, perMinute: +(total / seconds * 60).toFixed(1), life: lives[lives.length >> 1]?.toFixed(1), kinds, states, events: g.count }), `update mean ${(sum / seconds / 60).toFixed(2)} ms, worst ${worst.toFixed(1)}`);
  check(total > seconds / 12, 'they do fight'); check(!same, 'nobody shoots his own team'); check(!g.count.kill && !g.count.hit, 'nothing is counted for the player'); check(!g.count.wrong, 'comrades have events of their own');
  check(Math.min(score.own, score.foe) / Math.max(score.own, score.foe) > 0.55, 'the teams are about equal'); check(!g.ctx.errors.length, 'no broken hooks');
  sides.peace = true; const shots = g.count['enemy:fire'] + g.count['ally:fire']; for (let i = 0; i < 120; i++) ai.update(DT); check(g.count['enemy:fire'] + g.count['ally:fire'] === shots, 'peace at the end');
  ai.clear(); check(!ai.sides && !ai.friends.enemies.length && ai.target.who === null, 'clear ends the team fight');
}
{ // the player takes part: he is a target, comrades never hurt him, his kills are his
  const player = { ...away, pos: new THREE.Vector3(-6, 0, 8), alive: true, health: 100, maxHealth: 100, taken: 0, by: new Set(), damage(n, from, info) { this.taken += n; this.by.add(info.enemy.team); } }, g = setup(player), { ai } = g;
  const sides = ai.startSides({ goal: (e, out) => { out.set(e.team === 'own' ? 10 : -18, 0, e.team === 'own' ? -8 : 12); return true; } }); sides.peace = false;
  for (let i = 0; i < size; i++) { ai.friends.spawn({ pos: near('own'), yaw: 0 }, {}); ai.spawn({ pos: near('foe'), yaw: 0 }, {}); }
  for (let f = 0; f < 60 * 60; f++) { ai.update(DT); if (ai.friends.enemies.length < 2) ai.friends.spawn({ pos: near('own'), yaw: 0 }, {}); if (ai.enemies.length < 4) ai.spawn({ pos: near('foe'), yaw: 0 }, {}); }
  check(player.taken > 0 && !player.by.has('own'), `opponents shoot at the player (${Math.round(player.taken)} damage in a minute), comrades never do`);
  const e = ai.enemies[0]; e.damage(1e3, { weapon: 'falk7', part: 'head' }); check(g.count.kill === 1 && g.count.hit === 1, 'a kill of the player is counted once'); check(!g.ctx.errors.length, 'no broken hooks');
}
console.log(bad ? `${bad} problem(s)` : 'no problems'); process.exitCode = bad ? 1 : 0;
