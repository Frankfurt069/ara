// One match: clock, timers, score, statistics, HUD values and helpers. A mode gets this object in create(match); see README.md.
import { trackStats } from './stats.js';
import { createSpawns } from './spawns.js';
import { createSquad } from './squad.js';
import { resupply } from './supply.js';

const PROTECTION = 2;

export function createMatch(ctx, { info, options, mode, report, finish }) {
  const { events } = ctx, timers = [], off = [];
  let protectedUntil = 0;
  const match = {
    ctx, info, options, over: false, closed: false, failed: false, time: 0, score: 0, stats: null,
    // The HUD reads this object every frame. Change the values, never replace the object. timer: seconds left, or null.
    hud: { mode: info.id, title: info.name, objective: '', hint: '', phase: '', timer: null, round: 0, roundName: '', roundKind: '', enemiesLeft: 0, enemiesTotal: 0, lives: null, respawnIn: null, teams: null, scoreLimit: null, score: 0 },

    get isProtected() { return !match.over && match.time < protectedUntil; },
    random: options.random ?? Math.random,
    finish,
    /** Listens until the match ends. */
    on(name, fn) { off.push(events.on(name, (e) => { if (!match.over) report.guard(`${info.id}:${name}`, () => fn(e)); })); },
    /** Runs fn once after some seconds of play; a pause does not count. Returns a function that cancels it. */
    after(seconds, fn) { const t = { at: match.time + seconds, fn }; timers.push(t); return () => { t.fn = null; }; },
    /** reason: kill headshot melee explosive round flawless ... progress.js may change the number. */
    addScore(base, reason, data) {
      const delta = Math.round(mode.progress ? mode.progress.points(reason, base, data) : base);
      if (!delta) return 0;
      match.score = Math.max(0, match.score + delta); match.hud.score = match.score;
      events.emit('score', { total: match.score, delta, reason }); return delta;
    },
    setPhase(phase, seconds = null) { match.hud.phase = phase; match.hud.timer = seconds; events.emit('mode:phase', { phase, seconds }); },
    /** Big message for the HUD. kind: info | good | warn */
    announce(title, text = '', kind = 'info', seconds = 3.5) {
      events.emit('mode:announce', { title, text, kind, seconds });
      if (!ctx.ui?.modules?.feed) ctx.ui?.notice?.(text ? `${title}. ${text}` : title, kind, seconds);
    },
    respawnPlayer({ first = false, protection = first ? 0 : PROTECTION, spawn } = {}) {
      const point = spawn ?? match.spawns.player(first);
      match.hud.respawnIn = null; protectedUntil = match.time + protection;
      if (ctx.player?.respawn) ctx.player.respawn(point);
      return point;
    },
    resupply: (share, extra) => resupply(ctx, share, extra),

    tick(dt) {
      match.time += dt; match.stats.time = match.time;
      const { hud } = match;
      if (hud.timer !== null) hud.timer = Math.max(0, hud.timer - dt);
      if (hud.respawnIn !== null) hud.respawnIn = Math.max(0, hud.respawnIn - dt);
      for (let i = timers.length - 1; i >= 0; i--) {
        const t = timers[i];
        if (t.fn && t.at > match.time) continue;
        timers.splice(i, 1); if (t.fn) report.guard(`${info.id} timer`, t.fn);
        if (match.over) return;
      }
      match.squad.sweep();
    },
    close() { match.closed = true; timers.length = 0; for (const stop of off) stop(); off.length = 0; },
  };
  match.spawns = createSpawns(ctx, () => match.random()); match.squad = createSquad(match, report);
  match.stats = trackStats(match);
  return match;
}
