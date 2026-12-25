import { h } from './dom.js';
import { icon } from './icons.js';
/** kind: 'main' (salt plate), 'plain' (default), 'danger'. */
export const button = (label, onclick, { kind = 'plain', iconName, sfx = 'click', ...props } = {}) => h('button', { type: 'button', class: `btn btn--${kind}`, 'data-sfx': sfx, onclick, ...props }, h('span', { class: 'btn__label' }, label), iconName && icon(iconName));
/** Key cap for an action; follows layout and rebinding. */
export function keycap(ui, action) { const el = h('kbd', { class: 'key' }), set = () => { el.textContent = ui.keys.forAction(action); }; set(); ui.keys.watch(set); return el; }
/** Hint such as [Esc] Zurück. */
export const hint = (key, text, onclick) => h(onclick ? 'button' : 'span', { class: 'hint', type: onclick && 'button', 'data-sfx': onclick && 'back', onclick }, typeof key === 'string' ? h('kbd', { class: 'key' }, key) : key, h('span', {}, text));
/** Shared frame for full screens: title, body, footer. Returns { el, body, foot }. */
export function sheet(ui, { title, lead, wide = false, back = true }) {
  const body = h('div', { class: 'sheet__body' }), foot = h('footer', { class: 'sheet__foot' }, back && hint('Esc', 'Zurück', () => ui.back()));
  return { el: h('div', { class: `sheet${wide ? ' sheet--wide' : ''}` }, h('header', { class: 'sheet__head' }, h('h1', { class: 'title' }, title), lead && h('p', { class: 'lead' }, lead)), body, foot), body, foot };
}
/** items: [{ id, label }]; pick(id) runs on change. Returns { el, select }. */
export function tabs(items, pick, first = items[0]?.id) {
  const buttons = new Map(), select = (id) => { for (const [k, b] of buttons) b.setAttribute('aria-selected', String(k === id)); pick(id); };
  const el = h('div', { class: 'tabs', role: 'tablist' }, items.map(({ id, label }) => { const b = h('button', { type: 'button', class: 'tab', role: 'tab', 'data-sfx': 'click', onclick: () => select(id) }, label); buttons.set(id, b); return b; }));
  if (first != null) select(first); return { el, select };
}
