// node src/modes/test/run.mjs   Plays matches with stand-in systems: flow, rounds, lives, results, broken specialists.
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { Events } from '../../core/events.js';
import { createRegistry } from '../registry.js';
import { createFlow } from '../flow.js';
import { createReporter } from '../report.js';
import { loadProgress } from '../progressHook.js';
import { createDebug } from '../debug.js';
import { wavePlan, pickKit, levelFor } from '../waves.js';

const DT = 1 / 30;
async function setup({ files = {}, progress, ai = {}, noAi = false } = {}) {
  const events = new Events(), log = [], ctx = { events, state: 'menu', errors: [], settings: { quality: 'high' }, params: new URLSearchParams() };
  for (const n of ['state', 'round:start', 'round:end', 'score', 'mode:start', 'mode:end', 'mode:phase', 'player:respawn']) events.on(n, (e) => log.push([n, e]));
  const at = (x, z) => ({ pos: new Vector3(x, 0, z), yaw: 0 });
  ctx.world = { spawns: { player: [at(0, 28), at(30, 28)], enemy: [at(-30, -20), at(0, -30), at(30, -20), at(38, 5), at(-38, 5)] }, raycast: () => ({}), nav: { findPath: (a) => (a.x === 38 ? [] : [a]) } };
  ctx.player = { pos: new Vector3(), alive: true, health: 100, armor: 50, respawn(s) { this.pos.copy(s.pos); this.alive = true; this.health = 100; events.emit('player:respawn', {}); },
    damage(n) { this.health -= n; events.emit('player:hurt', { amount: n }); if (this.health <= 0 && this.alive) { this.alive = false; events.emit('player:death', {}); } } };
  ctx.weapons = { slots: [{ stats: { reserve: 120 }, reserve: 10 }], grenades: { frag: 0 }, data: { GRENADES: { frag: { count: 2 } } } };
  ctx.ai = { enemies: [], disabled: noAi, levels: [], setDifficulty(n) { this.levels.push(n); }, clear() { for (const e of this.enemies) e.alive = false; this.enemies.length = 0; },
    spawn(p, o) { const e = { ...o, pos: p.pos.clone(), alive: true, maxHealth: 100, health: 100, mind: { alert: 'calm' }, damage(n, i) { this.alive = false; ctx.ai.enemies.splice(ctx.ai.enemies.indexOf(this), 1); events.emit('kill', { enemy: this, weapon: i.weapon, headshot: i.part === 'head' }); } }; this.enemies.push(e); return e; }, ...ai };
  const realError = console.error; console.error = () => {}; const report = createReporter(ctx), registry = await createRegistry(files, report), mode = (ctx.mode = createFlow(ctx, registry, report));
  ctx.debug = createDebug(ctx, mode); mode.progress = await loadProgress(progress, mode, ctx, report);
  const run = (seconds, each) => { for (let t = 0; t < seconds; t += DT) { mode.update(DT); each?.(); } };
  return { ctx, mode, log, run, events, done: () => { console.error = realError; }, names: () => log.map(([n]) => n) };
}
const tests = {
  'waves grow and stay in bounds'() {
    let before = 0;
    for (let n = 1; n <= 60; n++) { const p = wavePlan(n, 12); assert(p.total >= 5 && p.total <= 46 && p.active <= 12 && p.active >= 3 && p.interval > 0.3, JSON.stringify(p)); if (p.kind === 'normal') { assert(p.total >= before); before = p.total; } for (let i = 0; i < 20; i++) assert(p.kits[pickKit(p.kits, Math.random)] > 0); }
    assert.equal(levelFor('soldat', 1), 'soldat'); assert.equal(levelFor('soldat', 7), 'veteran'); assert.equal(levelFor('elite', 50), 'elite');
  },
  async 'a round starts, ends and leads to the next one'() {
    const g = await setup(); g.events.emit('ui:start', { mode: 'wellen' }); const { mode, ctx } = g;
    assert.equal(ctx.state, 'playing'); assert.equal(mode.hud.phase, 'prep'); assert(mode.spawnsEnemies);
    g.run(6.2); assert.equal(mode.hud.phase, 'wave'); const total = mode.hud.enemiesTotal; let most = 0, killed = 0;
    g.run(60, () => { most = Math.max(most, ctx.ai.enemies.length); assert(!ctx.ai.enemies.some((e) => e.pos.x === 38), 'spawn without a way out'); if (mode.hud.phase === 'wave' && Math.random() < 0.05) { const e = ctx.ai.enemies[0]; if (e) { e.damage(1, { weapon: 'falk7', part: 'head' }); killed++; } } if (mode.hud.round === 2) mode.hud.timer = 99; });
    assert.equal(killed, total); assert.equal(mode.hud.round, 2); assert.equal(mode.hud.phase, 'break'); assert(most <= wavePlan(1).active);
    assert.equal(mode.stats.kills, total); assert.equal(mode.score, total * 150 + 250 + 250); assert.equal(ctx.weapons.slots[0].reserve, 120); assert.equal(ctx.weapons.grenades.frag, 1);
    mode.hud.timer = 0; g.run(0.1); assert.equal(g.names().filter((n) => n === 'round:start').length, 2); g.done();
  },
  async 'lives, protection, game over, restart'() {
    const g = await setup(), { mode, ctx } = g; mode.start(); g.run(7); assert.equal(mode.hud.lives, 2);
    for (const left of [1, 0]) { ctx.player.damage(500); assert.equal(mode.hud.lives, left); assert(mode.hud.respawnIn > 0); g.run(4.2); assert(ctx.player.alive); ctx.player.damage(500); assert(ctx.player.alive, 'protected after respawn'); g.run(2.2); }
    ctx.player.damage(500); g.run(3); assert.equal(ctx.state, 'over'); assert.equal(mode.result.stats.deaths, 3); assert.equal(mode.result.roundsCleared, 0); assert(!mode.spawnsEnemies);
    const size = g.log.length; g.run(5); assert.equal(g.log.length, size, 'nothing happens after the end');
    g.events.emit('ui:start', { mode: 'wellen' }); assert.equal(ctx.state, 'playing'); assert.equal(mode.stats.deaths, 0); assert.equal(mode.result, null); assert.equal(ctx.ai.enemies.length, 0); g.done();
  },
  async 'pause stops the clock, quit cleans up'() {
    const g = await setup(), { mode, ctx } = g; mode.start(); g.run(1); const t = mode.match.time; g.events.emit('ui:pause', {}); assert.equal(ctx.state, 'paused'); g.run(5); assert.equal(mode.match.time, t); g.events.emit('ui:resume', {}); g.run(1); assert(mode.match.time > t);
    ctx.debug.pinned = true; const p = mode.match.time; g.run(1); assert.equal(mode.match.time, p); ctx.debug.pinned = false;
    g.run(8); g.events.emit('ui:quit', {}); assert.equal(ctx.state, 'menu'); assert.equal(mode.hud, null); assert.equal(ctx.ai.enemies.length, 0); g.events.emit('kill', {}); assert.equal(ctx.errors.length, 0); g.done();
  },
  async 'without enemies free roam starts'() { const g = await setup({ noAi: true }); g.mode.start(); assert.equal(g.mode.id, 'frei'); g.run(1); g.ctx.player.damage(500); g.run(3.2); assert(g.ctx.player.alive); assert(!g.mode.spawnsEnemies); g.done(); },
  async 'nobody can be placed: the match ends instead of hanging'() { const g = await setup({ ai: { spawn: () => { throw new Error('broken'); } } }); g.mode.start(); g.run(30); assert.equal(g.ctx.state, 'over'); assert.equal(g.ctx.errors.length, 1); g.done(); },
  async 'broken specialist files'() {
    let stopped = 0; const bad = { info: { id: 'tdm', name: 'T' }, create: () => ({ update() { throw new Error('x'); }, stop() { stopped++; } }) };
    const g = await setup({ files: { './tdm.js': async () => bad, './training.js': async () => { throw new Error('syntax'); } }, progress: async () => ({ create: () => ({ points() { throw new Error('p'); }, matchEnd(m, r) { r.xp = 5; } }) }) });
    assert.deepEqual(g.mode.list.map((m) => m.id), ['wellen', 'tdm']); g.mode.start('tdm'); assert.equal(g.ctx.state, 'playing'); g.run(1); assert.equal(g.ctx.state, 'menu'); assert.equal(stopped, 1);
    g.mode.start('training'); assert.equal(g.mode.id, 'wellen'); assert.equal(g.mode.match.addScore(100, 'kill'), 100); g.mode.match.finish({ won: true }); assert.equal(g.mode.result.xp, 5); assert.equal(g.mode.result.won, true); g.done();
  },
  async 'filterDamage and test switch'() {
    const own = { info: { id: 'training', name: 'T' }, create: () => ({ filterDamage: (n) => n / 2 }) }, g = await setup({ files: { './training.js': async () => own } }); g.mode.start('training'); g.ctx.player.damage(40); assert.equal(g.ctx.player.health, 80); g.ctx.debug.god = true; g.ctx.player.damage(40); assert.equal(g.ctx.player.health, 80); g.done();
  },
};
let failed = 0; for (const [name, fn] of Object.entries(tests)) { try { await fn(); console.log('ok  ', name); } catch (e) { failed++; console.log('FAIL', name, e.stack.split('\n').slice(0, 5).join('\n')); } } process.exitCode = failed ? 1 : 0;
