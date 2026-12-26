// What surrounds the game on a phone: landscape hint, fullscreen where the browser has it, the back gesture, pause when the app is left, the tip about the home screen.
import { isApple } from './detect.js';
const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); return e; };
const memory = { get(k) { try { return localStorage.getItem(k); } catch { return '1'; } }, set(k) { try { localStorage.setItem(k, '1'); } catch { /* blocked: then no tip is shown at all */ } } };
export function createFrame(ctx) {
  const { events } = ctx, pause = () => ctx.ui?.flow?.pause?.();
  const turn = el('div', 'turn'); turn.setAttribute('role', 'status'); turn.innerHTML = '<svg viewBox="0 0 96 96" aria-hidden="true"><path d="M34 10h28v60H34z"/><path class="turn__lying" d="M18 34h60v28H18z"/><path d="M70 12c8 3 13 9 15 17m0-10v10H75"/></svg>';
  turn.append(el('b', '', 'Dreh dein Gerät quer'), el('span', '', 'ARA wird im Querformat gespielt.')); document.body.append(turn);
  const look = () => { const on = innerHeight > innerWidth; turn.hidden = !on; if (on) pause(); }; look(); addEventListener('resize', look);
  // Safari reports the old size for a moment after turning, and again when its bars move. Asking later costs nothing.
  let w = innerWidth, h = innerHeight; const again = () => { if (scrollX || scrollY) scrollTo(0, 0); if (w === innerWidth && h === innerHeight) return; w = innerWidth; h = innerHeight; dispatchEvent(new Event('resize')); };
  addEventListener('resize', () => { w = innerWidth; h = innerHeight; }); const later = () => { for (const t of [120, 400, 1000]) setTimeout(again, t); }; addEventListener('orientationchange', later); addEventListener('pageshow', later); globalThis.visualViewport?.addEventListener('resize', later);
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); else later(); }); addEventListener('pagehide', pause);

  // Android: the first tap that starts a match also asks for the whole screen in landscape. iPhones have no such function for pages, there the home screen does it.
  const alone = navigator.standalone === true || ['fullscreen', 'standalone'].some((m) => matchMedia(`(display-mode: ${m})`).matches);
  const whole = async () => { if (isApple || !document.documentElement.requestFullscreen) return; try { if (!document.fullscreenElement && !matchMedia('(display-mode: fullscreen)').matches) await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); await screen.orientation?.lock?.('landscape'); } catch { /* the browser said no, the game goes on */ } };
  events.on('ui:start', whole); events.on('ui:resume', whole); document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) pause(); });

  // The back button or back gesture pauses the match instead of leaving the page.
  let guard = false; events.on('state', ({ state }) => { if (state === 'playing' && !guard) try { history.pushState({ ara: 'match' }, ''); guard = true; } catch { /* not allowed in this window */ } });
  addEventListener('popstate', () => { guard = false; if (ctx.state === 'playing') pause(); else if (ctx.ui?.router?.current && ctx.ui.router.current !== 'menu') ctx.ui.back?.(); });

  if (isApple && !alone && !/iPad|Macintosh/.test(navigator.userAgent) && !memory.get('ara.phone.tip')) {
    const off = events.on('state', ({ state }) => { if (state !== 'menu') return; setTimeout(show, 1500); off?.(); });
    const show = () => { if (ctx.state !== 'menu') return; const ok = el('button', 'btn', 'Verstanden'); ok.type = 'button'; const tip = el('div', 'tip', el('b', '', 'ARA im ganzen Bild'), el('span', '', 'Tippe in Safari auf „Teilen“ und dann auf „Zum Home-Bildschirm“. Von dort startet ARA ohne Leisten.'), ok); tip.setAttribute('role', 'status'); ok.onclick = () => { memory.set('ara.phone.tip'); tip.remove(); }; (ctx.ui?.layers?.top ?? document.body).append(tip); events.on('state', () => tip.remove()); };
  }

  // Keeps the screen awake during a match. The system lets go of the lock whenever the page is hidden.
  let lock = null; const wake = async (on) => { try { if (on) { if (!lock || lock.released) lock = await navigator.wakeLock?.request('screen'); } else { await lock?.release(); lock = null; } } catch { lock = null; } };
  events.on('state', ({ state }) => wake(state === 'playing')); return { turn, whole, alone };
}
