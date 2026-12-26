// What surrounds the game on a phone: landscape hint, fullscreen where the browser has it, pause when the app is left.
import { isApple } from './detect.js';
const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); return e; };
export function createFrame(ctx) {
  const turn = el('div', 'turn'); turn.setAttribute('role', 'status'); turn.innerHTML = '<svg viewBox="0 0 96 96" aria-hidden="true"><path d="M34 10h28v60H34z"/><path class="turn__lying" d="M18 34h60v28H18z"/><path d="M70 12c8 3 13 9 15 17m0-10v10H75"/></svg>';
  turn.append(el('b', '', 'Dreh dein Handy quer'), el('span', '', 'ARA wird im Querformat gespielt.')); document.body.append(turn);
  const upright = () => innerHeight > innerWidth, look = () => { const on = upright(); turn.hidden = !on; if (on) ctx.ui?.flow?.pause?.(); }; look(); addEventListener('resize', look); addEventListener('orientationchange', () => setTimeout(look, 250));
  document.addEventListener('visibilitychange', () => { if (document.hidden) ctx.ui?.flow?.pause?.(); });
  // Android: the first tap that starts a match also asks for the whole screen in landscape. iPhones have no such function for pages.
  const whole = async () => { if (isApple || document.fullscreenElement || !document.documentElement.requestFullscreen) return; try { await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); await screen.orientation?.lock?.('landscape'); } catch { /* the browser said no, the game goes on */ } };
  ctx.events.on('ui:start', whole); ctx.events.on('ui:resume', whole);
  // Keeps the screen awake during a match.
  let lock = null; const wake = async (on) => { try { if (on) lock ??= await navigator.wakeLock?.request('screen'); else { await lock?.release(); lock = null; } } catch { lock = null; } };
  ctx.events.on('state', ({ state }) => wake(state === 'playing')); return { turn, whole };
}
