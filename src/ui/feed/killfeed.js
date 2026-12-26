import { glyph } from './glyphs.js';
import { soldier, idOf } from './words.js';
// Who took out whom, with what, from how far. The newest line is on top; the lines below move down.
const ROWS = 6, LIFE = 6, OUT = 0.35;
export const killfeedWidget = () => ({
  slot: 'top-right', order: 0,
  mount(el, ui) {
    const { h } = ui.dom; this.ui = ui; el.classList.add('feed'); el.setAttribute('role', 'log');
    this.rows = Array.from({ length: ROWS }, () => { const line = h('div', { class: 'feed__line' }), box = h('div', { class: 'feed__row' }, line); box.hidden = true; el.append(box); return { box, line, t: 0, on: false, at: -1, out: false }; });
    ui.on('kill', (e) => this.kill(e ?? {})); ui.on('bot:kill', (e) => e?.killer && this.kill(e)); ui.on('player:death', (e) => this.death(e ?? {})); ui.on('mode:start', () => this.clear());
  },
  /** A mode with teams may send { killer: { name, team }, enemy: { name, team } }; without a killer it was the player. */
  kill(e) {
    const own = !e.killer || e.killer === this.ui.ctx.player, p = this.ui.ctx.player?.pos, at = e.enemy?.pos ?? e.point, far = own && p && at ? Math.hypot(at.x - p.x, at.y - p.y, at.z - p.z) : 0;
    this.add(own ? ['Du', 'own'] : [soldier(e.killer), e.killer.team === 'own' ? 'own' : 'foe'], idOf(e.weapon), e.headshot, [soldier(e.enemy), e.enemy?.team === 'own' ? 'own' : 'foe'], far, own ? 'is-mine' : '');
  },
  death(e) {
    const info = e.info ?? {}, killer = e.killer ?? info.enemy, id = e.weapon ?? info.weapon ?? killer?.weapon ?? (e.kind === 'fall' ? 'sturz' : 'blast');
    this.add(killer ? [soldier(killer), 'foe'] : null, idOf(id), e.headshot || e.kind === 'head' || info.part === 'head', ['Du', 'own'], 0, 'is-loss');
  },
  add(actor, weapon, head, victim, far, kind) {
    const { h } = this.ui.dom, row = this.rows.reduce((a, b) => (!b.on && a.on ? b : b.on === a.on && b.t > a.t ? b : a)), name = ([text, side]) => h('span', { class: `feed__name is-${side}` }, text);
    for (const r of this.rows) if (r.on && r !== row) this.place(r, r.at + 1);
    row.line.replaceChildren(...[actor && name(actor), glyph(weapon), head && glyph('head'), name(victim), far >= 1 && h('span', { class: 'num feed__far' }, `${Math.round(far)} m`)].filter(Boolean));
    row.line.className = `feed__line ${kind}`; row.t = 0; row.on = true; row.out = false; row.box.classList.remove('is-moving', 'is-out'); this.place(row, 0); row.box.hidden = false;
    if (!this.ui.prefs.ui.reducedMotion) row.line.animate([{ transform: 'translateX(2.5rem)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 180, easing: 'cubic-bezier(.2,.8,.2,1)' });
  },
  place(row, at) { if (at > 0) row.box.classList.add('is-moving'); row.at = at; row.box.style.transform = `translateY(${at * 2.5}rem)`; if (at >= ROWS - 1 && !row.out) row.t = Math.max(row.t, LIFE); },
  clear() { for (const r of this.rows) { r.on = false; r.t = 0; r.box.hidden = true; } },
  update(dt) {
    for (let i = 0; i < ROWS; i++) { const r = this.rows[i]; if (!r.on) continue; r.t += dt; if (r.t > LIFE && !r.out) { r.out = true; r.box.classList.add('is-out'); } if (r.t > LIFE + OUT) { r.on = false; r.box.hidden = true; } }
  },
});
