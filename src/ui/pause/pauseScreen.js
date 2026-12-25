import { createPlan } from './plan.js';
import { facts, legend } from './tables.js';
import { percent } from './words.js';
// Pause: the frozen game stays visible, the plan shows where you stand and what happened so far. Enemies are never shown.
export function pauseScreen(ui, record) {
  const { h } = ui.dom, { ctx } = ui; let nav, ask, keys, where, numbers, goal, side, plan = null, open = false;
  const item = (label, onclick, props) => h('button', { type: 'button', class: 'nav__item', 'data-sfx': 'click', onclick, ...props }, label);
  const played = () => (record.log.time > 15 || record.log.kills.length > 0) && !!ctx.mode;
  function confirm(question, label, action) {
    if (!played()) return action(); open = true;
    const no = h('button', { type: 'button', class: 'btn btn--plain', 'data-sfx': 'back', onclick: close }, h('span', { class: 'btn__label' }, 'Abbrechen')), yes = h('button', { type: 'button', class: 'btn btn--rust', 'data-sfx': 'click', onclick: action }, h('span', { class: 'btn__label' }, label));
    ask.replaceChildren(h('h2', { class: 'subtitle' }, question), h('p', { class: 'lead' }, 'Dieser Einsatz wird abgebrochen. Punkte und Statistik gehen verloren.'), h('div', { class: 'ask__row' }, yes, no)); nav.hidden = keys.hidden = true; ask.hidden = false; no.focus({ preventScroll: true });
  }
  function close() { open = false; ask.hidden = true; nav.hidden = keys.hidden = false; }
  return {
    mount(el) {
      where = h('p', { class: 'lead' }); goal = h('p', { class: 'pause__goal' }); ask = h('div', { class: 'ask', hidden: true }); numbers = h('div', { class: 'pause__facts' }); side = h('div', { class: 'pause__side' }); keys = h('div', { class: 'pause__keys' }, ui.components.hint('Esc', 'Weiterspielen', () => ui.flow.resume()));
      nav = h('nav', { class: 'nav', 'aria-label': 'Pause' }, item('Weiterspielen', () => ui.flow.resume(), { 'data-first': true }), item('Einstellungen', () => ui.open('settings')), item('Neu starten', () => confirm('Neu starten?', 'Neu starten', () => ui.flow.restart())), item('Zum Hauptmenü', () => confirm('Einsatz verlassen?', 'Verlassen', () => ui.flow.quit())));
      el.classList.add('pause'); el.append(h('div', { class: 'slab on-salt pause__slab' }, h('div', { class: 'pause__top' }, h('h1', { class: 'title' }, 'Pause'), where, goal), h('div', { class: 'spacer' }), nav, ask, keys), side);
    },
    enter() {
      close(); const m = ctx.mode?.hud, mode = ctx.mode, log = record.log, stats = mode?.stats, { number, clock } = ui.names;
      const title = m?.title ?? mode?.name ?? '', shift = m?.round ? `Schicht ${m.round}${m.roundName ? `, ${m.roundName}` : ''}` : '', teams = m?.teams; where.textContent = [title, shift].filter(Boolean).join(': '); goal.textContent = m?.objective ?? ''; goal.hidden = !m?.objective;
      if (!plan && (plan = createPlan(ui))) side.append(h('figure', { class: 'pause__plan' }, plan.el, legend(ui, { me: true })), numbers); else if (!plan) side.append(numbers);
      plan?.show(log); plan?.me(ctx.player);
      const kills = stats?.kills ?? log.kills.length, zone = ctx.world?.zoneAt?.(ctx.player?.pos ?? { x: 0, z: 0 });
      numbers.replaceChildren(facts(ui.dom, [teams ? ['Stand', `${teams.own?.score ?? 0} : ${teams.foe?.score ?? 0}`] : ['Punkte', number(mode?.score ?? 0)], ['Abschüsse', number(kills)], ['Trefferquote', stats?.shots ? percent(stats.hits / stats.shots) : '–'], m?.lives != null ? ['In Reserve', m.lives] : ['Ausfälle', stats?.deaths ?? log.deaths.length], ['Spielzeit', clock(stats?.time ?? log.time)], zone && ['Standort', zone]], 'facts--row'));
    },
    back() { if (!open) return false; close(); nav.querySelector('[data-first]').focus({ preventScroll: true }); return true; },
  };
}
