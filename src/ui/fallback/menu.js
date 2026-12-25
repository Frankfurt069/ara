import { wordmark } from '../shell/icons.js';
export const menuFallback = (ui) => ({
  mount(el, { dom: { h } }) {
    const item = (label, onclick, lead) => h('button', { type: 'button', class: `nav__item${lead ? ' nav__item--lead' : ''}`, 'data-first': lead, 'data-sfx': 'click', onclick }, label);
    el.append(h('div', { class: 'slab on-salt' }, wordmark(), h('div', { class: 'spacer' }), h('nav', { class: 'nav', 'aria-label': 'Hauptmenü' },
      item('Einsatz starten', () => ui.flow.start(), true), item('Ausrüstung', () => ui.open('loadout')), item('Einstellungen', () => ui.open('settings')), item('Vollbild', () => ui.flow.fullscreen()))));
  },
});
