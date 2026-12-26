import { createPlan } from './plan.js';
import { createHistory } from './history.js';
import { matchFacts, weaponTable, facts, legend } from './tables.js';
import { readBest, keepBest } from './best.js';
import { level } from './words.js';
import { createShot } from './shot.js';
import { place } from '../menu/place.js';
import { DEFAULT_MAP } from '../../map/maps/index.js';
// Results: the match is played back once on the site plan, then every shift can be looked at on its own.
const REPLAY = 2800, COUNT = 1.2, GUARD = 0.6;
export function resultsScreen(ui, record) {
  const { h, textSlot } = ui.dom, { ctx } = ui; const shot = createShot(ui);
  let root, title, lead, points, unit, best, extra, nav, planBox, plan = null, course, right, setPoints, teamBox = null, planTabs = null, target = 0, opened = 0, counting = false, shown = null;
  const age = () => (performance.now() - opened) / 1000; // real time: a frame step is capped and would stretch this on a slow machine
  const item = (label, onclick, props) => h('button', { type: 'button', class: 'nav__item', 'data-sfx': 'click', onclick: () => { if (age() > GUARD) onclick(); }, ...props }, label); // the last burst of the match must not press a button
  /** Fields from progress.js are optional and may be numbers, texts or objects. */
  function rewards(r) {
    const gain = ui.modules.career?.gain?.(r); if (gain) return [gain];
    const xp = typeof r.xp === 'number' ? r.xp : r.xp?.gained ?? r.xp?.total ?? 0, medals = (Array.isArray(r.medals) ? r.medals : Object.entries(r.medals ?? {}).map(([name, count]) => ({ name, ...(typeof count === 'object' ? count : { count }) }))).map((m) => (typeof m === 'string' ? { name: m } : m)).filter((m) => m?.name);
    return [xp > 0 && h('p', { class: 'res__xp' }, h('b', { class: 'num' }, `+${ui.names.number(xp)}`), ' Erfahrung'), medals.length > 0 && h('ul', { class: 'res__medals' }, medals.slice(0, 5).map((m) => h('li', { title: m.text }, m.name, m.count > 1 && h('b', { class: 'num' }, `× ${m.count}`))))].filter(Boolean);
  }
  const keyOf = (mode = 'wellen') => (place.id === DEFAULT_MAP ? mode : `${mode}@${place.id}`);
  /** Team modes: both teams with everybody's figures. */
  function scoreboard(r) {
    const { number } = ui.names, side = (id) => { const t = r.teams[id], rows = r.board.filter((x) => x.team === id).sort((a, b) => b.kills - a.kills || a.deaths - b.deaths);
      return h('section', { class: `squad is-${id}` }, h('header', {}, h('h2', { class: 'subtitle' }, t.name), h('b', { class: 'num' }, String(t.score))), h('table', {}, h('thead', {}, h('tr', {}, ['Name', 'Abschüsse', 'Ausfälle', 'Hilfen'].map((x) => h('th', { scope: 'col' }, x)))), h('tbody', {}, rows.map((x) => h('tr', { class: x.me ? 'is-me' : '' }, h('th', { scope: 'row' }, x.name), [x.kills, x.deaths, x.assists].map((n) => h('td', { class: 'num' }, number(n)))))))); };
    return h('div', { class: 'squads' }, side('own'), side('foe'));
  }
  /** The table first, the site plan behind a tab. */
  function teamView(r) {
    teamBox?.remove(); planTabs?.el.remove(); teamBox = planTabs = null; planBox.classList.toggle('has-teams', !!r.board); if (!r.board || !r.teams) return;
    teamBox = scoreboard(r); planTabs = ui.components.tabs([{ id: 'team', label: 'Mannschaften' }, { id: 'plan', label: 'Lageplan' }], (id) => { planBox.dataset.view = id; }, 'team'); planBox.prepend(planTabs.el, teamBox);
  }
  return {
    mount(el) {
      root = el; el.classList.add('res'); title = h('h1', { class: 'title' }); lead = h('p', { class: 'lead' }); points = h('span', { class: 'num res__points' }); unit = h('span', { class: 'res__unit' }); best = h('p', { class: 'res__best' }); extra = h('div', { class: 'res__extra' }); setPoints = textSlot(points);
      nav = h('nav', { class: 'nav', 'aria-label': 'Nach dem Einsatz' }, item('Noch einmal', () => ui.flow.restart(), { 'data-first': true, class: 'nav__item nav__item--lead' }), item('Ausrüstung', () => ui.open('loadout')), item('Zum Hauptmenü', () => ui.flow.quit()));
      planBox = h('figure', { class: 'res__plan' }); right = h('div', { class: 'res__figures' }); course = createHistory(ui, (i) => plan?.focus(i));
      el.append(h('div', { class: 'slab on-salt res__slab' }, h('div', { class: 'res__top' }, title, lead), h('div', { class: 'res__score' }, points, unit), best, extra, h('div', { class: 'spacer' }), nav), h('div', { class: 'res__body' }, planBox, right, course.el));
    },
    enter(_params, from) {
      shot.start(); const r = ctx.mode?.result ?? { title: 'Einsatz beendet', score: ctx.mode?.score ?? 0, stats: ctx.mode?.stats }, { log } = record; if (shown === r && from) return; // back from the loadout: nothing is played again
      shown = r; opened = performance.now(); counting = true; const calm = ui.prefs.ui.reducedMotion, replay = calm || !log.kills.length ? 0 : REPLAY, teams = ctx.mode?.hud?.teams, { clock } = ui.names;
      root.classList.toggle('is-lost', r.won === false); title.textContent = r.title ?? 'Einsatz beendet'; lead.textContent = [r.name, clock(r.time ?? log.time), level(ctx.settings.difficulty)].filter(Boolean).join(', ');
      target = teams ? null : Math.round(r.score ?? 0); setPoints(teams ? `${teams.own?.score ?? 0} : ${teams.foe?.score ?? 0}` : calm ? ui.names.number(target) : '0'); unit.textContent = teams ? '' : target === 1 ? 'Punkt' : 'Punkte';
      const old = readBest(keyOf(r.mode)), score = Math.round(r.score ?? 0), record_ = score > 0 && score > old; best.hidden = !score && !old; best.classList.toggle('is-new', record_); best.textContent = record_ ? (old ? `Neuer Bestwert, vorher ${ui.names.number(old)}` : 'Dein erster Bestwert') : `Dein Bestwert: ${ui.names.number(old)}`; if (teams && score > 0) best.textContent = `${ui.names.number(score)} Punkte. ${best.textContent}`; if (record_) keepBest(keyOf(r.mode), score);
      extra.replaceChildren(...rewards(r)); right.replaceChildren(facts(ui.dom, matchFacts(ui, r.stats, log)), ...[weaponTable(ui, log)].filter(Boolean));
      if (!plan && (plan = createPlan(ui))) planBox.append(plan.el, legend(ui)); teamView(r); planBox.hidden = !plan && !r.board; root.classList.toggle('has-plan', !planBox.hidden); plan?.show(log, { replay }); course.show(log, { replay });
    },
    update(dt) {
      shot.update(dt); if (target == null || !counting) return; const k = Math.min(1, age() / COUNT); counting = k < 1; if (!ui.prefs.ui.reducedMotion) setPoints(ui.names.number(target * (1 - (1 - k) ** 4)));
    },
    leave() { shot.stop(); },
  };
}
