import { TABS, itemsOf } from './schema.js';
// Builds the page "Fadenkreuz" from the options the crosshair module publishes (ui.modules.crosshair.OPTIONS and DEFAULTS, stored in settings.ui.crosshair).
const TEXT = {
  style: 'Je Waffe passt sich die Form der Waffe in deiner Hand an. Die anderen Formen bleiben immer gleich.', color: 'Wähle eine Farbe, die sich vom hellen Salz und vom Rost abhebt.', size: 'Länge der Striche.', thickness: 'Breite der Striche und des Punktes.', opacity: 'Wie kräftig das Fadenkreuz erscheint.',
  dot: 'Punkt genau in der Mitte.', outline: 'Dunkler Rand, damit das Fadenkreuz vor hellem Himmel lesbar bleibt.', dynamic: 'Die Striche stehen am Rand des Bereichs, in dem deine Schüsse landen. Aus lässt sie still stehen.', enemyTint: 'Wechselt die Farbe, sobald du auf einen Gegner zielst.',
  hitMarker: 'Kurzes Zeichen in der Mitte, wenn du triffst.', damageDirection: 'Zeigt am Rand der Mitte, woher ein Schuss kam.',
};
const SHORT = { 'Passend zur Waffe': 'Je Waffe' }, MORE = new Set(['hitMarker', 'damageDirection', 'enemyTint', 'dynamic']);
export function addCrosshairTab(ui, adopt) {
  const m = ui.modules.crosshair; if (!m?.OPTIONS || !m.DEFAULTS || TABS.some((t) => t.id === 'fadenkreuz')) return;
  const off = (s) => s.crosshair === false && 'Das Fadenkreuz ist ausgeschaltet.', percent = (v) => `${Math.round(v * 100)} %`, look = [], more = [];
  for (const [key, o] of Object.entries(m.OPTIONS)) {
    const def = m.DEFAULTS[key], base = { path: `ui.crosshair.${key}`, label: o.label, def, text: TEXT[key] ?? '', preview: 'cross', off: key === 'hitMarker' || key === 'damageDirection' ? undefined : off };
    const item = o.values ? { ...base, type: 'choice', options: Object.entries(o.values).map(([v, l]) => [v, SHORT[l] ?? l]) } : typeof def === 'boolean' ? { ...base, type: 'switch', options: [[false, 'Aus'], [true, 'An']] } : { ...base, type: 'slider', min: o.min, max: o.max, step: o.step, format: percent, scale: 100 };
    adopt(item); (MORE.has(key) ? more : look).push(item);
  }
  const game = TABS.find((t) => t.id === 'spiel'); for (const g of game?.groups ?? []) { const i = g.items.findIndex((x) => x.path === 'crosshair'); if (i >= 0) look.unshift({ ...g.items.splice(i, 1)[0], preview: 'cross' }); }
  TABS.splice(TABS.findIndex((t) => t.id === 'zugang'), 0, { id: 'fadenkreuz', label: 'Fadenkreuz', groups: [{ title: 'Aussehen', items: look }, { title: 'Verhalten', items: more }].filter((g) => itemsOf({ groups: [g] }).length) });
}
/** Live picture of the crosshair, drawn by the crosshair module itself in front of the running game. */
export function createCrossPreview(ui) {
  const el = ui.dom.h('div', { class: 'cross' }); let p = null;
  return { el, draw() { const m = ui.modules.crosshair; if (!m?.preview || el.hidden || !el.isConnected) return; try { p ??= m.preview(el); p.draw(); el.classList.toggle('is-none', ui.ctx.settings.crosshair === false); } catch (e) { console.error('[ui settings crosshair]', e); } } };
}
