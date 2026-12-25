import { kick, numberSlot } from '../hud/motion.js';
// Announcements under the compass, and the last three seconds before a wave. Texts come from the mode through "mode:announce".
const LEAST = 1.3, SWAP = 0.16, QUEUE = 3;
export const announceWidget = () => ({
  slot: 'full', order: 6,
  mount(el, ui) {
    const { h, textSlot, flagSlot } = ui.dom; this.ui = ui; this.queue = []; this.now = null; this.t = 0; this.round = this.bonus = null; this.second = 0;
    const no = h('div', { class: 'num call__no' }), title = h('div', { class: 'call__title' }), text = h('div', { class: 'call__text' }), gain = h('div', { class: 'num call__gain' }), body = h('div', { class: 'call__body' }, h('div', {}, title, text), gain), box = h('div', { class: 'call', role: 'status' }, no, h('div', { class: 'call__cut' }, body));
    const digit = h('div', { class: 'num count__no' }), label = h('div', { class: 'count__label' }), count = h('div', { class: 'count' }, digit, label); el.append(h('div', { class: 'call__place' }, box), count);
    Object.assign(this, { box, no, text, gain, setNo: textSlot(no), setTitle: textSlot(title), setText: textSlot(text), setGain: textSlot(gain), isOn: flagSlot(box, 'is-on'), setDigit: numberSlot(digit), setLabel: textSlot(label), isCount: flagSlot(count, 'is-on') });
    this.enter = [kick(no, [{ transform: 'translateY(-1.5rem)', opacity: 0 }, { transform: 'none', opacity: 1 }], 260, ui), kick(body, [{ transform: 'translateX(-102%)' }, { transform: 'none' }], 420, ui)]; this.beat = kick(digit, [{ transform: 'scale(1.5)', opacity: 0 }, { transform: 'none', opacity: 1 }], 240, ui);
    // These come in the same call as the announcement they belong to, just before it.
    ui.on('round:start', (e) => { this.round = e; }); ui.on('round:end', (e) => { this.bonus = e; });
    ui.on('mode:announce', (e) => this.push(e ?? {})); for (const name of ['mode:start', 'mode:end', 'ui:quit']) ui.on(name, () => this.clear());
  },
  push({ title = '', text = '', kind = 'info', seconds = 3.5 }) {
    const r = this.round, b = this.bonus, item = { title: r?.name || title, no: r ? String(r.round) : '', text: text || (r?.enemies ? `${r.enemies} Gegner` : ''), kind, seconds, gain: b?.bonus ? `+${this.ui.names.number(b.bonus)}` : '' };
    if (b?.flawless) item.text = `Ohne Treffer. ${item.text}`; this.round = this.bonus = null; if (this.queue.length === QUEUE) this.queue.shift(); this.queue.push(item);
  },
  show(m) {
    this.now = m; this.t = 0; this.setNo(m.no); this.no.hidden = !m.no; this.setTitle(m.title); this.setText(m.text); this.text.hidden = !m.text; this.setGain(m.gain); this.gain.hidden = !m.gain; this.box.dataset.kind = m.kind; this.isOn(true); for (const go of this.enter) go();
    this.ui.sound(m.kind === 'warn' ? 'warn' : 'announce');
  },
  clear() { this.queue.length = 0; this.now = this.round = this.bonus = null; this.isOn(false); this.isCount(false); this.second = 0; },
  update(dt) {
    const m = this.now, hud = this.ui.ctx.mode?.hud; this.t += dt;
    const left = hud && (hud.phase === 'prep' || hud.phase === 'break') && hud.timer > 0 && hud.timer <= 3 && this.ui.ctx.player?.alive !== false ? Math.ceil(hud.timer) : 0;
    if (m && (this.t > m.seconds || ((this.queue.length || left) && this.t > LEAST))) { this.now = null; this.t = 0; this.isOn(false); } else if (!m && this.queue.length && this.t > SWAP) this.show(this.queue.shift());
    if (this.now) return this.isCount(false); if (left !== this.second) { this.second = left; if (left) { this.setDigit(left); this.setLabel(hud.roundName ? `Schicht ${hud.round}: ${hud.roundName}` : ''); this.beat(); this.ui.sound('count'); } } this.isCount(left > 0);
  },
});
