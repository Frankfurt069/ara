import { s } from '../shell/dom.js';
import { bar, corner, square, evenTo } from './shapes.js';
import { COLORS, shapeFor } from './options.js';
// The aiming marks: four strokes and a centre point. Geometry is laid out in whole device pixels and moves in whole device pixels, so it never blurs.
// Also used without the game, for a preview in the settings screen.
const AXIS = { bars: [[0, -1], [1, 0], [0, 1], [-1, 0]], corners: [[1, -1], [1, 1], [-1, 1], [-1, -1]] };
export class Reticle {
  constructor(host) {
    this.host = host; host.classList.add('reticle'); this.gap = -1; this.alpha = -1; this.foe = false; this.dir = AXIS.bars; this.dpr = 1; this.half = 0; this.key = '';
    this.marks = [0, 1, 2, 3].map(() => glyph('reticle__mark')); this.dot = glyph('reticle__dot'); host.append(...this.marks.map((m) => m.el), this.dot.el);
  }
  /** m = { w, h, dpr, rem } of the area whose middle is the aim point */
  layout(m, weapon, o, strong = false) {
    const key = `${m.w} ${m.h} ${m.dpr} ${m.rem} ${weapon} ${strong} ${o.style} ${o.color} ${o.size} ${o.thickness} ${o.dot} ${o.outline}`; if (key === this.key) return; this.key = key;
    const shape = (this.shape = shapeFor(weapon, o)), W = Math.round(m.w * m.dpr), H = Math.round(m.h * m.dpr), ox = (W % 2) / 2, oy = (H % 2) / 2, px = m.rem * m.dpr, x = Math.floor(W / 2) / m.dpr, y = Math.floor(H / 2) / m.dpr;
    const line = o.outline || strong ? Math.max(1, Math.round(px * 0.055)) * (strong ? 2 : 1) : 0, tx = evenTo(shape.thick * o.thickness * px, W % 2), ty = evenTo(shape.thick * o.thickness * px, H % 2);
    this.dpr = m.dpr; this.dir = AXIS[shape.kind]; this.ox = ox; this.oy = oy; this.thick = tx; this.gap = -1;
    this.marks.forEach((g, i) => { const l = shape.bars[i] * o.size * px, t = i % 2 ? ty : tx; g.place(x, y, m.dpr); g.draw(l > 0 ? (shape.kind === 'bars' ? bar(i, l, t, ox, oy) : corner(i, l, tx, 0, 0)) : '', line); });
    this.dot.place(x, y, m.dpr); this.dot.draw((o.dot || shape.always) && shape.dot ? square(evenTo(shape.dot * Math.max(1, o.thickness) * px, W % 2), ox, oy) : '', line);
    this.host.style.setProperty('--reticle', COLORS[o.color] ?? COLORS.salz);
  }
  /** gap in CSS pixels from the aim point to the inner end of the marks */
  pose(gap, alpha, foe = false) {
    const g = Math.max(Math.round(gap * this.dpr), this.thick + 1), a = Math.round(alpha * 50) / 50;
    if (g !== this.gap) { this.gap = g; for (let i = 0; i < 4; i++) { const d = this.dir[i]; this.marks[i].el.style.transform = `translate(${(d[0] * g) / this.dpr}px,${(d[1] * g) / this.dpr}px)`; } }
    if (a !== this.alpha) { this.host.style.opacity = a; if (a === 0 || this.alpha <= 0) this.host.style.visibility = a === 0 ? 'hidden' : 'visible'; this.alpha = a; }
    if (foe !== this.foe) { this.foe = foe; this.host.classList.toggle('is-foe', foe); }
  }
}
/** An SVG whose origin sits on the aim point and whose unit is one device pixel. */
export function glyph(cls, paths = 1) {
  const list = Array.from({ length: paths }, () => { const under = s('path', { class: 'glyph__line' }), over = s('path', { class: 'glyph__fill' }); return { under, over }; });
  const el = s('svg', { class: `glyph ${cls}`, 'aria-hidden': 'true' }, list.map((p, i) => s('g', { class: `v v${i}` }, p.under, p.over)));
  return { el, place(x, y, dpr) { el.style.left = x + 'px'; el.style.top = y + 'px'; el.style.width = el.style.height = 16 / dpr + 'px'; el.setAttribute('viewBox', '0 0 16 16'); },
    draw(d, line, i = 0) { const p = list[i]; p.under.setAttribute('d', d); p.over.setAttribute('d', d); p.under.setAttribute('stroke-width', line * 2); } };
}
