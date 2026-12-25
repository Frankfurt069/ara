import { scrub, numberSlot } from './motion.js';
// North is -Z. The tape covers -60 to 420 degrees, so it never has to jump inside the window.
const SPAN = 120, UNIT = 4.8 /* 1/16 rem per degree */, NAMES = { 0: 'N', 45: 'NO', 90: 'O', 135: 'SO', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' }, DEG = 180 / Math.PI;
const MARKS = 8, LIFE = 2.6;
const ZONES = { Verladestrasse: 'Verladestraße', Foerderbruecke: 'Förderbrücke' };
const turn = (d) => { d %= 360; return d < 0 ? d + 360 : d; };

function tape(s) {
  const w = (360 + SPAN) * UNIT, labels = []; let thin = '', bold = '';
  for (let d = -60; d <= 420; d += 5) {
    const x = Math.round((d + 60) * UNIT) + 0.5, at = turn(d); if (at % 45 === 0) bold += `M${x} 0V13`; else thin += `M${x} 0V${at % 15 === 0 ? 9 : 5}`;
    if (at % 45 === 0) labels.push(s('text', { x, y: 33, class: at % 90 ? 'hud-tape__half' : 'hud-tape__main' }, NAMES[at])); else if (at % 15 === 0) labels.push(s('text', { x, y: 27, class: 'hud-tape__deg' }, String(at)));
  }
  return s('svg', { class: 'hud-tape', viewBox: `0 0 ${w} 40`, 'aria-hidden': 'true' }, s('path', { d: thin, class: 'hud-tape__thin' }), s('path', { d: bold, class: 'hud-tape__bold' }), labels);
}

export const compassWidget = () => ({
  slot: 'top',
  mount(el, ui) {
    const { h, s, textSlot } = ui.dom; this.ctx = ui.ctx; el.classList.add('hud-compass');
    const strip = tape(s), read = h('span', { class: 'num' }), zone = h('span', { class: 'hud-compass__zone' }), lane = h('div', { class: 'hud-compass__marks' });
    el.append(h('div', { class: 'hud-compass__window' }, strip), lane, h('i', { class: 'hud-compass__pin' }), h('div', { class: 'hud-compass__read' }, read), zone);
    this.turnTo = scrub(strip, { transform: 'translate3d(0,0,0)' }, { transform: 'translate3d(-108rem,0,0)' });
    this.setRead = numberSlot(read, (n) => String(n).padStart(3, '0')); this.setZone = textSlot(zone); this.zoneWait = this.readWait = 0;
    this.marks = Array.from({ length: MARKS }, () => { const dot = h('i'), box = h('div', { class: 'hud-foe' }, dot); lane.append(box); return { x: 0, z: 0, left: 0, enemy: null, live: false, move: scrub(box, { transform: 'translate3d(0,0,0)' }, { transform: 'translate3d(36rem,0,0)' }), fade: scrub(dot, { opacity: 0 }, { opacity: 1 }) }; });
    // A shot gives the shooter away: the mark stays where the shot came from and fades.
    ui.on('enemy:fire', (e) => { const pos = e?.pos; if (!pos) return; const m = this.pick(e.enemy ?? null); m.x = pos.x; m.z = pos.z; m.left = LIFE; m.enemy = e.enemy ?? null; });
    const clear = () => { for (const m of this.marks) { m.left = 0; m.enemy = null; m.fade(0); } }; ui.on('mode:start', clear); ui.on('player:respawn', clear);
  },
  pick(enemy) { let best = this.marks[0]; for (const m of this.marks) { if (enemy && m.enemy === enemy) return m; if (m.left < best.left) best = m; } return best; },
  update(dt) {
    const { ctx } = this, p = ctx.player; if (!p?.pos) return; const head = turn(-(p.yaw ?? 0) * DEG);
    this.turnTo(head / 360);
    if ((this.readWait -= dt) <= 0) { this.readWait = 0.05; this.setRead(Math.round(head) % 360); } // nobody reads figures faster than that
    if ((this.zoneWait -= dt) <= 0) { this.zoneWait = 0.25; const z = ctx.world?.zoneAt?.(p.pos) ?? ''; this.setZone(ZONES[z] ?? z); }
    // The last two of a wave stay marked, so nobody has to search the whole map for them.
    const hud = ctx.mode?.hud, foes = ctx.ai?.enemies; if (foes && hud?.phase === 'wave' && hud.enemiesLeft > 0 && hud.enemiesLeft <= 2) for (let i = 0; i < foes.length; i++) { const f = foes[i]; if (f.alive === false || !f.pos) continue; const m = this.pick(f); m.enemy = f; m.x = f.pos.x; m.z = f.pos.z; m.left = Math.max(m.left, 1); }
    for (let i = 0; i < MARKS; i++) {
      const m = this.marks[i]; if (m.left <= 0) continue; m.left -= dt; if (m.enemy?.alive === false) m.left = Math.min(m.left, 0.25);
      let d = turn(Math.atan2(m.x - p.pos.x, p.pos.z - m.z) * DEG - head); if (d > 180) d -= 360; const edge = Math.abs(d) > SPAN / 2;
      m.move((Math.max(-SPAN / 2, Math.min(SPAN / 2, d)) + SPAN / 2) / SPAN); m.fade(Math.min(1, Math.max(0, m.left)) * (edge ? 0.5 : 1)); if (m.left <= 0) m.enemy = null;
    }
  },
});
