// node src/audio/voices/test/run.mjs   Who speaks when: the real wiring of parts/voices.js with a recorder instead of the audio engine, the clock moved by hand.
import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { Vector3 } from 'three'; import { Events } from '../../../core/events.js'; import voices from '../../parts/voices.js';
const manifest = JSON.parse(fs.readFileSync(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../../public/audio/voices.json'))).sounds;
const random = Math.random; let dice = 0; Math.random = () => dice; // 0: everything that may be said is said
function game({ mode = { hud: { phase: 'prep', enemiesLeft: 5, lives: 2, respawnIn: null, teams: null, timer: 5 } } } = {}) {
  const events = new Events(), said = []; let clock = 0, n = 0, stopped = [];
  const sounds = new Map(Object.entries(manifest).map(([id, e]) => [id, { layers: [{ files: (e.files ?? []).map(() => ({ buffer: { duration: 2 } })) }] }]));
  const audio = { ac: { get currentTime() { return clock; } }, sounds, has: (id) => sounds.has(id), pick: (...ids) => ids.find((i) => sounds.has(i)) ?? null, play(id, o) { assert(sounds.has(id), id); said.push({ id, t: clock, pos: o?.follow ?? o?.pos ?? null }); return ++n; }, stop: (t) => stopped.push(t), loop: () => ({ stop() {}, set() {} }) };
  const ctx = { events, state: 'playing', mode, player: { pos: new Vector3(), eye: new Vector3(0, 1.7, 0), health: 100, alive: true }, ai: { enemies: [] }, weapons: { ammo: 0, reserve: 90, current: { stats: { mag: 30, reload: {} } } } };
  const part = voices(audio, ctx), run = (s) => { for (let t = 0; t < s; t += 1 / 30) { clock += 1 / 30; part.update(1 / 30); } };
  const enemy = (id, x) => { const e = { id, pos: new Vector3(x, 0, 0), eye: new Vector3(x, 1.6, 0), alive: true }; ctx.ai.enemies.push(e); return e; };
  return { events, said, stopped, ctx, run, enemy, ids: () => said.map((s) => s.id), of: (re) => said.filter((s) => re.test(s.id)) };
}
const tests = {
  'every id that the wiring asks for exists'() {
    for (const k of ['hurt', 'hurt_heavy', 'death', 'effort', 'melee', 'land', 'recover', 'pant', 'breath']) assert(manifest['voice.player.' + k], k);
    for (const w of 'abc') for (const k of ['hurt', 'hurt_heavy', 'death', 'effort', 'choke', 'call.contact', 'call.update', 'call.lost', 'call.mandown', 'call.covering', 'call.flanking', 'call.inposition', 'call.pushing', 'call.shaken', 'call.smoke', 'call.flush', 'call.grenade', 'call.reload']) assert(manifest[`voice.enemy.${w}.${k}`], w + k);
    for (const k of ['reload', 'empty', 'last', 'frag', 'smoke', 'kill', 'hit']) assert(manifest['voice.player.call.' + k], k);
    for (const k of ['start', 'round', 'akkord', 'schwerlast', 'last', 'clear', 'flawless', 'respawn', 'lastlife', 'down', 'over', 'won', 'lost', 'ahead', 'behind', 'minute']) assert(manifest['voice.radio.' + k], k);
    for (const k of ['contact', 'update', 'mandown']) assert(manifest['voice.enemy.radio.' + k], k);
  },
  'a squad does not talk all at once'() {
    const g = game(), a = g.enemy(0, 10), b = g.enemy(1, 14), c = g.enemy(2, 18);
    for (const e of [a, b, c]) g.events.emit('enemy:callout', { enemy: e, pos: e.pos, kind: 'contact' }); assert.equal(g.of(/call/).length, 1);
    g.run(1); g.events.emit('enemy:callout', { enemy: b, pos: b.pos, kind: 'lost' }); assert.equal(g.of(/call/).length, 1, 'too early');
    g.run(1); g.events.emit('enemy:callout', { enemy: b, pos: b.pos, kind: 'flanking' }); assert.equal(g.of(/\.b\.call\.flanking/).length, 1);
  },
  'a report over the air comes from another man, close by'() {
    const g = game(), a = g.enemy(0, 40), b = g.enemy(1, 12); g.events.emit('enemy:callout', { enemy: a, pos: a.pos, kind: 'contact', radio: true }); const r = g.of(/enemy\.radio/); assert.equal(r.length, 1); assert.equal(r[0].pos, b.eye);
  },
  'pain and death cut a sentence off, the dead are quiet, far ones too'() {
    const g = game(), a = g.enemy(0, 10); g.events.emit('enemy:callout', { enemy: a, pos: a.pos, kind: 'contact' }); g.run(0.2); a.alive = false; g.events.emit('kill', { enemy: a, weapon: 'falk7' });
    assert.equal(g.stopped.length, 1); assert(g.of(/enemy\.a\.death/).length); g.run(3); g.events.emit('enemy:callout', { enemy: a, pos: a.pos, kind: 'mandown' }); assert.equal(g.of(/mandown/).length, 0);
    const far = g.enemy(3, 90); g.events.emit('enemy:callout', { enemy: far, pos: far.pos, kind: 'contact' }); assert.equal(g.of(/call\.contact/).length, 1);
  },
  'a shift: start, bell first, last man, end, no overlap on the air'() {
    const g = game(), hud = g.ctx.mode.hud; g.events.emit('mode:start', { mode: 'wellen' }); g.events.emit('player:respawn', {}); g.run(6); assert.deepEqual(g.of(/radio/).map((s) => s.id), ['voice.radio.start']);
    hud.phase = 'wave'; g.events.emit('round:start', { round: 1, kind: 'normal', enemies: 5 }); g.run(1.3); assert.equal(g.of(/radio\.round/).length, 0, 'the bell rings first'); g.run(3); assert.equal(g.of(/radio\.round/).length, 1);
    hud.enemiesLeft = 1; g.run(5); assert.equal(g.of(/radio\.last$/).length, 1); hud.phase = 'break'; g.events.emit('round:end', { round: 1, flawless: true }); g.run(8); assert.equal(g.of(/radio\.(clear|flawless)/).length, 2);
    g.events.emit('round:start', { round: 2, kind: 'schwerlast', enemies: 5 }); g.run(4); assert.equal(g.of(/radio\.schwerlast/).length, 1);
    const r = g.of(/voice\.radio/); for (let i = 1; i < r.length; i++) assert(r[i].t - r[i - 1].t > 2, `${r[i - 1].id} and ${r[i].id} overlap`);
  },
  'loss, replacement, end of duty'() {
    const g = game(), hud = g.ctx.mode.hud; g.events.emit('mode:start', { mode: 'wellen' }); g.run(5); hud.phase = 'wave'; hud.lives = 0; g.ctx.player.alive = false; g.events.emit('player:death', {}); hud.respawnIn = 4; g.run(4);
    assert.equal(g.of(/radio\.down/).length, 1); hud.respawnIn = null; g.ctx.player.alive = true; g.events.emit('player:respawn', {}); g.run(3); assert.equal(g.of(/radio\.lastlife/).length, 1);
    g.ctx.state = 'over'; g.events.emit('mode:end', { result: {} }); g.run(4); assert.equal(g.of(/radio\.over/).length, 1);
  },
  'a pause holds the line, the menu drops it'() {
    const g = game(); g.events.emit('mode:start', { mode: 'wellen' }); g.ctx.state = 'paused'; g.run(5); assert.equal(g.said.length, 0); g.ctx.state = 'playing'; g.run(2); assert.equal(g.said.length, 1);
    g.events.emit('round:start', { kind: 'normal' }); g.ctx.state = 'menu'; g.events.emit('state', { state: 'menu' }); g.run(1); g.ctx.state = 'playing'; g.run(5); assert.equal(g.said.length, 1);
  },
  'free roam has no control room'() { const g = game({ mode: { hud: { phase: '', lives: null, enemiesLeft: 0 } } }); g.events.emit('mode:start', { mode: 'frei' }); g.events.emit('player:death', {}); g.events.emit('player:respawn', {}); g.run(8); assert.equal(g.of(/radio/).length, 0); },
  'the player speaks only when somebody is near'() {
    const g = game(); g.events.emit('weapon:reload', { phase: 'start' }); g.run(1); assert.equal(g.of(/player\.call/).length, 0); g.enemy(0, 20); g.events.emit('weapon:reload', { phase: 'start' }); g.run(1); assert.equal(g.of(/player\.call\.empty/).length, 1);
    g.run(4); g.events.emit('grenade:throw', { kind: 'smoke' }); g.run(1); assert.equal(g.of(/player\.call\.smoke/).length, 1); g.run(4); g.ctx.weapons.reserve = 20; g.events.emit('weapon:reload', { phase: 'start' }); g.run(1); assert.equal(g.of(/player\.call\.last/).length, 1);
  },
};
let bad = 0; for (const [name, fn] of Object.entries(tests)) { dice = 0; try { fn(); console.log('ok  ', name); } catch (e) { bad++; console.log('FAIL', name, '\n    ', e.message.split('\n').slice(0, 6).join(' ')); } }
Math.random = random; process.exit(bad ? 1 : 0);
