import { h } from '../shell/dom.js';
import { button, hint, tabs } from '../shell/components.js';
import { TABS, itemsOf, get, set, clean } from './schema.js';
import { row } from './controls.js';
import { createKeysPage, createBoard } from './keysPage.js';
import { perfPanel, autotune } from './perf.js';
import { createView, createHudSample } from './view.js';
import { addCrosshairTab, createCrossPreview } from './crosshairTab.js';
// The screen: options on a dark plate on the left, the running game with help and a live preview on the right.
export function createPage(ui, { binds, perf, adopt }) {
  const { ctx } = ui, { settings } = ctx, rows = [], pages = new Map(); let root, list, bar, reset, help, previews, tab = null, item = null, action = null, armed = 0, tuning = 0, keysPage, board, view, panel, sample, cross;
  const value = (it) => (it.live ? !!document.fullscreenElement : get(settings, it.path)), same = (it) => !it.path || it.live || value(it) === it.def;

  function change(it, v, final) {
    if (it.type === 'action') return it.run ? it.run(ui) : tune(it); if (it.live) return ui.flow.fullscreen(v);
    if (it.late && !final) { help.value.textContent = it.format(v); return; } v = clean(it, v); if (get(settings, it.path) === v) return;
    ui.prefs.commit((s) => set(s, it.path, v)); if (it.sound && final) ui.sound('click'); if (it.path === 'ui.scale') view.remeasure();
  }
  function refresh() {
    if (!root) return; for (const r of rows) { const why = r.item.off?.(settings); if (r.item.path) r.control.set(value(r.item)); r.control.enable(!why && !(tuning && r.item.type !== 'action')); r.el.classList.toggle('is-off', !!why); r.el.classList.toggle('is-changed', !same(r.item)); }
    keysPage.refresh(); board.mark(action); describe(); sample.update(); cross.draw();
  }

  // Right side: what the option under the pointer or the focus does.
  function describe() {
    const it = item, el = help; if (tab === 'tasten') { el.title.textContent = action ? binds.label(action) : 'Tasten'; el.value.textContent = action ? binds.of(action).map(ui.keys.name).join(' oder ') || 'nicht belegt' : ''; el.facts.replaceChildren();
      const ctrl = action && binds.of(action).some((c) => c.startsWith('Control')); el.text.textContent = ui.capturing ? 'Drücke eine Taste oder Maustaste. Esc bricht ab, Entf leert den Platz.' : ctrl ? 'Achtung: Strg zusammen mit W schließt in vielen Browsern die Seite. Sicherer ist eine andere Taste.' : 'Wähle links einen Platz und drücke die neue Taste. Jede Aktion kann zwei Tasten haben, jede Taste nur eine Aktion.'; el.warn.hidden = true; el.undo.hidden = !(action && binds.changed(action)); el.undoText.textContent = 'Auf Standard'; return; }
    if (!it) return; const why = it.off?.(settings), v = it.path ? value(it) : null, name = (x) => (it.format ? it.format(x) : it.options?.find(([o]) => o === x)?.[1] ?? '');
    el.title.textContent = it.label; el.value.textContent = it.path ? name(v) : ''; el.text.textContent = typeof it.text === 'function' ? it.text(settings) ?? '' : it.text ?? ''; el.warn.hidden = !why; el.warn.textContent = why || '';
    el.facts.replaceChildren(...(it.facts?.(settings) ?? []).map(([k, x]) => h('div', {}, h('dt', {}, k), h('dd', { class: 'num' }, x)))); el.undo.hidden = same(it); if (it.path && !it.live) el.undoText.textContent = `Auf Standard: ${name(it.def)}`;
  }
  function preview() { const kind = tab === 'tasten' ? 'keys' : item?.preview ?? null; for (const [k, p] of Object.entries(previews)) p.hidden = k !== kind; if (kind === 'view') view.show(item); else view.hide(); if (kind === 'cross') cross.draw(); }
  function point(node) {
    if (tuning || ui.capturing) return; const el = node.closest?.('.opt'); if (!el) return;
    if (tab === 'tasten') { const a = keysPage.action(el); if (a && a !== action) { action = a; board.mark(a); describe(); } return; }
    const r = rows.find((x) => x.el === el); if (!r || r.item === item) return; item = r.item; for (const x of rows) x.el.classList.toggle('is-here', x === r); describe(); preview();
  }

  function pick(id) {
    if (!list || (tuning && id !== tab)) return; keysPage.cancel(); tab = id; armed = 0; resetLabel(); for (const [k, p] of pages) p.hidden = k !== id; list.scrollTop = 0; action = null; item = null; root.dataset.tab = id; const t = TABS.find((x) => x.id === id), r = rows.find((x) => x.item === itemsOf(t)[0]);
    if (id === 'tasten') { keysPage.build(); board.relabel(); board.mark(null); } if (r) point(r.el); describe(); preview();
  }
  const step = (d) => { const i = TABS.findIndex((t) => t.id === tab); bar.select(TABS[(i + d + TABS.length) % TABS.length].id); ui.sound('click'); };
  const resetLabel = () => { if (reset) { reset.firstChild.textContent = armed ? 'Wirklich zurücksetzen?' : 'Bereich zurücksetzen'; reset.classList.toggle('is-armed', !!armed); } };
  function resetTab() {
    if (!armed) { armed = performance.now(); resetLabel(); return; } armed = 0; resetLabel();
    if (tab === 'tasten') binds.reset(); else ui.prefs.commit((s) => { for (const it of itemsOf(TABS.find((t) => t.id === tab))) if (it.path && !it.live) set(s, it.path, it.def); }); ui.notice('Standardwerte sind wieder aktiv.');
  }
  function undo() { if (tab !== 'tasten') { if (item && !same(item)) change(item, item.def, true); return; } if (action) ui.prefs.commit((s) => { delete s.binds[action]; }); }

  async function tune(it) {
    const r = rows.find((x) => x.item === it); if (tuning) { tuning = 0; return; } const run = (tuning = performance.now()); r.control.text('Abbrechen'); refresh(); let result = null;
    try { result = await autotune(ui, (t) => { if (tuning === run) { help.warn.hidden = false; help.warn.textContent = t; } }, () => tuning === run && ui.router.current === 'settings'); if (result) ui.notice(`Qualität „${result}“ passt zu deinem Rechner.`, 'info', 6); }
    catch (e) { console.error('[ui settings autotune]', e); ui.notice('Die Messung ist fehlgeschlagen. Deine Einstellung bleibt.', 'warn'); }
    tuning = 0; r.control.text(it.action); refresh();
  }

  function build() {
    rows.length = 0; pages.clear(); list.replaceChildren();
    for (const t of TABS) { const p = h('div', { class: 'page', role: 'tabpanel', 'aria-label': t.label, hidden: true }); pages.set(t.id, p); list.append(p); if (t.id === 'tasten') { p.append(keysPage.el); continue; }
      for (const g of t.groups) p.append(h('section', { class: 'group' }, h('h2', { class: 'group__title' }, g.title), g.items.map((it) => { const r = row(it, (v, final) => change(it, v, final)); rows.push(r); return r.el; }))); }
  }
  return {
    rebuild() { if (!root) return; build(); refresh(); pick(tab); },
    mount(el) {
      addCrosshairTab(ui, adopt); cross = createCrossPreview(ui); view = createView(ui); panel = perfPanel(ui, perf); sample = createHudSample(ui); board = createBoard(ui, binds); keysPage = createKeysPage(ui, binds, { onPick(a) { action = a; board.mark(a); describe(); }, onChange: refresh });
      const title = h('h2', {}), val = h('b', { class: 'num' }), text = h('p', {}), facts = h('dl', {}), warn = h('p', { class: 'help__warn', role: 'status' }), undoText = h('span', {}), undoB = h('button', { type: 'button', class: 'help__undo', 'data-sfx': 'click', onclick: undo }, undoText); help = { title, value: val, text, facts, warn, undo: undoB, undoText };
      previews = { view: view.el, perf: panel.el, hud: sample.el, cross: cross.el, keys: board.el }; list = h('div', { class: 'set__list' }); bar = tabs(TABS, pick, null); reset = button('Bereich zurücksetzen', resetTab);
      root = h('div', { class: 'set' }, h('div', { class: 'set__panel' }, h('header', { class: 'set__head' }, h('h1', { class: 'title' }, 'Einstellungen'), bar.el), list, h('footer', { class: 'set__foot' }, hint('Esc', 'Zurück', () => ui.back()), h('span', { class: 'hint' }, h('kbd', { class: 'key' }, 'Q'), h('kbd', { class: 'key' }, 'E'), h('span', {}, 'Bereich wechseln')), h('i', {}), reset)),
        h('aside', { class: 'set__side' }, h('div', { class: 'set__preview' }, Object.values(previews)), h('div', { class: 'help plate', 'aria-live': 'polite' }, h('div', { class: 'help__head' }, title, val), text, facts, warn, undoB)));
      build(); el.append(root); el.addEventListener('pointerover', (e) => point(e.target)); el.addEventListener('focusin', (e) => point(e.target));
      el.addEventListener('keydown', (e) => { if (ui.capturing || e.target.matches?.('input[type=text]') || e.repeat || e.ctrlKey || e.altKey) return; if (e.code === 'KeyQ') step(-1); else if (e.code === 'KeyE') step(1); });
      ui.on('settings:changed', refresh); document.addEventListener('fullscreenchange', refresh); ui.keys.watch(() => { if (tab === 'tasten') { board.relabel(); keysPage.refresh(); } });
    },
    enter({ tab: want } = {}) { refresh(); bar.select(TABS.some((t) => t.id === want) ? want : tab ?? 'grafik'); },
    leave() { keysPage.cancel(); tuning = 0; view.hide(); },
    back() { if (!tuning) return false; tuning = 0; return true; },
    update(dt) { if (armed && performance.now() - armed > 4000) { armed = 0; resetLabel(); } if (tab !== 'tasten' && item?.preview === 'perf') panel.update(dt); },
  };
}
