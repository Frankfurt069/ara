// Game state: menu -> playing <-> paused -> over. Starts and ends matches, reacts to the UI and passes every frame on to the active mode.
import { createMatch } from './match.js';
import { DEFAULT_MODE } from './registry.js';

export function createFlow(ctx, registry, report) {
  const { events } = ctx, { guard } = report;
  let match = null, rules = null, info = null, last = { id: DEFAULT_MODE, options: {} };

  const mode = {
    handlesUi: true, // tells the UI shell that this system owns the state
    list: registry.list, progress: null, result: null,
    get match() { return match; }, get info() { return info; }, get id() { return info?.id ?? null; }, get name() { return info?.name ?? ''; },
    /** Live values for the HUD; the object stays the same during a match, null before the first one. */
    get hud() { return match?.hud ?? null; },
    get round() { return match?.hud.round ?? 0; }, get score() { return match?.score ?? 0; }, get stats() { return match?.stats ?? null; },
    get spawnsEnemies() { return !!match && !match.over && info?.spawnsEnemies !== false; },

    /** Only changes the state. Use start, pause, resume and quit for the game itself. */
    set(state) { ctx.state = state; events.emit('state', { state }); },

    start(id = DEFAULT_MODE, options = {}) {
      stopMatch();
      let module = registry.get(id);
      const noEnemies = typeof ctx.ai?.spawn !== 'function' || ctx.ai.disabled;
      if (module.info.needsEnemies && noEnemies) module = registry.free(); // ?noai=1, or the AI system is missing
      last = { id, options }; info = module.info; mode.result = null;
      ctx.ai?.clear?.(); ctx.fx?.clear?.();
      match = createMatch(ctx, { info, options, mode, report, finish });
      rules = guard(`${info.id}.create`, () => module.create(match), null);
      if (ctx.state === 'menu' && ctx.debug) ctx.debug.pinned = false; // the menu camera
      match.respawnPlayer({ first: true });
      mode.set('playing');
      mode.progress?.matchStart(match);
      events.emit('mode:start', { mode: info.id, name: info.name, match });
      if (rules) call('start', options);
      if (!rules || match.failed) abort();
    },
    restart() { mode.start(last.id, last.options); },
    pause() { if (ctx.state === 'playing') mode.set('paused'); },
    resume() { if (ctx.state === 'paused') mode.set('playing'); },
    quit() { stopMatch(); match = null; info = null; ctx.ai?.clear?.(); if (ctx.state !== 'menu') mode.set('menu'); },

    update(dt) {
      if (ctx.state !== 'playing' || !match || match.over || ctx.debug?.pinned || !(dt > 0)) return;
      match.tick(dt);
      if (!match.over) call('update', dt);
      if (!match.over) mode.progress?.update(dt);
      if (match.failed && !match.over) abort();
    },
  };

  /** Calls a function of the active mode if it has one. A mode that throws is ended instead of leaving the player in a dead game. */
  function call(name, a, b) {
    if (typeof rules?.[name] !== 'function') return undefined;
    try { return rules[name](a, b); } catch (error) { report(`${info.id}.${name}`, error); if (match) match.failed = true; return undefined; }
  }
  function abort() {
    const broken = info?.id;
    ctx.ui?.notice?.('Dieser Modus wurde wegen eines Fehlers beendet.', 'warn'); mode.quit();
    if (last.id === broken) last = { id: DEFAULT_MODE, options: {} };
  }
  function stopMatch() { if (!match) return; if (!match.closed) { call('stop'); match.close(); } match.over = true; rules = null; }

  /** The mode ends the match: collects the result, lets progress.js add to it and shows the results screen. */
  function finish(data = {}) {
    if (!match || match.over) return;
    match.over = true;
    const { stats, hud } = match, result = {
      mode: info.id, name: info.name, won: null, title: 'Einsatz beendet', score: match.score, round: hud.round, time: match.time,
      stats: { ...stats, byWeapon: { ...stats.byWeapon }, accuracy: stats.shots ? stats.hits / stats.shots : 0 }, ...data };
    mode.progress?.matchEnd(match, result);
    mode.result = result; call('stop'); match.close();
    events.emit('mode:end', { result }); mode.set('over');
  }

  // One gate for damage to the player: test switch, protection after a respawn, and rules of the mode (own team, shooting range).
  if (typeof ctx.player?.damage === 'function') {
    const real = ctx.player.damage;
    ctx.player.damage = (amount, fromPos, hit) => {
      if (ctx.debug?.god || match?.isProtected) return;
      if (typeof rules?.filterDamage === 'function' && !match.over) { const n = call('filterDamage', amount, hit); if (Number.isFinite(n)) amount = n; }
      if (amount > 0) real.call(ctx.player, amount, fromPos, hit);
    };
  }

  events.on('ui:start', (e) => mode.start(e?.mode, e?.options));
  events.on('ui:pause', () => mode.pause()); events.on('ui:resume', () => mode.resume()); events.on('ui:quit', () => mode.quit());
  events.on('player:death', (e) => { if (match && !match.over) call('playerDied', e); });
  events.on('kill', (e) => { if (match && !match.over) call('killed', e); });
  globalThis.document?.addEventListener('visibilitychange', () => { if (document.hidden) mode.pause(); });
  return mode;
}
