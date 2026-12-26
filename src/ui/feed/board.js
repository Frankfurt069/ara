// Scoreboard of team modes: held with the "scoreboard" key (Tab), by itself at the end of the match, on a phone with a tap on the map.
// Reads ctx.mode.hud: teams, scoreLimit, timer and board { version, title?, rows: [{ name, team, kills, deaths, assists, me, alive }] }. Built again only when the version changes.
const TAP = 5; // seconds after a tap
const HEAD = [['Abschüsse', 'Ausgeschaltet'], ['Ausfälle', 'Selbst ausgeschaltet worden'], ['Hilfen', 'Getroffen, von anderen ausgeschaltet']];
export const boardWidget = () => ({
  slot: 'full', order: 8,
  mount(el, ui) {
    const { h, flagSlot, textSlot } = ui.dom; this.ui = ui; this.version = -1; this.left = 0; this.on = false; this.board = null;
    const side = (id) => { const name = h('b', { class: 'tally__team' }), score = h('b', { class: 'num tally__score' }), rows = h('tbody'), box = h('section', { class: `tally__side is-${id}` }, h('header', {}, name, score), h('table', {}, h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Name'), HEAD.map(([t, title]) => h('th', { scope: 'col', title }, t)))), rows)); return { box, rows, setName: textSlot(name), setScore: textSlot(score) }; };
    this.sides = { own: side('own'), foe: side('foe') }; const title = h('b'), goal = h('span'), time = h('span', { class: 'num' }), box = h('div', { class: 'tally', role: 'region', 'aria-label': 'Punktestand' }, h('div', { class: 'tally__top' }, title, goal, time), h('div', { class: 'tally__sides' }, this.sides.own.box, this.sides.foe.box)); el.append(box);
    this.show = flagSlot(box, 'is-on'); this.setTitle = textSlot(title); this.setGoal = textSlot(goal); this.setTime = textSlot(time);
    ui.on('mode:start', () => { this.left = 0; });
    // The HUD takes no touches: a tap on the map is found by its place.
    if (ui.ctx.mobile) addEventListener('pointerdown', (e) => { const r = this.ui.ctx.mode?.hud?.board && document.querySelector('.map')?.getBoundingClientRect(); if (r?.width && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) this.left = this.left > 0 ? 0 : TAP; }, { passive: true });
  },
  fill(board, teams) {
    const { h } = this.ui.dom;
    for (const id of ['own', 'foe']) {
      const s = this.sides[id]; s.setName(teams[id].name); s.setScore(String(teams[id].score));
      const rows = board.rows.filter((r) => r.team === id).sort((a, b) => b.kills - a.kills || a.deaths - b.deaths);
      s.rows.replaceChildren(...rows.map((r) => h('tr', { class: `${r.me ? 'is-me' : ''} ${r.alive ? '' : 'is-down'}` }, h('th', { scope: 'row' }, r.name), h('td', { class: 'num' }, String(r.kills)), h('td', { class: 'num' }, String(r.deaths)), h('td', { class: 'num' }, String(r.assists)))));
    }
  },
  update(dt) {
    const { ctx } = this.ui, hud = ctx.mode?.hud, board = hud?.board; if (this.left > 0) this.left -= dt;
    const on = !!board && !!hud.teams && (hud.phase === 'end' || this.left > 0 || !!ctx.input?.down?.('scoreboard')); if (on !== this.on) this.show((this.on = on)); if (!on) return;
    if (board !== this.board || board.version !== this.version) { this.board = board; this.version = board.version; this.fill(board, hud.teams); this.setTitle(board.title ?? hud.title); this.setGoal(`Zuerst ${hud.scoreLimit} gewinnt`); }
    this.setTime(hud.timer != null ? `Noch ${this.ui.names.clock(Math.ceil(hud.timer))}` : '');
  },
});
