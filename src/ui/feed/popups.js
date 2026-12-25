import { kick, numberSlot } from '../hud/motion.js';
import { REASONS, SILENT } from './words.js';
// Points beside the crosshair. Everything within a short time adds up to one figure, with the reasons under it.
const LINES = 4, HOLD = 1.7, OUT = 0.3;
export const popupsWidget = () => ({
  slot: 'full', order: 5,
  mount(el, ui) {
    const { h, textSlot, flagSlot } = ui.dom; this.ui = ui; const sum = h('div', { class: 'num gain__sum' }), box = h('div', { class: 'gain' }, sum); this.box = box; el.append(box);
    this.lines = Array.from({ length: LINES }, () => { const line = h('div', { class: 'gain__line' }); box.append(line); return { el: line, set: textSlot(line), on: flagSlot(line, 'is-on'), reason: '', label: '', n: 0, rise: kick(line, [{ transform: 'translateX(-.75rem)', opacity: 0 }, { transform: 'none', opacity: 1 }], 160, ui) }; });
    this.setSum = numberSlot(sum, (n) => (n < 0 ? `−${ui.names.number(-n)}` : `+${ui.names.number(n)}`)); this.isOn = flagSlot(box, 'is-on'); this.isHead = flagSlot(box, 'is-head'); this.isLoss = flagSlot(box, 'is-loss');
    this.pop = kick(sum, [{ transform: 'scale(1.35)' }, { transform: 'none' }], 170, ui); this.t = 9; this.sum = 0; this.used = 0;
    ui.on('score', (e) => this.add(e ?? {})); ui.on('mode:start', () => this.clear()); ui.on('player:death', () => { this.t = Math.max(this.t, HOLD); });
  },
  add({ delta = 0, reason = '', label }) {
    if (!delta || (SILENT.has(reason) && !label)) return; if (this.t >= HOLD) this.clear();
    this.sum += delta; this.t = 0; this.setSum(this.sum); this.isLoss(this.sum < 0); if (reason === 'headshot') this.isHead(true); this.isOn(true); this.pop();
    const text = label ?? REASONS[reason]; if (!text) return; let line = null; for (let i = 0; i < this.used; i++) if (this.lines[i].label === text) line = this.lines[i];
    if (!line) { if (this.used === LINES) return; line = this.lines[this.used++]; line.label = text; line.n = 0; line.on(true); line.rise(); }
    line.n++; line.set(line.n > 1 ? `${text} × ${line.n}` : text);
  },
  clear() { this.sum = 0; this.used = 0; this.t = 9; this.isOn(false); this.isHead(false); for (const l of this.lines) l.on(false); },
  update(dt) { if (this.t >= 9) return; this.t += dt; if (this.t >= HOLD) this.isOn(false); if (this.t >= HOLD + OUT) this.clear(); },
});
