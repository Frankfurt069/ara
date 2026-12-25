import { compare } from './stats.js';
// The data sheet on the right: bars with real values, hits needed by distance, recoil picture. Built once, later only values change.
const PLOT = 100, STEPS = [2, 4, 8, 16, 32];

export function createSheet(ui, metrics) {
  const { h, s, textSlot, varSlot, flagSlot } = ui.dom, slot = (el) => [el, textSlot(el)];
  const rows = metrics.map((m) => {
    const [value, setValue] = slot(h('span', { class: 'spec__value num' })), [delta, setDelta] = slot(h('span', { class: 'spec__delta num' })), base = h('span', { class: 'spec__fill' }), diff = h('span', { class: 'spec__diff' });
    const el = h('li', { class: 'spec' }, h('span', { class: 'spec__label' }, m.label), delta, value, h('span', { class: 'spec__bar', 'aria-hidden': 'true' }, base, diff));
    return { el, setValue, setDelta, base: varSlot(base, '--w'), at: varSlot(diff, '--x'), size: varSlot(diff, '--w'), good: flagSlot(el, 'is-better'), bad: flagSlot(el, 'is-worse') };
  });
  const [mag, setMag] = slot(h('dd', { class: 'num' })), [reserve, setReserve] = slot(h('dd', { class: 'num' })), [mode, setMode] = slot(h('dd', {})), [note, setNote] = slot(h('p', { class: 'spec-sheet__note' })), [step, setStep] = slot(h('p', { class: 'data' }));
  const strip = h('div', { class: 'hits__strip' }), hitsLabel = textSlotEl(), ghost = s('g', { class: 'recoil__ghost' }), dots = s('g', { class: 'recoil__dots' }), grid = s('g', { class: 'recoil__grid' });
  function textSlotEl() { const el = h('h3', {}), set = textSlot(el); return { el, set }; }
  const el = h('section', { class: 'spec-sheet on-salt', 'aria-label': 'Werte der Waffe' },
    h('header', { class: 'spec-sheet__head' }, h('h2', {}, 'Werte'), note), h('ul', { class: 'spec-sheet__rows' }, rows.map((r) => r.el)),
    h('div', { class: 'hits' }, hitsLabel.el, strip, h('div', { class: 'hits__axis data', 'aria-hidden': 'true' }, [0, 20, 40, 60].map((d) => h('span', { style: { left: `${(d / 60) * 100}%` } }, d ? `${d} m` : '0')))),
    h('div', { class: 'spec-sheet__pair' }, h('dl', { class: 'ammo-facts' }, h('div', {}, h('dt', {}, 'Magazin'), mag), h('div', {}, h('dt', {}, 'Reserve'), reserve), h('div', {}, h('dt', {}, 'Feuerart'), mode)),
      h('figure', { class: 'recoil' }, s('svg', { viewBox: `0 0 ${PLOT} ${PLOT}`, role: 'img', 'aria-label': 'Rückstoßbild' }, grid, ghost, dots), h('figcaption', {}, h('h3', {}, 'Rückstoß'), step))));

  const draw = (g, pts, scale, line) => { const p = pts.map(([x, y]) => [PLOT / 2 + (x / scale) * PLOT, PLOT - 8 - (y / scale) * PLOT]); g.replaceChildren(...(line && p.length > 1 ? [s('path', { d: 'M' + p.map((q) => q.map((n) => n.toFixed(2)).join(' ')).join('L') })] : []), ...p.map(([x, y], i) => s('circle', { cx: x.toFixed(2), cy: y.toFixed(2), r: i ? 2.5 : 3.6 }))); };
  let lastHits = '';
  return { el,
    /** now: what is shown; from: what it is compared with (or null); text: the line that explains the comparison. */
    show(now, from, text) {
      const c = from ? compare(from, now) : null; setNote(text ?? '');
      now.rows.forEach((r, i) => { const o = rows[i], b = from ? from.rows[i].bar : r.bar, d = c?.[i], on = !!d && !d.same; o.setValue(r.text); o.setDelta(on ? `${d.change > 0 ? '+' : '−'}${Math.abs(d.change) || 1}${r.id === 'control' ? '' : ' %'}` : ''); o.base(Math.min(b, r.bar)); o.at(Math.min(b, r.bar)); o.size(on ? Math.abs(b - r.bar) : 0); o.good(on && d.better); o.bad(on && !d.better); });
      setMag(from && from.mag !== now.mag && from.id === now.id ? `${from.mag} → ${now.mag}` : String(now.mag)); setReserve(from && from.reserve !== now.reserve && from.id === now.id ? `${from.reserve} → ${now.reserve}` : String(now.reserve)); setMode(now.mode);
      hitsLabel.set(now.stats.pellets > 1 ? 'Schüsse bis zum Ausschalten, volle Garbe' : 'Körpertreffer bis zum Ausschalten'); const key = JSON.stringify(now.hits);
      if (key !== lastHits) { lastHits = key; strip.replaceChildren(...now.hits.map(({ from: a, to: b, hits }) => h('span', { class: `hits__part num${hits > 3 ? ' is-weak' : ''}`, title: `${a} bis ${b} m: ${hits} Treffer`, style: { 'flex-grow': b - a, '--k': `${Math.max(12, 100 - (hits - 1) * 17)}%` } }, b - a >= 3 ? hits : ''))); }
      const reach = Math.max(...[now, from].filter(Boolean).flatMap((q) => q.recoil.map(([x, y]) => Math.max(y * 1.12, Math.abs(x) * 2.3)))), scale = STEPS.find((q) => q >= reach) ?? reach, cell = scale / 4;
      grid.replaceChildren(s('path', { d: [1, 2, 3].map((i) => `M${(PLOT / 4) * i} 0V${PLOT}M0 ${PLOT - 8 - (PLOT / 4) * (i - 1)}H${PLOT}`).join('') })); setStep(`1 Feld = ${String(cell).replace('.', ',')}°`);
      draw(dots, now.recoil, scale, true); draw(ghost, from && from.id === now.id ? from.recoil : [], scale, false);
    } };
}
