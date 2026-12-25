import { level, scrub, kick, numberSlot } from './motion.js';
const CELLS = 5;
export const vitalsWidget = () => ({
  slot: 'bottom-left',
  mount(el, ui) {
    const { h, s, flagSlot } = ui.dom; this.ctx = ui.ctx; el.classList.add('hud-vitals');
    const now = h('span', { class: 'num hud-vitals__now' }), plate = h('span', { class: 'num hud-vitals__plate' }), fill = h('i', { class: 'hud-gauge__fill' }), lost = h('i', { class: 'hud-gauge__lost' }), cells = Array.from({ length: CELLS }, () => h('i', {}));
    const flash = h('i', { class: 'hud-gauge__flash' });
    el.append(now, h('div', { class: 'hud-vitals__bars' },
      (this.armorRow = h('div', { class: 'hud-armor' }, s('svg', { viewBox: '0 0 20 24', class: 'hud-armor__icon', 'aria-hidden': 'true' }, s('path', { d: 'M1 1h13v4h5v9.5L10 23 1 14.5z', fill: 'currentColor' })), h('div', { class: 'hud-armor__cells' }, cells.map((c) => h('span', {}, c))), plate)),
      h('div', { class: 'hud-gauge' }, lost, fill, flash), h('div', { class: 'hud-gauge__scale' }, h('i'), h('i'), h('i'), h('i'), h('i'))));
    this.setNow = numberSlot(now); this.setPlate = numberSlot(plate); this.setFill = level(fill); this.setLost = level(lost); this.setFlash = scrub(flash, { opacity: 0 }, { opacity: 1 }); this.cells = cells.map(level);
    this.isLow = flagSlot(el, 'is-low'); this.isBare = flagSlot(this.armorRow, 'is-bare'); this.isDown = flagSlot(el, 'is-down');
    this.lag = 1; this.wait = 0; this.last = 1; this.heat = 0; this.maxArmor = 50;
    const hurt = kick(el, [{ transform: 'translate(-.5rem,.12rem)' }, { transform: 'translate(.3rem,0)' }, { transform: 'none' }], 200, ui), broke = kick(this.armorRow, [{ transform: 'translateY(.35rem)', opacity: 0.2 }, { transform: 'none', opacity: 1 }], 320, ui);
    this.broke = broke; ui.on('player:hurt', () => { hurt(); this.heat = 1; }); ui.on('player:respawn', () => { this.lag = 1; this.heat = 0; });
  },
  update(dt) {
    const p = this.ctx.player; if (!p) return; const max = p.maxHealth ?? 100, hp = Math.max(0, Math.min(1, (p.health ?? max) / max)), armor = Math.max(0, p.armor ?? 0);
    if (hp < this.last) this.wait = 0.45; this.last = hp;
    if (hp >= this.lag) this.lag = hp; else if ((this.wait -= dt) <= 0) { this.lag += (hp - this.lag) * (1 - Math.exp(-9 * dt)); if (this.lag - hp < 0.002) this.lag = hp; }
    if (this.heat > 0) this.heat = Math.max(0, this.heat - dt * 4);
    this.setNow(Math.ceil(hp * max - 1e-6)); this.setFill(hp); this.setLost(this.lag); this.setFlash(this.heat * 0.8); this.isLow(hp <= 0.35); this.isDown(hp === 0);
    this.maxArmor = p.maxArmor ?? Math.max(this.maxArmor, armor); const part = (armor / this.maxArmor) * CELLS; for (let i = 0; i < CELLS; i++) this.cells[i](part - i);
    const shown = Math.ceil(armor - 1e-6); if (shown === 0 && this.shown > 0) this.broke(); this.shown = shown; this.setPlate(shown); this.isBare(shown === 0);
  },
});
