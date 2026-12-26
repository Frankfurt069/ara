import { emblem } from './emblem.js';
import { levelOf } from '../../modes/career.js';
import { weaponArt } from '../pause/weaponArt.js';
import { percent, count, metres } from '../pause/words.js';
import { MAPS, DEFAULT_MAP } from '../../map/maps/index.js';
// "Dienstakte": rank and totals on the left, tasks, weapons and best results on the right.
const PARTS = [{ id: 'tasks', label: 'Aufträge' }, { id: 'guns', label: 'Waffen' }, { id: 'best', label: 'Bestleistungen' }];
const hours = (s) => (s < 3600 ? `${Math.floor(s / 60)} min` : `${Math.floor(s / 3600)} h ${Math.floor((s % 3600) / 60)} min`);

export function careerScreen(ui, own) {
  const { h } = ui.dom, { number, clock, WEAPONS } = ui.names; let left, right, part = 'tasks', choice, pane;
  const row = ([k, v, note]) => h('div', {}, h('dt', {}, k), h('dd', {}, h('span', { class: 'num' }, v), note && h('small', {}, note)));
  function person({ career: c }) {
    const l = levelOf(c.xp), n = c.count; return [
      h('div', { class: 'file__head' }, h('span', { class: 'file__art' }, emblem(ui.dom, l)), h('div', {}, h('p', { class: 'file__level' }, `Stufe ${l.level}`), h('h2', { class: 'file__rank' }, l.rank))),
      h('div', { class: 'file__way' }, h('span', { class: 'rank__bar' }, h('i', { style: { '--p': l.share } })), h('p', {}, l.max ? `${number(c.xp)} Erfahrung, höchste Stufe` : `${number(l.into)} von ${number(l.of)} bis Stufe ${l.level + 1}`)),
      h('dl', { class: 'facts file__facts' }, [
        ['Einsätze', number(n.matches), n.time > 59 && hours(n.time)], ['Siege im Team', number(n.wins), n.wins + n.losses > 0 && percent(n.wins / (n.wins + n.losses))],
        ['Abschüsse', number(n.kills), n.deaths > 0 && `${(n.kills / n.deaths).toFixed(1).replace('.', ',')} je Ausfall`], ['Kopftreffer', number(n.headshots), n.kills > 0 && percent(n.headshots / n.kills)],
        ['Trefferquote', n.shots ? percent(n.hits / n.shots) : '–'], ['Beste Serie', number(n.streak)], ['Höchste Schicht', n.round ? number(n.round) : '–'],
      ].map(row))]; }
  const PANES = {
    tasks: (o) => h('div', { class: 'duties' }, o.tasks().map((t) => h('article', { class: `duty${t.done ? ' is-done' : ''}` },
      h('header', {}, h('h3', {}, t.name), h('span', { class: 'duty__steps', 'aria-label': `${t.step} von ${t.steps} Stufen erfüllt` }, Array.from({ length: t.steps }, (_, i) => h('i', { class: i < t.step ? 'is-on' : '' })))),
      h('p', { class: 'duty__text' }, t.text), h('span', { class: 'rank__bar' }, h('i', { style: { '--p': t.share } })), h('footer', {}, h('span', { class: 'num' }, t.done ? 'Ganz erfüllt' : `${number(t.value)} / ${number(t.goal)}`), !t.done && h('span', {}, `${number(t.reward)} Erfahrung`))))),
    guns: ({ career: { weapons: w } }) => { const none = { kills: 0, headshots: 0, shots: 0, hits: 0 }, rows = Object.keys(WEAPONS).map((id) => ({ id, name: WEAPONS[id].name, kind: WEAPONS[id].kind, ...(w[id] ?? none) })).sort((a, b) => b.kills - a.kills), best = Math.max(1, rows[0].kills), boom = ['granate', 'frag', 'explosion'].reduce((n, id) => n + (w[id]?.kills ?? 0), 0);
      return h('div', {}, h('table', { class: 'arms file__arms' }, h('thead', {}, h('tr', {}, ['Waffe', 'Kopftreffer', 'Trefferquote', 'Abschüsse'].map((t) => h('th', { scope: 'col' }, t)))), h('tbody', {}, rows.map((r) => h('tr', { class: r.kills || r.shots ? '' : 'is-new', style: { '--share': r.kills / best } }, h('th', { scope: 'row' }, h('span', { class: 'arms__art' }, weaponArt(r.id)), h('span', {}, h('b', {}, r.name), h('small', {}, r.kind))), h('td', { class: 'num' }, r.kills ? percent(r.headshots / r.kills) : '–'), h('td', { class: 'num' }, r.shots ? percent(r.hits / r.shots) : '–'), h('td', { class: 'num' }, number(r.kills)))))),
        h('p', { class: 'file__note' }, `Dazu ${count(boom, 'Abschuss', 'Abschüsse')} mit Granaten und ${count(w.melee?.kills ?? 0, 'Abschuss', 'Abschüsse')} im Nahkampf.`)); },
    best: () => { const best = ui.ctx.settings.menu?.best ?? {}, modes = (ui.ctx.mode?.list ?? []).filter((m) => m.id !== 'frei'); return h('div', { class: 'bests' }, MAPS.map((m) => h('section', { class: 'bests__map' }, h('img', { src: `${import.meta.env?.BASE_URL ?? './'}${m.picture}`, alt: '', loading: 'lazy', onerror: (e) => e.target.remove() }), h('h3', {}, m.name), h('dl', { class: 'facts' }, modes.map((x) => { const b = best[m.id === DEFAULT_MAP ? x.id : `${x.id}@${m.id}`]; return row([x.name, b ? number(b.score) : '–', b && (b.round ? `Schicht ${b.round}` : clock(b.time))]); }))))); },
  };
  const show = (id) => { part = id; const o = own(); if (pane && o) { pane.replaceChildren(PANES[id](o)); pane.scrollTop = 0; } };
  return {
    mount(el) {
      left = h('aside', { class: 'file__side' }); pane = h('div', { class: 'file__pane', tabindex: -1 }); choice = ui.components.tabs(PARTS, show, part); right = h('div', { class: 'file__main' }, choice.el, pane);
      const s = ui.components.sheet(ui, { title: 'Dienstakte' }); s.el.classList.add('file'); s.body.append(left, right); el.append(s.el); choice.el.firstChild.setAttribute('data-first', '');
    },
    enter() { const o = own(); if (!o) { left.replaceChildren(h('p', {}, 'Noch keine Einträge.')); return; } left.replaceChildren(...person(o)); choice.select(part); },
  };
}
