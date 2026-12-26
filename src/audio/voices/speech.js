// Everything that is spoken: soldiers calling to each other, the crackle of their sets, the player's own words and the control room.
// Files, texts and ids: tools/audio/callouts.py. parts/voices.js owns the mouths and hands in `they` and `me`, so a cry of pain cuts a sentence off.
// Modes need nothing: the control room follows the events of the match. A mode can also ask for a line by itself:
//   ctx.events.emit('radio:say', { id: 'ahead', urgent: false })   ids: start round akkord schwerlast last clear flawless respawn lastlife down over won lost ahead behind minute
const CALL = 1.5, SHOUT = 1.8; // ranks between a weak groan (1) and an effort (2)
const FAR = 55, ORDER = { contact: 3, mandown: 3, grenade: 3, flush: 3, smoke: 2, pushing: 2, shaken: 2, flanking: 2, covering: 2, reload: 1, update: 1, lost: 1, inposition: 1 };
const HOLD = 1.4, AGAIN = { contact: 2.5, mandown: 5, grenade: 3, update: 9, lost: 9, inposition: 8, reload: 5 }; // seconds of quiet after any call; the same content again

export function createSpeech({ audio, ctx, they, me }) {
  const { events } = ctx, now = () => audio.ac.currentTime, chance = (p) => Math.random() < p;
  const playing = () => ctx.state === 'playing' && ctx.player?.alive !== false;
  const later = []; // waiting lines on the clock of the game, so that a pause holds them too
  let time = 0; const after = (s, fn) => { later.push({ at: time + s, fn }); };

  // ---------- enemies ----------
  const last = {}; let quietUntil = 0, lastWeight = 0;
  function call(e, kind) {
    const weight = ORDER[kind], who = e?.enemy, at = who?.pos ?? e?.pos, eye = ctx.player?.eye ?? ctx.player?.pos; if (!weight || !at || !eye || !playing()) return false;
    if (who && who.alive === false) return false;
    if (at.distanceToSquared(eye) > FAR * FAR) return false;
    if (time < quietUntil && weight <= lastWeight) return false;
    if (time - (last[kind] ?? -99) < (AGAIN[kind] ?? 6)) return false;
    if (!they(e, 'call.' + kind, weight > 2 ? SHOUT : CALL, 1.1)) return false;
    last[kind] = time; lastWeight = weight; quietUntil = time + HOLD; return true;
  }
  /** A report over the air comes out of the set of another soldier, the one closest to the player. */
  const set = { pos: null, volume: 1, rate: 1 };
  function crackle(e, kind) {
    const id = `voice.enemy.radio.${kind}`, eye = ctx.player?.eye; if (!eye || !playing() || !audio.has(id)) return;
    let best = null, d = 24 * 24;
    for (const o of ctx.ai?.enemies ?? []) if (o !== e.enemy && o.alive !== false) { const n = o.pos.distanceToSquared(eye); if (n < d) { d = n; best = o; } }
    if (best) { set.pos = best.eye ?? best.pos; audio.play(id, set); set.pos = null; }
  }
  events.on('enemy:callout', (e) => { if (e?.radio) crackle(e, e.kind); else if (e?.kind !== 'update' || chance(0.6)) call(e, e.kind); });
  events.on('enemy:reload', (e) => { if (chance(0.45)) call(e, 'reload'); });
  events.on('enemy:evade', (e) => call(e, 'grenade'));
  events.on('enemy:throw', (e) => { if (e?.kind !== 'smoke') call(e, 'flush'); });

  // ---------- the player ----------
  const own = {}; let talked = -99;
  function mine(kind, every, delay = 0) {
    if (!audio.has(`voice.player.call.${kind}`) || time - (own[kind] ?? -99) < every || time - talked < 3 || radio.speaking) return;
    own[kind] = talked = time; const go = () => { if (playing() && !radio.speaking) me(`voice.player.call.${kind}`, CALL, 1); }; if (delay) after(delay, go); else go();
  }
  const near = (m) => { const p = ctx.player?.pos; if (p) for (const o of ctx.ai?.enemies ?? []) if (o.alive !== false && o.pos.distanceToSquared(p) < m * m) return true; return false; };
  events.on('weapon:reload', (e) => {
    if (String(e?.phase).toLowerCase() !== 'start' || !near(45)) return; const w = ctx.weapons, left = w?.reserve ?? 99, stats = w?.current?.stats, size = stats?.mag ?? 30;
    if (left > 0 && left <= size && !stats?.reload?.shells) mine('last', 40, 0.25); else if ((w?.ammo ?? 1) === 0 && chance(0.4)) mine('empty', 25, 0.15); else if (chance(0.4)) mine('reload', 14, 0.2);
  });
  events.on('grenade:throw', (e) => mine(e?.kind === 'smoke' ? 'smoke' : 'frag', 6, 0.12));
  events.on('kill', (e) => { if (e?.enemy && e.weapon !== 'debug' && chance(e.headshot ? 0.3 : 0.14)) mine('kill', 22, 0.7); });
  events.on('player:hurt', (e) => { const p = ctx.player; if (p?.health > 0 && p.health < 45 && (e?.amount ?? 0) >= 12 && chance(0.35)) mine('hit', 45, 0.9); });

  // ---------- control room ----------
  const queue = [], radio = { token: 0, until: 0, id: '', get speaking() { return time < radio.until; } };
  const length = (id) => { let s = 0; for (const l of audio.sounds.get(id)?.layers ?? []) for (const f of l.files) s = Math.max(s, f.buffer?.duration ?? 0); return s || 2.6; };
  /** life: seconds a line may wait before it is old news. */
  function say(id, { delay = 0, urgent = false, life = 5 } = {}) {
    id = `voice.radio.${id}`; if (!audio.has(id)) return; if (urgent) { queue.length = 0; if (radio.speaking) { audio.stop(radio.token, 0.08); radio.until = time + 0.15; } }
    if (queue.length < 3 && !queue.some((q) => q.id === id)) queue.push({ id, at: time + delay, old: time + delay + life });
  }
  const FLAT = { volume: 1 }; let started = 0, few = false, over = false, minute = false;
  const reset = () => { started = time; if (radio.token) audio.stop(radio.token, 0.15); queue.length = later.length = 0; radio.until = 0; few = over = minute = false; for (const k in last) last[k] = -99; for (const k in own) own[k] = -99; quietUntil = 0; talked = -99; };
  events.on('mode:start', (e) => { reset(); if (e?.mode !== 'frei') say('start', { delay: 1.2, life: 3 }); });
  events.on('radio:say', (e) => { if (e?.id) say(e.id, e); });
  events.on('round:start', (e) => { few = false; if ((e?.enemies ?? 9) < 3) few = true; const special = e?.kind && e.kind !== 'normal' && audio.has(`voice.radio.${e.kind}`); say(special ? e.kind : 'round', { delay: 1.5, urgent: true }); }); // after the bell
  events.on('round:end', (e) => { say('clear', { delay: 1.4, urgent: true }); if (e?.flawless) say('flawless', { delay: 1.6, life: 8 }); });
  events.on('player:death', () => { const lives = ctx.mode?.hud?.lives; if (typeof lives === 'number') after(0, () => { if ((ctx.mode?.hud?.respawnIn ?? null) !== null) say('down', { delay: 0.8, urgent: true, life: 2 }); }); });
  events.on('player:respawn', () => { const hud = ctx.mode?.hud; if (ctx.state === 'playing' && hud && time - started > 3 && typeof hud.lives === 'number' && hud.phase) after(0.05, () => say(hud.lives === 0 ? 'lastlife' : 'respawn', { delay: 0.5, urgent: true, life: 3 })); });
  events.on('mode:end', (e) => { if (over) return; over = true; const r = e?.result; later.length = 0; say(r?.won === true ? 'won' : r?.won === false ? 'lost' : 'over', { delay: 1.8, urgent: true, life: 6 }); });
  events.on('state', (e) => { if (e?.state === 'menu') reset(); });

  return {
    say, call, radio,
    update(dt) {
      if (ctx.state !== 'playing' && ctx.state !== 'over') return; time += dt;
      for (let i = later.length - 1; i >= 0; i--) if (time >= later[i].at) later.splice(i, 1)[0].fn();
      const hud = ctx.mode?.hud;
      if (ctx.state === 'playing' && hud) {
        if (!few && hud.phase === 'wave' && hud.enemiesLeft === 1) { few = true; say('last', { delay: 0.9 }); }
        if (!minute && hud.teams && hud.timer !== null && hud.timer < 60 && hud.timer > 50) { minute = true; say('minute'); }
      }
      if (radio.speaking) return;
      for (let i = 0; i < queue.length; i++) {
        const q = queue[i]; if (time < q.at) continue; queue.splice(i--, 1); if (time > q.old) continue;
        radio.token = audio.play(q.id, FLAT); if (radio.token) { radio.id = q.id; radio.until = time + length(q.id) + 0.25; talked = Math.max(talked, time - 2); } break;
      }
    },
  };
}
