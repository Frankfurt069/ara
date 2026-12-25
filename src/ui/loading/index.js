import './style.css';
import { createProgress } from './progress.js';
import { TIPS, CONTROLS } from './tips.js';
import { ART } from './art.js';
// Loading screen: the yard of the salt works, one hint at a time, the player's own keys, and the progress as a travelling step in the salt-white plate.
// The picture is made by tools/ui/loading_art.py. Motion runs on transform and opacity only, so it goes on while the main thread builds the level.
const HOLD = 9000, SWAP = 260, LAST_TIP = 'ara.load.tip', LATER = { plate: 'KeyX' }; // the health system adds "plate" after this screen is up
const BASE = import.meta.env.BASE_URL, mb = (n) => Math.round(n / 1e6);

export function create(ui) {
  const { ctx } = ui, { h, textSlot, varSlot, flagSlot } = ui.dom, { wordmark } = ui.icons;
  const code = (a) => ctx.settings.binds?.[a]?.[0] ?? (Array.isArray(ctx.settings.binds?.[a]) ? null : ctx.input?.binds?.[a]?.[0] ?? LATER[a]);
  let view = null, timer = 0, tipAt = 0; const fixed = [], loose = []; // key caps of the overview and of the current hint

  const cap = (a, list) => { const el = h('kbd', { class: 'key' }); list.push({ a, set: textSlot(el) }); return el; };
  function refresh() { // keys can change while loading: the keyboard layout and the player's bindings arrive late
    for (const list of [fixed, loose]) for (const c of list) { const k = code(c.a); c.set(k ? ui.keys.name(k) : '–'); }
    if (view) for (const { row, actions } of view.rows) row.hidden = !actions.some(code);
  }
  const usable = () => TIPS.filter((t) => [...t.matchAll(/\{(\w+)\}/g)].every((m) => code(m[1])));
  const sentence = (t) => t.split(/(\{\w+\})/).map((x) => (x[0] === '{' ? cap(x.slice(1, -1), loose) : x));
  function nextTip(first) {
    const list = usable(); if (!list.length) return; const text = list[tipAt++ % list.length]; try { localStorage.setItem(LAST_TIP, tipAt % TIPS.length); } catch { /* storage can be blocked */ }
    const put = () => { loose.length = 0; view.tip.replaceChildren(...sentence(text)); refresh(); view.tip.classList.remove('is-out'); }; if (first) put(); else { view.tip.classList.add('is-out'); setTimeout(put, SWAP); }
  }

  function paint(s) {
    if (!view) return; const p = Math.floor(s.value * 100 + 1e-6); view.fill(s.value); view.percent(String(p)); if (view.last !== p) view.bar.setAttribute('aria-valuenow', (view.last = p));
    view.stage(s.label); view.slow(s.stalled); const have = mb(s.bytes), all = mb(s.totalBytes); view.amount(s.stalled ? 'Das dauert länger als sonst. Prüf deine Verbindung, falls es so bleibt.' : have ? (all > have ? `${have} von ${all} MB` : `${have} MB`) : ''); refresh();
  }
  const progress = createProgress({ events: ctx.events, tier: () => ctx.settings.quality ?? 'high', change: paint });

  function controls() {
    const rows = [], line = ([label, actions]) => { const row = h('li', {}, h('span', { class: 'load__keys' }, actions.map((a) => cap(a, fixed))), label); rows.push({ row, actions }); return row; };
    const move = h('div', { class: 'load__move' }, ['forward', 'left', 'back', 'right'].map((a) => { const k = cap(a, fixed); k.classList.add(`is-${a}`); return k; }), h('span', {}, 'Bewegen'));
    return [rows, h('div', { class: 'load__controls', role: 'group', 'aria-label': 'Steuerung' }, move, CONTROLS.map((g) => h('ul', {}, g.map(line))))];
  }

  ui.screen('loading', {
    mount(el) {
      const src = (w) => `${BASE}${ART.path}-${w}.webp`, img = h('img', { alt: '', decoding: 'async', fetchpriority: 'high', sizes: 'max(100vw, 180vh)', srcset: ART.widths.map((w) => `${src(w)} ${w}w`).join(', '), src: src(ART.widths.at(-1)), onload: () => img.classList.add('is-in') });
      const percent = h('span'), stage = h('span'), amount = h('span'), tip = h('p', { class: 'load__tip' }), fill = h('div', { class: 'load__fill' }), [rows, keys] = controls();
      const bar = h('div', { class: 'load__edge', role: 'progressbar', 'aria-label': 'Ladefortschritt', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': 0 }, fill);
      const amountRow = h('p', { class: 'load__amount' }, amount);
      el.classList.add('load'); el.append(
        h('div', { class: 'load__art', style: { 'background-image': `url(${ART.tiny})` } }, img), h('div', { class: 'load__shade' }), wordmark('load__mark'),
        h('div', { class: 'load__place' }, h('h1', {}, 'Salzwerk'), tip),
        h('div', { class: 'load__plate on-salt' }, bar, h('div', { class: 'load__state' }, h('p', { class: 'load__percent num' }, percent, h('span', { class: 'load__unit' }, '%')), h('div', { class: 'load__what' }, h('p', { class: 'load__stage' }, stage), amountRow)), keys));
      view = { tip, bar, rows, last: -1, fill: varSlot(fill, '--p'), percent: textSlot(percent), stage: textSlot(stage), amount: textSlot(amount), slow: flagSlot(amountRow, 'is-slow') };
      try { tipAt = +localStorage.getItem(LAST_TIP) || 0; } catch { /* storage can be blocked */ } nextTip(true); paint(progress.state);
    },
    enter() { refresh(); clearInterval(timer); timer = setInterval(() => nextTip(false), HOLD); },
    update() { progress.finish(); }, // the game loop runs: everything is loaded and the first picture is drawn
    leave() { clearInterval(timer); progress.finish(); },
  });
  ui.keys.watch(refresh); progress.begin('ui');
  return { progress: progress.state };
}
