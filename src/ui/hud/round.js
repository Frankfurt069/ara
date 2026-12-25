import { level, kick, numberSlot } from './motion.js';
const REST = 3; // grains drawn for replacements in reserve
export const roundWidget = () => ({
  slot: 'top-left', order: 0, hz: 30,
  mount(el, ui) {
    const { h, textSlot, flagSlot } = ui.dom, { number, clock } = ui.names; this.ctx = ui.ctx; this.clock = clock; el.classList.add('hud-round');
    const round = h('span', { class: 'num' }), plate = h('div', { class: 'hud-round__plate' }, round), title = h('div', { class: 'hud-round__title' }), info = h('div', { class: 'hud-round__info' }), fill = h('i'), bar = h('div', { class: 'hud-round__bar' }, fill);
    const own = h('b', { class: 'num' }), foe = h('b', { class: 'num' }), teams = h('div', { class: 'hud-round__teams', hidden: true }, own, foe), score = h('span', { class: 'num hud-round__points' }), grains = h('span', { class: 'hud-round__rest' }, Array.from({ length: REST }, () => h('i'))), goal = h('div', { class: 'hud-round__goal' });
    el.append(h('div', { class: 'hud-round__top' }, plate, teams, h('div', { class: 'hud-round__text' }, title, info, bar)), h('div', { class: 'hud-round__score' }, score, h('span', { class: 'hud-round__unit' }, 'Punkte'), grains), goal);
    Object.assign(this, { plate, teams, grains, bar, setRound: numberSlot(round), setTitle: textSlot(title), setInfo: textSlot(info), setBar: level(fill), setOwn: numberSlot(own, number), setFoe: numberSlot(foe, number), setScore: numberSlot(score, number), setGoal: textSlot(goal), showGoal: flagSlot(goal, 'is-on'), isHot: flagSlot(el, 'is-hot'), isHeavy: flagSlot(el, 'is-heavy'), lit: [...grains.children].map((g) => flagSlot(g, 'is-on')) });
    this.shown = 0; this.line = -1; this.goal = ''; this.goalTime = 0;
    const turn = kick(plate, [{ transform: 'translateY(-1rem)', opacity: 0 }, { transform: 'none', opacity: 1 }], 380, ui), gain = kick(score, [{ transform: 'translateY(-.16rem)' }, { transform: 'none' }], 200, ui);
    ui.on('round:start', turn); ui.on('score', gain); ui.on('mode:start', () => { this.shown = 0; });
  },
  /** One line of plain words. Built only when its number changes. */
  text(m) {
    if (m.respawnIn != null) return; const timed = m.timer != null && m.phase !== 'wave', n = timed ? Math.ceil(m.timer) : m.enemiesTotal ? m.enemiesLeft : -1, key = n * 2 + (timed ? 1 : 0); if (key === this.line && m.phase === this.phase) return; this.line = key; this.phase = m.phase;
    this.setInfo(timed ? (m.phase === 'prep' || m.phase === 'break' ? `Beginnt in ${this.clock(n)}` : `Noch ${this.clock(n)}`) : n < 0 ? '' : n === 1 ? 'Noch 1 Gegner' : `Noch ${n} Gegner`);
  },
  update(dt) {
    const mode = this.ctx.mode, m = mode?.hud, total = Math.round(mode?.score ?? 0);
    if (this.shown !== total) { const step = (total - this.shown) * (1 - Math.exp(-11 * dt)); this.shown = Math.abs(total - this.shown) < 1.5 || total < this.shown ? total : this.shown + step; this.setScore(Math.round(this.shown)); } else this.setScore(total);
    const round = m?.round ?? mode?.round ?? 0, teams = m?.teams ?? null; this.setRound(round); if (this.hasRound !== (round > 0 && !teams)) this.plate.hidden = !(this.hasRound = round > 0 && !teams);
    if (this.hasTeams !== !!teams) this.teams.hidden = !(this.hasTeams = !!teams); if (teams) { this.setOwn(teams.own?.score ?? 0); this.setFoe(teams.foe?.score ?? 0); }
    if (!m) { this.setTitle(round > 0 ? 'Schicht' : ''); this.setInfo(''); this.setBar(0); return; }
    this.setTitle(m.roundName || m.title || ''); this.text(m); this.isHeavy(m.roundKind === 'schwerlast' || m.roundKind === 'akkord');
    const wave = m.phase === 'wave' && m.enemiesTotal > 0, limit = teams && m.scoreLimit > 0; if (this.hasBar !== (wave || !!limit)) this.bar.hidden = !(this.hasBar = wave || !!limit);
    this.setBar(wave ? m.enemiesLeft / m.enemiesTotal : limit ? (teams.own?.score ?? 0) / m.scoreLimit : 0); this.isHot(m.timer != null && m.timer <= 3.05 && m.timer > 0);
    if (this.hasLives !== (m.lives != null)) this.grains.hidden = !(this.hasLives = m.lives != null); for (let i = 0; i < REST; i++) this.lit[i](i < (m.lives ?? 0));
    // The objective shows when it changes, then leaves the picture.
    if (m.objective !== this.goal) { this.goal = m.objective; this.goalTime = 6; if (this.goal) this.setGoal(this.goal); } this.showGoal(!!this.goal && (this.goalTime -= dt) > 0);
  },
});
