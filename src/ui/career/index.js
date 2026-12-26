import './style.css';
import { careerScreen } from './screen.js';
import { emblem } from './emblem.js';
import { levelOf } from '../../modes/career.js';
// The service record: rank plate for the menu, bar with the gain for the results, and the screen "Dienstakte". Data: src/modes/progress.js.
export function create(ui) {
  const { h } = ui.dom, { number } = ui.names, own = () => ui.ctx.mode?.progress?.own ?? null;
  ui.screen('career', careerScreen(ui, own));
  return {
    own,
    /** Button with emblem, rank and bar. */
    plate() {
      const art = h('span', { class: 'rank__art' }), name = h('b', { class: 'rank__name' }), text = h('span', { class: 'rank__text' }), bar = h('i');
      const el = h('button', { type: 'button', class: 'rank plate', 'data-sfx': 'click', 'aria-label': 'Dienstakte öffnen', onclick: () => ui.open('career') }, art, h('span', { class: 'rank__main' }, name, h('span', { class: 'rank__bar' }, bar), text));
      return { el, fill() { const o = own(); el.hidden = !o; if (!o) return; const l = levelOf(o.career.xp); art.replaceChildren(emblem(ui.dom, l)); name.textContent = l.rank; text.textContent = l.max ? 'Höchste Stufe' : `Noch ${number(l.of - l.into)} bis Stufe ${l.level + 1}`; bar.style.setProperty('--p', l.share); } };
    },
    /** For the results: what the match brought. r: ctx.mode.result */
    gain(r) {
      if (!r?.xp?.after) return null; const a = levelOf(r.xp.before), b = levelOf(r.xp.after), up = b.level > a.level, from = up ? 0 : a.share;
      const bar = h('span', { class: 'rank__bar', style: { '--from': from } }, h('u', { style: { '--p': from } }), h('i', { style: { '--p': b.share } }));
      return h('div', { class: 'earned' }, h('span', { class: 'rank__art' }, emblem(ui.dom, b)), h('div', { class: 'earned__main' }, h('p', { class: 'earned__line' }, h('b', {}, up ? `Stufe ${b.level} erreicht` : `Stufe ${b.level}, ${b.rank}`), h('span', { class: 'num' }, `+${number(r.xp.gained)}`)), bar,
        h('p', { class: 'earned__note' }, (r.tasks ?? []).length ? `Erfüllt: ${[...new Set(r.tasks.map((t) => t.name))].slice(0, 4).join(', ')}` : b.max ? 'Höchste Stufe erreicht' : `Noch ${number(b.of - b.into)} Erfahrung bis Stufe ${b.level + 1}`)));
    },
  };
}
