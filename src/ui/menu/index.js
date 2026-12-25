import './style.css';
import { createScene } from './scene.js';
import { registerSources } from './sources.js';
// Main menu: navigation on the salt slab, the soldier with the chosen weapon next to it, the current loadout under him.
// ui.modules.menu = { scene } ; settings.menu = { mode, best: { <mode>: { score, round, time } } }
export function create(ui) {
  const { ctx } = ui, { h } = ui.dom, { weaponName, weaponKind, number, clock } = ui.names, { icon, wordmark, addIcons } = ui.icons, scene = createScene(ui);
  addIcons({ shrink: 'M9 3v6H3M21 9h-6V3M3 15h6v6M15 21v-6h6' });
  const store = () => (ctx.settings.menu ??= { mode: null, best: {} });
  const modes = () => (ctx.mode?.list?.length ? ctx.mode.list : Object.entries(ui.names.MODES).map(([id, m]) => ({ id, ...m }))), chosen = () => modes().find((m) => m.id === store().mode) ?? modes()[0];
  registerSources(ui);

  const item = (label, onclick, props = {}) => h('button', { type: 'button', class: 'nav__item', 'data-sfx': 'click', onclick, ...props }, label);
  let el, home, picker, start, modeName, modeText, best, change, full, kit, slab, view = 'home';
  const line = () => { const m = chosen(), b = store().best?.[m?.id]; modeName.textContent = m?.name ?? ''; modeText.textContent = m?.text ?? ''; change.hidden = modes().length < 2;
    best.hidden = !b; if (b) best.replaceChildren(h('span', {}, 'Bestleistung'), h('b', { class: 'num' }, `${number(b.score)} Punkte`), b.round ? h('span', {}, `Schicht ${b.round}`) : h('span', {}, clock(b.time))); };
  const weapons = () => { const l = ui.prefs.loadout; kit.replaceChildren(...[l.primary, l.secondary].map((id, i) => h('span', { class: `kit__gun${i ? '' : ' kit__gun--main'}` }, h('span', { class: 'kit__name' }, weaponName(id)), h('span', { class: 'kit__kind' }, weaponKind(id))))); scene.setWeapon(l.primary); };
  const swap = (to, focus = true) => { view = to; home.hidden = to !== 'home'; picker.hidden = to !== 'modes'; if (to === 'modes') fillPicker(); if (focus) (to === 'home' ? start : picker.querySelector('[aria-pressed="true"]') ?? picker.querySelector('button'))?.focus(); };
  const pick = (m) => { ui.prefs.commit((s) => { s.menu = { ...store(), mode: m.id }; }); line(); swap('home'); };
  const fillPicker = () => picker.replaceChildren(h('h2', { class: 'menu__heading' }, 'Modus wählen'), h('div', { class: 'modes' }, modes().map((m) => h('button', { type: 'button', class: 'mode', 'data-sfx': 'click', 'aria-pressed': String(m.id === chosen().id), onclick: () => pick(m) }, h('span', { class: 'mode__name' }, m.name), h('span', { class: 'mode__text' }, m.text)))), ui.components.hint('Esc', 'Zurück', () => ui.back()));
  const frame = () => { if (!slab?.offsetWidth) return; const w = slab.offsetWidth / innerWidth; scene.setFrame(w > 0.7 ? 0.5 : w + (1 - w) * 0.47); };
  const isFull = () => { full.lastChild.textContent = document.fullscreenElement ? 'Vollbild verlassen' : 'Vollbild'; full.firstChild.replaceWith(icon(document.fullscreenElement ? 'shrink' : 'expand')); };

  ui.screen('menu', {
    mount(root) {
      el = root; el.classList.add('menu');
      start = item(['Einsatz starten'], () => ui.flow.start({ mode: chosen()?.id }), { class: 'nav__item nav__item--lead', 'data-first': true });
      modeName = h('b'); modeText = h('span'); best = h('p', { class: 'menu__best', hidden: true }); change = item('Modus wechseln', () => swap('modes'), { hidden: true });
      home = h('div', { class: 'menu__home' }, h('nav', { class: 'nav', 'aria-label': 'Hauptmenü' }, start, h('div', { class: 'menu__mode' }, h('p', {}, modeName, ' ', modeText), best), change, item('Ausrüstung', () => ui.open('loadout')), item('Einstellungen', () => ui.open('settings'))));
      picker = h('div', { class: 'menu__picker', hidden: true });
      full = h('button', { type: 'button', class: 'menu__small', 'data-sfx': 'click', onclick: () => ui.flow.fullscreen() }, icon('expand'), h('span', {}, 'Vollbild'));
      slab = h('div', { class: 'slab on-salt menu__slab' }, wordmark(), h('div', { class: 'spacer' }), home, picker,
        h('footer', { class: 'menu__foot' }, full, h('button', { type: 'button', class: 'menu__small', 'data-sfx': 'click', onclick: () => ui.open('sources') }, 'Quellen und Lizenzen')));
      kit = h('button', { type: 'button', class: 'kit plate', 'data-sfx': 'click', 'aria-label': 'Ausrüstung ändern', onclick: () => ui.open('loadout') });
      el.append(h('div', { class: 'menu__shade' }), slab, kit); document.addEventListener('fullscreenchange', isFull); new ResizeObserver(frame).observe(slab); addEventListener('resize', frame);
    },
    enter(params, from) { scene.show(); scene.setCover(false); line(); weapons(); isFull(); frame(); if (from !== 'loadout' && from !== 'settings' && from !== 'sources') swap('home', false); },
    back() { if (view !== 'modes') return false; swap('home'); ui.sound('back'); return true; },
  });

  // The scene is built before the loading screen goes, so its shaders are ready when the menu appears.
  ctx.events.on('load:progress', ({ name }) => { if (name === 'ready' && (ctx.state === 'loading' || ctx.state === 'menu')) scene.show(); });
  ctx.events.on('state', ({ state }) => { if (state !== 'menu') scene.hide(); });
  ctx.events.on('settings:changed', () => { if (kit && ctx.state === 'menu') weapons(); });
  ctx.events.on('mode:end', ({ result: r } = {}) => {
    if (!r?.mode || !(r.score > 0)) return; const old = store().best?.[r.mode]; if (old && old.score >= r.score) return;
    ui.prefs.commit((s) => { s.menu = { ...store(), best: { ...store().best, [r.mode]: { score: r.score, round: r.roundsCleared ?? 0, time: r.time ?? 0 } } }; });
  });
  ui.router.onChange((name) => { if (ctx.state === 'menu') scene.setCover(!!name && name !== 'menu'); });
  return { scene };
}
