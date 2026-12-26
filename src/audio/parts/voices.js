// Effort, pain and breath, for the player (flat) and for enemies (positioned). Files and ids: tools/audio/voices.py.
// Everybody has one mouth: a stronger sound cuts a weaker one off, a weaker one waits. Each enemy keeps one of three voices (a, b, c) and his own pitch for life.
import { createSpeech } from '../voices/speech.js';
const WEAK = 1, PUSH = 2, PAIN = 3, AGONY = 4, DEATH = 5; // what may cut off what
const LOW = 35, WELL = 55, HEAVY = 34, PUFFED = 5.5; // health, health, damage, seconds of sprint

export default (audio, ctx) => {
  const { events } = ctx, now = () => audio.ac.currentTime, chance = (p) => Math.random() < p;
  const id = (...names) => audio.pick(...names) ?? null, own = (n, ...or) => id(`voice.player.${n}`, ...or.map((o) => `voice.player.${o}`));
  const ME = { hurt: own('hurt'), heavy: own('hurt_heavy', 'hurt'), effort: own('effort'), melee: own('melee', 'effort'), land: own('land', 'effort'), death: own('death'), recover: own('recover'), pant: own('pant'), breath: own('breath') };
  const THEM = ['a', 'b', 'c'].map((w) => { const f = (n, m = n) => id(`voice.enemy.${w}.${n}`, `voice.enemy.${n}`, `voice.enemy.${w}.${m}`, `voice.enemy.${m}`); return { letter: w, hurt: f('hurt'), heavy: f('hurt_heavy', 'hurt'), death: f('death'), effort: f('effort'), choke: f('choke', 'death') }; });

  // ---------- one mouth ----------
  const mouth = () => ({ token: 0, rank: 0, until: 0 }), opts = { volume: 1, rate: 1, pos: null, follow: null, key: null }, loud = { volume: 1 };
  function say(m, name, rank, busy) { // busy: seconds in which nothing weaker or equal is said
    if (!name) return false; const t = now();
    if (t < m.until && rank <= m.rank) return false;
    if (m.token) audio.stop(m.token, 0.05);
    m.token = audio.play(name, opts); m.rank = rank; m.until = t + busy; return !!m.token;
  }

  // ---------- the player ----------
  const mine = mouth(); let breath = null, worst = 100, run = 0, dip = 0, level = 1;
  function me(name, rank, busy, volume = 1) { opts.pos = opts.follow = opts.key = null; opts.volume = volume; opts.rate = 1; const said = say(mine, name, rank, busy); if (said) dip = busy + 0.15; return said; }
  events.on('player:hurt', (e) => {
    const p = ctx.player, n = e?.amount ?? 10; if (p && !(p.health > 0)) return; // the death cry follows
    if (e?.absorbed && e.absorbed >= n * 0.9 && !e.broke && !chance(0.4)) return; // the plate took it
    if (n >= HEAVY || e?.kind === 'blast') me(ME.heavy, AGONY, 0.75); else me(ME.hurt, PAIN, 0.42, Math.min(1, 0.6 + n / 60));
  });
  events.on('player:death', () => { hush(0.15); me(ME.death, DEATH, 3); });
  events.on('player:respawn', () => { if (mine.token) audio.stop(mine.token, 0.2); mine.token = mine.until = mine.rank = 0; run = 0; worst = 100; });
  events.on('player:jump', (e) => { if (!e?.mantle && !e?.kind && chance(0.4)) me(ME.effort, WEAK, 0.4, 0.8); });
  events.on('player:mantle', (e) => { if ((e?.height ?? 1) > 0.7) me(ME.effort, PUSH, 0.5, 1.25); });
  events.on('player:slide', () => { if (chance(0.35)) me(ME.effort, WEAK, 0.4, 0.8); });
  events.on('player:land', (e) => { const v = e?.speed ?? 0; if (v > 7) me(ME.land, PUSH, 0.4, Math.min(1.3, 0.35 + v / 14)); }); // a jump on the flat lands with about 5.6 m/s
  events.on('weapon:melee', () => { if (chance(0.7)) me(ME.melee, PUSH, 0.4); });
  function hush(fade) { if (breath) breath.stop(fade); breath = null; }

  // ---------- enemies ----------
  const people = new WeakMap(); let next = 0;
  function person(e) {
    let p = people.get(e); if (p) return p;
    const n = Number.isInteger(e.id) ? e.id : next++; p = { ...mouth(), voice: THEM[n % 3], rate: 0.95 + 0.1 * ((n * 0.618) % 1) }; people.set(e, p); return p;
  }
  const nobody = mouth(); nobody.voice = THEM[0]; nobody.rate = 1;
  function they(e, name, rank, busy, volume = 1) { // e: the event
    const who = e?.enemy, p = who ? person(who) : nobody, live = who?.eye ?? who?.pos ?? who?.root?.position ?? null, at = live ?? e?.point ?? e?.pos; if (!at) return false;
    opts.follow = live; opts.pos = live ? null : at; opts.key = who ?? null; opts.volume = volume; opts.rate = p.rate; const id = p.voice[name] ?? `voice.enemy.${p.voice.letter}.${name}`, said = audio.has(id) && say(p, id, rank, busy); opts.key = opts.follow = opts.pos = null; return !!said;
  }
  events.on('hit', (e) => { if (e?.killed) return; const heavy = (e?.damage ?? 0) >= HEAVY || e?.part === 'head'; if (heavy) they(e, 'heavy', AGONY, 0.8); else if (chance(0.8)) they(e, 'hurt', PAIN, 0.5); });
  events.on('kill', (e) => { if (!e?.enemy && !e?.point) return; if (e.headshot) they(e, 'choke', DEATH, 9); else they(e, 'death', DEATH, 9); });
  events.on('enemy:throw', (e) => they(e, 'effort', PUSH, 0.5));
  events.on('enemy:evade', (e) => { if (chance(0.45)) they(e, 'effort', WEAK, 0.5, 0.8); });

  const speech = createSpeech({ audio, ctx, they, me }); // sentences: enemies, player, control room

  return { speech, update(dt) {
    speech.update(dt); const p = ctx.player, playing = ctx.state === 'playing' && !!p?.alive; if (!(dt > 0)) return;
    if (!playing) { if (breath && ctx.state !== 'paused') hush(0.5); return; }
    worst = Math.min(worst, p.health);
    // laboured breathing below LOW, quieter as he gets better, silent while he cries out
    if (p.health < LOW && !breath && ME.breath) { breath = audio.loop(ME.breath, { fadeIn: 0.6, volume: 0.01 }); level = 0.01; }
    if (breath) {
      dip = Math.max(0, dip - dt); const want = dip > 0 ? 0 : Math.min(1, 0.45 + (WELL - p.health) / WELL), k = Math.min(1, dt * (dip > 0 ? 30 : 5)), was = level; level += (want - level) * k;
      if (Math.abs(level - was) > 0.002) { loud.volume = Math.max(0.001, level); breath.set(loud); }
      if (p.health >= WELL) { hush(1); if (worst < LOW) me(ME.recover, WEAK, 1.5); worst = 100; }
    } else if (p.health >= 95) worst = 100;
    // a long sprint is heard when it ends
    if (p.sprinting) run += dt; else { if (run > PUFFED && !breath) me(ME.pant, WEAK, 1.6, Math.min(1, run / 10)); run = run > PUFFED ? 0 : Math.max(0, run - dt * 2); }
  } };
};
