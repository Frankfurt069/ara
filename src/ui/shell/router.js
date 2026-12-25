import { h } from './dom.js';
// Screens. The game state decides the base screen; menus open on top of it as a stack.
const BASE = { loading: 'loading', menu: 'menu', playing: null, paused: 'pause', over: 'results' };
const CLOSE_MS = 240;
export function createRouter(ui, layer) {
  const { ctx } = ui, defs = new Map(), fallbacks = new Map(), live = new Map(), listeners = new Set(); let base, stack = [], shown = null, openedAt = 0;
  const top = () => stack.at(-1) ?? (base ? { name: base } : null);
  const fail = (name, e) => { console.error(`[ui screen ${name}]`, e); ctx.errors?.push({ name: `ui/${name}`, message: String(e?.stack || e) }); };
  function mount(name) {
    if (live.has(name)) return live.get(name);
    const build = (def) => { const el = h('section', { class: 'screen', 'data-screen': name, tabindex: -1, hidden: true }); def.mount?.(el, ui); layer.append(el); return { el, def, timer: 0 }; };
    let entry = null, own = defs.get(name); const spare = fallbacks.get(name) ?? fallbacks.get('*');
    if (own) try { entry = build(own); } catch (e) { fail(name, e); }
    entry ??= build({ ...spare, mount: (el) => spare?.mount?.(el, ui, name) }); live.set(name, entry); return entry;
  }
  function hide(cur) { const { el, def } = cur.entry; try { def.leave?.(); } catch (e) { fail(cur.name, e); } el.classList.remove('is-open'); el.inert = true; clearTimeout(cur.entry.timer); cur.entry.timer = setTimeout(() => { el.hidden = true; }, CLOSE_MS); }
  function render() {
    const want = top(); if (want?.name === shown?.name && want?.params === shown?.params) return;
    if (shown && shown.name !== want?.name) hide(shown);
    const from = shown?.name ?? null; shown = null;
    if (want) {
      const entry = mount(want.name), { el, def } = entry; clearTimeout(entry.timer); el.hidden = false; el.inert = false; shown = { ...want, entry }; openedAt = performance.now();
      try { def.enter?.(want.params ?? {}, from); } catch (e) { fail(want.name, e); }
      requestAnimationFrame(() => { if (shown?.entry === entry) el.classList.add('is-open'); }); if (!def.overlay) el.focus({ preventScroll: true });
    }
    // A screen may keep the HUD with overlay: true (death screen); every other screen hides it.
    ui.root.dataset.hud = !shown && ctx.state === 'playing' ? 'on' : shown?.entry.def.overlay ? 'dim' : 'off'; ui.root.dataset.screen = shown?.name ?? '';
    for (const fn of listeners) try { fn(shown?.name ?? null, from); } catch (e) { fail('listener', e); }
  }
  const router = {
    define(name, def) { defs.set(name, def); const old = live.get(name); if (old) { const was = shown?.name === name; if (was) { hide(shown); shown = null; } clearTimeout(old.timer); old.el.remove(); live.delete(name); if (was) render(); } },
    fallback(name, def) { fallbacks.set(name, def); },
    setState(state) { base = state in BASE ? BASE[state] : base; stack = []; render(); },
    open(name, params) { if (top()?.name !== name) stack.push({ name, params }); else if (stack.length) stack[stack.length - 1] = { name, params }; render(); },
    close(name) { const n = stack.length; stack = stack.filter((x) => x.name !== name); if (stack.length !== n) render(); },
    /** Returns true when something was closed or the screen handled it. */
    back() { try { if (shown?.entry.def.back?.()) return true; } catch (e) { fail(shown.name, e); } if (!stack.length) return false; stack.pop(); render(); return true; },
    has: (name) => defs.has(name) || fallbacks.has(name), onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    get current() { return shown?.name ?? null; }, get base() { return base; }, get depth() { return stack.length; }, get el() { return shown?.entry.el ?? null; }, get age() { return performance.now() - openedAt; },
    update(dt, t) { const f = shown?.entry; if (!f?.def.update || f.broken) return; try { f.def.update(dt, t); } catch (e) { f.broken = true; fail(shown.name, e); } },
  };
  return router;
}
