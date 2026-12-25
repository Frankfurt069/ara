import { percent, metres, weapon } from './words.js';
import { weaponArt } from './weaponArt.js';
/** Rows of [label, value, remark]. */
export const facts = ({ h }, rows, cls = '') => h('dl', { class: `facts ${cls}` }, rows.filter(Boolean).map(([label, value, note]) => h('div', {}, h('dt', {}, label), h('dd', {}, h('span', { class: 'num' }, value), note && h('small', {}, note)))));

/** The figures of a match. `stats` counts in the mode system, `log` is record.log. */
export function matchFacts(ui, stats, log) {
  const { number } = ui.names, n = (k) => stats?.[k] ?? 0, kills = stats?.kills ?? log.kills.length, shots = n('shots'), accuracy = stats?.accuracy ?? (shots ? n('hits') / shots : 0);
  return [
    ['Abschüsse', number(kills), n('bestStreak') > 1 && `beste Serie ${n('bestStreak')}`], ['Kopftreffer', number(n('headshots')), kills > 0 && percent(n('headshots') / kills)],
    ['Trefferquote', shots ? percent(accuracy) : '–', shots > 0 && `${number(shots)} Schuss`], ['Ausfälle', number(stats?.deaths ?? log.deaths.length)],
    ['Schaden verursacht', number(n('damageDealt'))], ['Schaden erlitten', number(n('damageTaken'))], ['Laufweg', metres(log.distance)],
  ];
}

/** Weapons by kills: bar = share of the best one. */
export function weaponTable(ui, log, max = 4) {
  const { h } = ui.dom, sum = new Map();
  for (const [id, w] of log.weapons) { const name = weapon(ui, id) || 'Sonstige', row = sum.get(name) ?? { name, id, shots: 0, hits: 0, kills: 0 }; row.shots += w.shots; row.hits += w.hits; row.kills += w.kills; sum.set(name, row); }
  const rows = [...sum.values()].filter((r) => r.kills || r.shots).sort((a, b) => b.kills - a.kills || b.shots - a.shots).slice(0, max); if (!rows.length) return null; const best = Math.max(1, rows[0].kills);
  return h('table', { class: 'arms' }, h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Waffe'), h('th', { scope: 'col' }, 'Quote'), h('th', { scope: 'col' }, 'Abschüsse'))),
    h('tbody', {}, rows.map((r) => h('tr', { style: { '--share': r.kills / best } }, h('th', { scope: 'row' }, h('span', { class: 'arms__art' }, weaponArt(r.id)), r.name), h('td', { class: 'num' }, r.shots ? percent(r.hits / r.shots) : '–'), h('td', { class: 'num' }, r.kills)))));
}
export const legend = ({ dom: { h, s } }, { me = false, rays = false } = {}) => { const key = (cls, d, text) => h('span', {}, s('svg', { viewBox: '-1.4 -1.4 2.8 2.8', 'aria-hidden': 'true' }, s('path', { class: cls, d })), text);
  return h('p', { class: 'legend' }, me && key('plan__arrow', 'M0 -1.2L.9 .9L0 .45L-.9 .9z', 'Du'), key('plan__kill', 'M0 -.8L.8 0L0 .8L-.8 0z', 'Abschuss'), key('plan__kill is-head', 'M0 -1L1 0L0 1L-1 0z', 'Kopftreffer'), key('plan__death', 'M-.8 -.8L.8 .8M.8 -.8L-.8 .8', 'Ausfall'), key('plan__walk', 'M-1.3 .6L-.3 -.5L.4 .3L1.3 -.6', 'Laufweg')); };
