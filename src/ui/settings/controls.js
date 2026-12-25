import { h } from '../shell/dom.js';
import { clean } from './schema.js';
// Controls for one option. Each returns { el, set(value) } and calls change(value, final).
let serial = 0;
export function choice(item, change, labelId) {
  const buttons = item.options.map(([value, label]) => h('button', { type: 'button', class: 'seg', role: 'radio', 'data-sfx': 'click', onclick: () => change(value, true) }, label));
  return { el: h('div', { class: 'segs', role: 'radiogroup', 'aria-labelledby': labelId }, buttons), set(v) { item.options.forEach(([o], i) => buttons[i].setAttribute('aria-checked', String(o === v))); }, enable(on) { for (const b of buttons) b.disabled = !on; } };
}

export function slider(item, change, labelId) {
  const { min, max, step, log } = item, N = 1000, ratio = Math.log(max / Math.max(min, 1e-6));
  const toPos = (v) => (log ? Math.log(v / min) / ratio : (v - min) / (max - min)), fromPos = (p) => clean(item, log ? min * Math.exp(p * ratio) : min + p * (max - min));
  const range = h('input', { type: 'range', class: 'slide', min: 0, max: N, step: 1, 'aria-labelledby': labelId, style: { '--d': toPos(item.def) } });
  const field = h('input', { type: 'text', class: 'slide__value num', inputmode: 'decimal', autocomplete: 'off', spellcheck: 'false', 'aria-labelledby': labelId });
  let value = item.def;
  const show = (v) => { const p = toPos(v); range.value = Math.round(p * N); range.style.setProperty('--p', p); range.setAttribute('aria-valuetext', item.format(v)); if (document.activeElement !== field) field.value = item.format(v); };
  const take = (v, final) => { v = clean(item, v); if (v === value && !final) return; value = v; show(v); change(v, final); };
  range.addEventListener('input', () => take(fromPos(range.value / N), false)); range.addEventListener('change', () => take(value, true));
  range.addEventListener('keydown', (e) => { // exact steps instead of the thousandths of the track; Shift takes ten at a time
    const dir = { ArrowRight: 1, ArrowLeft: -1, PageUp: 10, PageDown: -10 }[e.code]; if (!dir) return; e.preventDefault(); const coarse = step * Math.max(1, Math.round((max - min) / 100 / step)); take(value + dir * (log ? step * Math.max(1, Math.round((value * 0.02) / step)) : coarse) * (e.shiftKey ? 5 : 1), true);
  });
  field.addEventListener('focus', () => field.select());
  field.addEventListener('blur', () => { const n = parseFloat(field.value.replace(',', '.').replace(/[^\d.+-]/g, '')); if (Number.isFinite(n) && field.value !== item.format(value)) take(n / (item.scale ?? 1), true); field.value = item.format(value); });
  field.addEventListener('keydown', (e) => { if (e.code === 'Enter' || e.code === 'NumpadEnter') { e.preventDefault(); field.blur(); range.focus(); } else if (e.code === 'Escape') { e.preventDefault(); e.stopPropagation(); field.value = item.format(value); range.focus(); } });
  return { el: h('div', { class: 'slider' }, range, field), set(v) { value = v; show(v); }, enable(on) { range.disabled = field.disabled = !on; } };
}

/** One line of the page: label left, control right. */
export function row(item, change) {
  const id = `set-${++serial}`, label = h('span', { class: 'opt__label', id }, item.label), control = item.type === 'slider' ? slider(item, change, id) : item.type === 'action' ? action(item, change) : choice(item, change, id);
  return { item, control, el: h('div', { class: 'opt', 'data-opt': item.path ?? item.id }, label, control.el) };
}
function action(item, change) { const b = h('button', { type: 'button', class: 'btn btn--plain', 'data-sfx': 'click', onclick: () => change(null, true) }, h('span', { class: 'btn__label' }, item.action)); return { el: b, set() {}, enable(on) { b.disabled = !on; }, text(t) { b.firstChild.textContent = t; } }; }
