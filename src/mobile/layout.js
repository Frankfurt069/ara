// Where the buttons are and how large. The places in mobile.css fit a thumb on a picture 390 points high; other phones scale them, the player can move every button.
// Stored in settings.phone.layout: { fire: { x, y, s } } with x, y = centre from the lower right (or left) corner and s = size, both before scaling.
const LEFT = new Set(['fire2', 'plate']), FIXED = new Set(['pause']);
const TITLE = { fire: 'Schießen', fire2: 'Schießen links', ads: 'Zielen', reload: 'Nachladen', jump: 'Springen', crouch: 'Ducken', frag: 'Splittergranate', smoke: 'Rauchgranate', swap: 'Waffe wechseln', melee: 'Nahkampf', plate: 'Weste flicken' };
export function createLayout(ctx, pad, buttons) {
  const { settings } = ctx, p = () => settings.phone; let bar = null, title = null, drag = null, chosen = null, home = null, done = null;
  const factor = () => Math.min(1.25, Math.max(0.78, Math.min(innerHeight / 390, innerWidth / 760))) * (p().size ?? 1);
  function apply() {
    const s = pad.style, k = factor().toFixed(3); s.setProperty('--k', k); document.documentElement.style.setProperty('--thumb', k); /* the HUD keeps clear of the buttons */ s.setProperty('--dim', p().alpha ?? 0.85); pad.classList.toggle('no-left', p().fireLeft === false);
    for (const [n, b] of Object.entries(buttons)) { const own = p().layout?.[n]; for (const [k, v] of [['--x', own?.x], ['--y', own?.y], ['--s', own?.s]]) if (Number.isFinite(v)) b.style.setProperty(k, `${v}px`); else b.style.removeProperty(k); }
  }
  /** Centre and size of a button as they are stored. */
  function read(n) { const b = buttons[n], r = b.getBoundingClientRect(), k = factor(), c = getComputedStyle(pad), side = parseFloat(c.getPropertyValue(LEFT.has(n) ? 'padding-left' : 'padding-right')) || 0, foot = parseFloat(c.paddingBottom) || 0; const x = r.left + r.width / 2, y = r.top + r.height / 2; return { x: ((LEFT.has(n) ? x : innerWidth - x) - side) / k, y: (innerHeight - y - foot) / k, s: r.width / k }; }
  function choose(n) { chosen = n; for (const [m, b] of Object.entries(buttons)) b.classList.toggle('is-lit', m === n); title.textContent = n ? TITLE[n] : 'Zieh die Tasten dorthin, wo deine Daumen liegen.'; for (const b of bar.querySelectorAll('[data-size]')) b.hidden = !n; }
  function store(n, v) { const r = (x) => Math.round(x); (p().layout ??= {})[n] = { x: r(v.x), y: r(v.y), s: r(v.s) }; apply(); }
  function size(by) { if (!chosen) return; const v = read(chosen); v.s = Math.min(130, Math.max(36, v.s + by)); store(chosen, v); }
  const on = {
    pointerdown(e) { if (!done) return; e.stopImmediatePropagation(); const n = e.target.closest?.('[data-touch]')?.dataset.touch; if (!n || FIXED.has(n)) { choose(null); return; } choose(n); drag = { id: e.pointerId, n, at: read(n), x: e.clientX, y: e.clientY }; try { pad.setPointerCapture(e.pointerId); } catch { /* finger is gone */ } },
    pointermove(e) { if (!done) return; e.stopImmediatePropagation(); if (drag?.id !== e.pointerId) return; const k = factor(), { n, at } = drag, half = at.s / 2, dx = (e.clientX - drag.x) / k * (LEFT.has(n) ? 1 : -1), dy = (drag.y - e.clientY) / k; store(n, { s: at.s, x: Math.min(innerWidth / k - half, Math.max(half, at.x + dx)), y: Math.min(innerHeight / k - half, Math.max(half, at.y + dy)) }); },
    pointerup(e) { if (!done) return; e.stopImmediatePropagation(); if (drag?.id === e.pointerId) drag = null; },
  }; on.pointercancel = on.pointerup;
  for (const [n, f] of Object.entries(on)) pad.addEventListener(n, f, true);
  function edit(finished) {
    if (done) return; done = finished ?? (() => {}); home = { parent: pad.parentNode, next: pad.nextSibling, hidden: pad.hidden };
    const make = (text, fn, cls = 'btn btn--plain') => { const b = document.createElement('button'); b.type = 'button'; b.className = cls; b.textContent = text; b.onclick = fn; return b; }; bar = document.createElement('div'); bar.className = 'touch__bar'; title = document.createElement('p');
    const less = make('Kleiner', () => size(-6)), more = make('Größer', () => size(6)); less.dataset.size = more.dataset.size = ''; bar.append(title, less, more, make('Standard', () => { p().layout = {}; apply(); choose(null); }), make('Fertig', close, 'btn'));
    ctx.ui.layers.top.append(pad, bar); /* the bar stands beside the pad: the pad swallows every tap */ pad.classList.add('is-edit'); pad.hidden = false; buttons.plate.hidden = false; choose(null);
  }
  function close() { if (!done) return; const f = done; done = null; drag = null; choose(null); bar.remove(); pad.classList.remove('is-edit'); pad.hidden = home.hidden; home.parent.insertBefore(pad, home.next); ctx.ui.prefs.commit(() => {}); f(); }
  addEventListener('resize', apply); ctx.events.on('settings:changed', apply); apply();
  return { apply, edit, close, get editing() { return !!done; } };
}
