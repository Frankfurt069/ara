import { s } from '../shell/dom.js';
import { band, pointer } from './shapes.js';
// Where damage comes from. Each source keeps its place in the world, so the wedge turns with the player's view until it fades.
const MAX = 6, HOLD = 0.85, OUT = 0.75, RADIUS = 10.5, MERGE = 0.3, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)); let serial = 0;
export class DamageDirection {
  constructor(host) {
    host.classList.add('hurt'); this.host = host; this.calm = false; this.rem = 16; this.ring = null; const id = `hurt-glow-${++serial}`;
    this.pool = Array.from({ length: MAX }, (_, i) => {
      const glow = s('path', { fill: `url(#${id}-${i})` }), stops = [[0, .55], [.35, .24], [.7, .06], [1, 0]].map(([offset, a]) => s('stop', { offset, 'stop-color': 'var(--mark-foe)', 'stop-opacity': a })), grad = s('radialGradient', { id: `${id}-${i}`, gradientUnits: 'userSpaceOnUse', cx: 0, cy: 0, r: 1 }, stops);
      const edge = s('path', { class: 'hurt__edge' }), body = s('path', { class: 'hurt__body' }), el = s('svg', { class: 'glyph hurt__wedge', 'aria-hidden': 'true' }, s('defs', null, grad), glow, edge, body);
      host.append(el); return { el, glow, grad, edge, body, on: false, x: 0, z: 0, enemy: null, amount: 0, t: 0, all: false, alpha: -1, turn: 9, push: -1, heavy: null };
    });
  }
  layout(m) { this.rem = m.rem; for (const w of this.pool) { w.el.style.left = m.w / 2 + 'px'; w.el.style.top = m.h / 2 + 'px'; w.el.style.width = w.el.style.height = m.rem + 'px'; w.el.setAttribute('viewBox', '0 0 1 1'); w.heavy = null; w.push = -1; } }
  // rem units. A long middle piece, two short ones beside it and an arrow head; heavy hits are wider and thicker.
  shape(w, heavy) {
    if (w.heavy === heavy) return; w.heavy = heavy; const all = w.all, half = all ? 0.62 : heavy ? 0.5 : 0.36, thick = all ? 0.16 : heavy ? 0.5 : 0.32, cut = half * 0.62, gap = 0.018, profile = (a) => thick * (0.12 + 0.88 * Math.cos((a / half) * Math.PI * 0.5) ** 1.2);
    const d = band(RADIUS, -cut, cut, profile) + band(RADIUS, cut + gap, half, profile) + band(RADIUS, -half, -cut - gap, profile) + (all ? '' : pointer(RADIUS + thick + 0.22, heavy ? 1.15 : 0.9, heavy ? 0.62 : 0.48)), rx = RADIUS * half * 1.15, ry = heavy ? 4.6 : 3.2;
    w.edge.setAttribute('d', d); w.body.setAttribute('d', d); w.glow.setAttribute('d', band(RADIUS, -half * 1.3, half * 1.3, () => ry + 1)); w.grad.setAttribute('gradientTransform', `translate(0 ${-RADIUS}) scale(${rx} ${ry})`);
  }
  /** from: world position or nothing (fall damage): then marks appear on all sides. */
  hurt(amount, from, enemy, view) {
    if (!(amount > 0)) return; if (!from) { for (let i = 0; i < 4; i++) this.put(amount, i * Math.PI / 2, null, true, view); return; }
    this.put(amount, 0, enemy ?? null, false, view, from);
  }
  put(amount, side, enemy, all, view, from) {
    let w = null, oldest = this.pool[0], goal = all ? side : this.angle(from.x, from.z, view);
    for (const c of this.pool) {
      if (!c.on) { if (oldest.on) oldest = c; continue; } if (oldest.on && c.t > oldest.t) oldest = c;
      if (c.all === all && ((enemy && c.enemy === enemy) || Math.abs(wrap((all ? c.x : this.angle(c.x, c.z, view)) - goal)) < MERGE)) w = c;
    }
    const again = !!w; w ??= oldest; w.amount = again ? Math.min(100, w.amount * Math.max(0, 1 - w.t) + amount) : amount; w.on = true; w.enemy = enemy; if (w.all !== all) { w.all = all; w.heavy = null; } w.t = again ? 0.03 : 0;
    if (all) w.x = side; else { w.x = from.x; w.z = from.z; } this.shape(w, w.amount >= 30); this.draw(w, view);
  }
  angle(x, z, v) { x -= v.x; z -= v.z; if (x * x + z * z < 1e-4) return 0; const sn = Math.sin(v.yaw), cs = Math.cos(v.yaw); return Math.atan2(x * cs - z * sn, -x * sn - z * cs); }
  clear() { for (const w of this.pool) { w.on = false; w.enemy = null; this.fade(w, 0); } }
  update(dt, view) { for (const w of this.pool) if (w.on) { w.t += dt; this.draw(w, view); } }
  fade(w, a) { a = Math.round(a * 50) / 50; if (a === w.alpha) return; if (a === 0 || w.alpha <= 0) w.el.style.visibility = a === 0 ? 'hidden' : 'visible'; w.alpha = a; w.el.style.opacity = a; }
  draw(w, view) {
    const end = Math.max(0, w.t - HOLD) / OUT; if (end >= 1) { w.on = false; w.enemy = null; this.fade(w, 0); return; }
    const a = Math.round((w.all ? w.x : this.angle(w.x, w.z, view)) * 500) / 500, k = this.calm ? 1 : Math.min(1, w.t / 0.11), push = Math.round((1 - k) ** 3 * 1.6 * this.rem * 2) / 2;
    if (a !== w.turn || push !== w.push) { w.turn = a; w.push = push; w.el.style.transform = `rotate(${a}rad) translateY(${push}px)`; }
    this.fade(w, (1 - end) ** 1.6 * Math.min(1, 0.84 + w.amount / 150));
  }
}
