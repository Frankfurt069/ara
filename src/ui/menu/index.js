import './style.css';
import { createScene } from './scene.js';
import { registerSources } from './sources.js';
import { nameLoading, place } from './place.js';
import { DEFAULT_MAP, playableMaps, reloadForMap, takeReturn } from '../../map/maps/index.js';
// Main menu: navigation on the salt slab, the soldier with the chosen weapon next to it, the current loadout under him.
// ui.modules.menu = { scene } ; settings.map = id of the map ; settings.menu = { mode, best: { <mode> or <mode>@<map>: { score, round, time } } }
export function create(ui) {
  const { ctx } = ui, { h } = ui.dom, { weaponName, weaponKind, number, clock } = ui.names, { icon, wordmark, addIcons } = ui.icons, scene = createScene(ui);
  addIcons({ shrink: 'M9 3v6H3M21 9h-6V3M3 15h6v6M15 21v-6h6' });
  const store = () => (ctx.settings.menu ??= { mode: null, best: {} });
  const modes = () => (ctx.mode?.list?.length ? ctx.mode.list : Object.entries(ui.names.MODES).map(([id, m]) => ({ id, ...m }))), chosen = () => modes().find((m) => m.id === store().mode) ?? modes()[0];
  // Records belong to a mode on a map. The first map keeps the plain name, so that older records stay.
  const record = (mode) => (place.id === DEFAULT_MAP ? mode : `${mode}@${place.id}`), url = (path) => `${import.meta.env?.BASE_URL ?? './'}${path}`;
  registerSources(ui); nameLoading();

  const item = (label, onclick, props = {}) => h('button', { type: 'button', class: 'nav__item', 'data-sfx': 'click', onclick, ...props }, label);
  let el, home, picker, start, mapRow, back = takeReturn(), leaving = false, modeName, modeText, best, change, full, kit, rank, levels, slab, view = 'home';
  const line = () => { const m = chosen(), b = store().best?.[record(m?.id)]; modeName.textContent = m?.name ?? ''; modeText.textContent = m?.text ?? ''; change.disabled = modes().length < 2;
    best.hidden = !b; if (b) best.replaceChildren(h('span', {}, 'Bestleistung'), h('b', { class: 'num' }, `${number(b.score)} Punkte`), b.round ? h('span', {}, `Schicht ${b.round}`) : h('span', {}, clock(b.time))); };
  /** The difficulty stands where a match is started; the same setting is in the options. */
  const LEVELS = [['rekrut', 'Rekrut'], ['soldat', 'Soldat'], ['veteran', 'Veteran'], ['elite', 'Elite']];
  const markLevel = () => { for (const b of levels.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.level === (ctx.settings.difficulty ?? 'soldat'))); };
  const weapons = () => { const l = ui.prefs.loadout; kit.replaceChildren(...[l.primary, l.secondary].map((id, i) => h('span', { class: `kit__gun${i ? '' : ' kit__gun--main'}` }, h('span', { class: 'kit__name' }, weaponName(id)), h('span', { class: 'kit__kind' }, weaponKind(id))))); scene.setWeapon(l.primary); };
  const swap = (to, focus = true) => { view = to; home.hidden = to !== 'home'; picker.hidden = to === 'home'; if (to === 'modes') fillPicker(); if (to === 'maps') fillMaps(); slab.scrollTop = 0; if (focus) (to === 'home' ? start : picker.querySelector('[aria-pressed="true"]') ?? picker.querySelector('button'))?.focus(); };
  const pick = (m) => { ui.prefs.commit((s) => { s.menu = { ...store(), mode: m.id }; }); line(); swap('home'); };
  const fillPicker = () => picker.replaceChildren(h('h2', { class: 'menu__heading' }, 'Modus wählen'), h('div', { class: 'modes' }, modes().map((m) => h('button', { type: 'button', class: 'mode', 'data-sfx': 'click', 'aria-pressed': String(m.id === chosen().id), onclick: () => pick(m) }, h('span', { class: 'mode__name' }, m.name), h('span', { class: 'mode__text' }, m.text)))), ui.components.hint('Esc', 'Zurück', () => ui.back()));
  /** The page is loaded again with the other map; the menu then opens at the same place. */
  const choose = (m, card) => {
    if (leaving) return; if (m === place) { swap('home'); mapRow.focus(); return; }
    leaving = true; card.classList.add('is-busy'); card.querySelector('.site__line').textContent = `${m.name} wird geladen.`; ui.prefs.commit((s) => { s.map = m.id; }); setTimeout(() => reloadForMap(m.id, { view: 'home', focus: 'map' }), 60);
  };
  const photo = (m) => h('img', { class: 'site__photo', src: url(m.picture), alt: '', width: 960, height: 400, decoding: 'async', draggable: 'false', onerror: (e) => e.target.remove() });
  const fillMaps = () => picker.replaceChildren(h('h2', { class: 'menu__heading' }, 'Karte wählen'), h('div', { class: 'sites' }, playableMaps().map((m) => h('button', { type: 'button', class: 'site', 'data-sfx': 'click', 'aria-pressed': String(m === place), onclick: (e) => choose(m, e.currentTarget) },
    h('span', { class: 'site__frame' }, photo(m), m === place && h('span', { class: 'site__here' }, 'Gewählt')), h('span', { class: 'site__head' }, h('span', { class: 'mode__name' }, m.name), h('span', { class: 'site__size' }, m.size)), h('span', { class: 'mode__text site__line' }, m.line)))), ui.components.hint('Esc', 'Zurück', () => ui.back()));
  const frame = () => { if (!slab?.offsetWidth) return; const w = slab.offsetWidth / innerWidth; scene.setFrame(w > 0.7 ? 0.5 : w + (1 - w) * 0.47); };
  const isFull = () => { full.lastChild.textContent = document.fullscreenElement ? 'Vollbild verlassen' : 'Vollbild'; full.firstChild.replaceWith(icon(document.fullscreenElement ? 'shrink' : 'expand')); };

  ui.screen('menu', {
    mount(root) {
      el = root; el.classList.add('menu');
      start = item(['Einsatz starten'], () => ui.flow.start({ mode: chosen()?.id }), { class: 'nav__item nav__item--lead', 'data-first': true });
      modeName = h('b'); modeText = h('span'); best = h('p', { class: 'menu__best', hidden: true }); change = h('button', { type: 'button', class: 'task', 'data-sfx': 'click', onclick: () => swap('modes') }, modeName, h('span', { class: 'here__do' }, 'Modus wechseln'));
      levels = h('div', { class: 'grade', role: 'group', 'aria-label': 'Schwierigkeit' }, LEVELS.map(([id, name]) => h('button', { type: 'button', class: 'grade__step', 'data-level': id, 'data-sfx': 'click', onclick: () => { ui.prefs.commit((s) => { s.difficulty = id; }); markLevel(); } }, name)));
      rank = ui.modules.career?.plate?.();
      // The chosen map as a strip of its picture; pressing it opens the choice. With one map only there is nothing to choose.
      mapRow = h('button', { type: 'button', class: 'here', 'data-sfx': 'click', hidden: playableMaps().length < 2, onclick: () => swap('maps') }, h('span', { class: 'here__frame' }, photo(place)), h('span', { class: 'here__name' }, place.name), h('span', { class: 'here__do' }, 'Karte wechseln'));
      home = h('div', { class: 'menu__home' }, h('nav', { class: 'nav', 'aria-label': 'Hauptmenü' }, start, mapRow, change, h('div', { class: 'menu__mode' }, modeText, best), levels, item('Ausrüstung', () => ui.open('loadout')), item('Dienstakte', () => ui.open('career')), item('Einstellungen', () => ui.open('settings'))));
      picker = h('div', { class: 'menu__picker', hidden: true });
      full = h('button', { type: 'button', class: 'menu__small', 'data-sfx': 'click', onclick: () => ui.flow.fullscreen() }, icon('expand'), h('span', {}, 'Vollbild'));
      slab = h('div', { class: 'slab on-salt menu__slab' }, wordmark(), h('div', { class: 'spacer' }), home, picker,
        h('footer', { class: 'menu__foot' }, full, h('button', { type: 'button', class: 'menu__small', 'data-sfx': 'click', onclick: () => ui.open('sources') }, 'Quellen und Lizenzen')));
      kit = h('button', { type: 'button', class: 'kit plate', 'data-sfx': 'click', 'aria-label': 'Ausrüstung ändern', onclick: () => ui.open('loadout') });
      el.append(h('div', { class: 'menu__shade' }), slab, kit, ...(rank ? [rank.el] : [])); document.addEventListener('fullscreenchange', isFull); new ResizeObserver(frame).observe(slab); addEventListener('resize', frame);
    },
    enter(params, from) { scene.show(); scene.setCover(false); line(); weapons(); markLevel(); rank?.fill(); isFull(); frame(); if (!['loadout', 'settings', 'sources', 'career'].includes(from)) swap(back?.view ?? 'home', false);
      if (back) { const to = back.focus === 'map' && !mapRow.hidden ? mapRow : start; back = null; requestAnimationFrame(() => to.focus()); } },
    back() { if (view === 'home') return false; const from = view; swap('home'); if (from === 'maps') mapRow.focus(); else change.focus(); ui.sound('back'); return true; },
  });

  // The scene is built before the loading screen goes, so its shaders are ready when the menu appears.
  ctx.events.on('load:progress', ({ name }) => { if (name === 'ready' && (ctx.state === 'loading' || ctx.state === 'menu')) scene.show(); });
  ctx.events.on('state', ({ state }) => { if (state !== 'menu') scene.hide(); });
  ctx.events.on('settings:changed', () => { if (kit && ctx.state === 'menu') weapons(); });
  ctx.events.on('mode:end', ({ result: r } = {}) => {
    if (!r?.mode || !(r.score > 0)) return; const key = record(r.mode), old = store().best?.[key]; if (old && old.score >= r.score) return;
    ui.prefs.commit((s) => { s.menu = { ...store(), best: { ...store().best, [key]: { score: r.score, round: r.roundsCleared ?? 0, time: r.time ?? 0 } } }; });
  });
  ui.router.onChange((name) => { if (ctx.state === 'menu') scene.setCover(!!name && name !== 'menu'); });
  return { scene };
}
