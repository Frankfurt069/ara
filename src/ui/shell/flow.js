import { h } from './dom.js';
// Start, pause, resume, quit and mouse capture. The mode system owns the game state and reacts to the ui:* events.
// While the mode system is only a stub (no handlesUi flag and no start function) the shell sets the state itself, so the game stays playable.
export function createFlow(ui, layer) {
  const { ctx } = ui, { events, input } = ctx; let last = null, wantLock = false, wasLocked = false, retry = 0;
  const prompt = h('button', { type: 'button', class: 'capture', hidden: true, onclick: () => input.lock() }, h('span', { class: 'capture__text' }, 'Klicken, um weiterzuspielen')); layer.append(prompt);
  const stub = () => !ctx.mode?.handlesUi && typeof ctx.mode?.start !== 'function', force = (state) => { if (ctx.mode?.set) ctx.mode.set(state); else { ctx.state = state; events.emit('state', { state }); } };
  const capture = () => { wantLock = true; input.lock(); clearTimeout(retry); // Browsers refuse a new capture for about a second after Esc.
    retry = setTimeout(() => { if (ctx.state !== 'playing' || input.locked || !wantLock) return; input.lock(); retry = setTimeout(() => { prompt.hidden = input.locked || ctx.state !== 'playing' || !wantLock; }, 300); }, 1300); };
  const flow = {
    /** opts: { loadout: [primary, secondary], attachments, mode } */
    start(opts = {}) { const l = ui.prefs.loadout; last = { loadout: [l.primary, l.secondary], attachments: l.attachments, mode: 'wellen', ...opts }; capture(); events.emit('ui:start', last); if (stub()) { const p = ctx.world?.spawns?.player?.[0]; if (p) ctx.player?.respawn?.(p); ctx.weapons?.setLoadout?.(last.loadout); force('playing'); } },
    restart() { flow.start(last ?? {}); },
    pause() { if (ctx.state !== 'playing') return; events.emit('ui:pause', {}); if (ctx.state === 'playing' && !ctx.mode?.handlesUi) force('paused'); },
    resume() { if (ctx.state !== 'paused') return; capture(); events.emit('ui:resume', {}); if (ctx.state === 'paused' && !ctx.mode?.handlesUi) force('playing'); },
    quit() { wantLock = false; events.emit('ui:quit', {}); if (ctx.state !== 'menu' && !ctx.mode?.handlesUi) force('menu'); },
    async fullscreen(on = !document.fullscreenElement) { try { if (on) { await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); await navigator.keyboard?.lock?.(['Escape']); } else await document.exitFullscreen(); } catch { ui.notice('Vollbild ist hier nicht möglich.', 'warn'); } },
    get last() { return last; } };
  events.on('state', ({ state }) => { if (state !== 'playing') { wantLock = false; prompt.hidden = true; input.unlock(); } });
  document.addEventListener('pointerlockchange', () => { const now = !!document.pointerLockElement; if (now) prompt.hidden = true; if (wasLocked && !now && ctx.state === 'playing') flow.pause(); wasLocked = now; });
  ctx.canvas?.addEventListener('mousedown', () => { if (ctx.state === 'playing' && !input.locked && !ui.router.current) capture(); });
  return flow;
}
