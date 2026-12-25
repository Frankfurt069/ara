import './styles/index.css';
import { h } from './shell/dom.js';
import * as dom from './shell/dom.js';
import * as names from './shell/names.js';
import * as components from './shell/components.js';
import * as icons from './shell/icons.js';
import { createPrefs } from './shell/prefs.js';
import { createKeys } from './shell/keys.js';
import { createSound } from './shell/sound.js';
import { createRouter } from './shell/router.js';
import { createHud } from './shell/hud.js';
import { createFlow } from './shell/flow.js';
import { createStage } from './shell/stage.js';
import { createBackdrop } from './shell/backdrop.js';
import { moveFocus } from './shell/focus.js';
import { loadModule, MODULES } from './shell/modules.js';
import { registerFallbacks } from './fallback/index.js';

// ctx.ui. How to add a screen or a HUD widget: src/ui/README.md
export async function create(ctx) {
  const layers = { hud: h('div', { class: 'layer layer--hud' }), screens: h('div', { class: 'layer layer--screens' }), top: h('div', { class: 'layer layer--top' }) };
  const root = h('div', { class: 'ara', lang: 'de', 'data-hud': 'off' }, layers.hud, layers.screens, layers.top); ctx.uiRoot.replaceChildren(root);
  const notices = h('div', { class: 'notices', role: 'status' }); layers.top.append(notices);
  const ui = { ctx, root, layers, dom, names, components, icons, modules: {}, on: (name, fn) => ctx.events.on(name, fn),
    notice(text, kind = 'info', seconds = 4) { const el = h('div', { class: `notice notice--${kind}` }, text); notices.append(el); while (notices.children.length > 3) notices.firstChild.remove(); setTimeout(() => el.remove(), seconds * 1000); return el; } };
  ui.prefs = createPrefs(ctx); ui.keys = createKeys(ctx); ui.sound = createSound(ctx, root);
  ui.router = createRouter(ui, layers.screens); ui.hud = createHud(ui, layers.hud); ui.flow = createFlow(ui, layers.top); ui.stage = createStage(ui); ui.backdrop = createBackdrop(ui);
  ui.screen = ui.router.define; ui.widget = ui.hud.widget; ui.open = ui.router.open; ui.close = ui.router.close;
  ui.back = () => { if (ui.router.back()) { ui.sound('back'); return true; } if (ctx.state === 'paused') { ui.flow.resume(); return true; } return false; };
  if (ctx.params?.has('uigrid')) root.dataset.grid = '';

  // The loading screen stays until every system is ready and the first frame, with its shader compilation, is done.
  let ready = false, ticks = 0, released = false;
  const release = () => { released = true; ui.router.setState(ctx.state); const first = ctx.params?.get('ui'); if (first) ui.open(first); };
  ctx.events.on('load:progress', ({ name }) => { if (name === 'ready') ready = true; });
  ctx.events.on('state', ({ state }) => { if (released) ui.router.setState(state); });
  // "death" is an overlay over the running round; it closes on respawn or when the state changes.
  ctx.events.on('player:death', (info) => { if (released && ctx.state === 'playing') ui.open('death', info ?? {}); });
  ctx.events.on('player:respawn', () => ui.close('death'));
  addEventListener('keydown', (e) => {
    if (!released || e.defaultPrevented || ui.capturing) return;
    if (e.code === 'Escape' && !e.repeat) { if (!ui.router.current || ui.router.current === 'death') ui.flow.pause(); else if (ui.router.age > 250) ui.back(); }
    else if (ui.router.current && moveFocus(ui.router.el, e.code)) { e.preventDefault(); ui.sound('hover', { volume: 0.5 }); }
  });

  registerFallbacks(ui);
  await Promise.race([Promise.all([document.fonts.load('700 16px Archivo'), document.fonts.load('500 16px "Martian Mono"')]), new Promise((r) => setTimeout(r, 1500))]).catch(() => {});
  await loadModule(ui, 'loading'); ui.router.setState('loading');
  await Promise.all(MODULES.map((name) => loadModule(ui, name)));

  ui.update = (dt, t) => {
    dt = Math.max(0, dt); // the very first frame can carry a negative step
    if (!released) { if (ready && ++ticks > 1) release(); }
    ui.router.update(dt, t); ui.hud.update(dt, t); ui.backdrop.update(dt); ui.stage.update(dt);
    for (const m of Object.values(ui.modules)) if (m.update && !m.broken) { try { m.update(dt, t); } catch (e) { m.broken = true; console.error('[ui module]', e); } }
  };
  return ui;
}
