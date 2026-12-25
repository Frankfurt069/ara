import { h, s } from '../shell/dom.js';
import { capture, blocked, SLOTS } from './binds.js';
// Page "Tasten": every action with two keys, and the drawing of keyboard and mouse beside it.
export function createKeysPage(ui, binds, { onPick, onChange }) {
  const el = h('div', { class: 'keys' }), rows = new Map(); let stop = null;
  function build() {
    rows.clear(); el.replaceChildren(...binds.groups().filter(([, l]) => l.length).map(([title, actions]) => h('section', { class: 'group' }, h('h2', { class: 'group__title' }, title), actions.map(line), title === 'Kampf' && fixed('Waffe wechseln', 'Mausrad'), title === 'Übersicht' && fixed('Pause', 'Esc'))));
    refresh();
  }
  const fixed = (label, key) => h('div', { class: 'opt opt--fixed' }, h('span', { class: 'opt__label' }, label), h('div', { class: 'caps' }, h('span', { class: 'cap cap--fixed' }, key), h('span', { class: 'cap cap--none' }, 'fest')));
  function line(action) {
    const label = binds.label(action), caps = Array.from({ length: SLOTS }, (_, slot) => { const b = h('button', { type: 'button', class: 'cap', 'data-sfx': 'click', onclick: () => ask(action, slot, b) }); return b; });
    const el = h('div', { class: 'opt', 'data-action': action }, h('span', { class: 'opt__label' }, label), h('div', { class: 'caps' }, caps)); rows.set(action, { el, caps, label }); return el;
  }
  function refresh() {
    for (const [a, r] of rows) {
      const list = binds.of(a); r.el.classList.toggle('is-changed', binds.changed(a)); r.el.classList.toggle('is-missing', binds.needed(a) && !list.length);
      r.caps.forEach((b, i) => { const code = list[i]; b.textContent = code ? ui.keys.name(code) : i && list.length ? '+' : 'nicht belegt'; b.classList.toggle('is-empty', !code); b.setAttribute('aria-label', `${r.label}, ${i ? 'zweite' : 'erste'} Taste: ${code ? ui.keys.name(code) : 'nicht belegt'}`); });
    }
  }
  function ask(action, slot, b) {
    stop?.(); b.classList.add('is-waiting'); b.textContent = 'Taste drücken'; onPick(action, true);
    stop = capture(ui, (code) => {
      stop = null; b.classList.remove('is-waiting');
      if (code === 'clear') binds.clear(action, slot);
      else if (code && blocked(code)) { ui.sound('error'); ui.notice(`${ui.keys.name(code)} geht nicht: ${blocked(code)}.`, 'warn'); }
      else if (code) { const from = binds.assign(action, slot, code); ui.sound('click'); if (from) ui.notice(`${ui.keys.name(code)} gehört jetzt zu „${binds.label(action)}“. ${binds.of(from).length ? `„${binds.label(from)}“ behält ${ui.keys.name(binds.of(from)[0])}.` : `„${binds.label(from)}“ hat keine Taste mehr.`}`, binds.of(from).length ? 'info' : 'warn', 6); }
      refresh(); onPick(action, false); onChange(); b.focus({ focusVisible: true });
    });
  }
  return { el, build, refresh, cancel: () => stop?.(), action: (node) => node.closest?.('[data-action]')?.dataset.action ?? null };
}

const K = (code, w = 1) => [code, w], letters = (str) => [...str].map((c) => K('Key' + c));
const BOARD = [
  [K('Backquote'), ...'1234567890'.split('').map((d) => K('Digit' + d)), K('Minus'), K('Equal'), K('Backspace', 2)],
  [K('Tab', 1.5), ...letters('QWERTYUIOP'), K('BracketLeft'), K('BracketRight'), K(null, 1.5)],
  [K('CapsLock', 1.75), ...letters('ASDFGHJKL'), K('Semicolon'), K('Quote'), K('Backslash'), K('Enter', 1.25)],
  [K('ShiftLeft', 1.25), K('IntlBackslash'), ...letters('ZXCVBNM'), K('Comma'), K('Period'), K('Slash'), K('ShiftRight', 2.75)],
  [K('ControlLeft', 1.5), K('MetaLeft', 1.25), K('AltLeft', 1.25), K('Space', 6.25), K('AltRight', 1.25), K('MetaRight', 1), K('ContextMenu', 1), K('ControlRight', 1.5)],
];
const SHORT = { Backspace: '←', Tab: 'Tab', CapsLock: '', Enter: '↵', ShiftLeft: '⇧', ShiftRight: '⇧', ControlLeft: 'Strg', ControlRight: 'Strg', AltLeft: 'Alt', AltRight: 'Alt Gr', Space: '', MetaLeft: '', MetaRight: '', ContextMenu: '' };
const FALLBACK = { Minus: 'ß', Equal: '´', BracketLeft: 'Ü', BracketRight: '+', Semicolon: 'Ö', Quote: 'Ä', Backslash: '#', IntlBackslash: '<', Comma: ',', Period: '.', Slash: '-', Backquote: '^' };
const MOUSE = { Mouse0: 'M4 26V20Q4 4 22 4v28H4z', Mouse2: 'M50 26V20Q50 4 32 4v28h18z', Mouse1: 'M24.5 9h5v17h-5z', Mouse4: 'M0 38h3v11H0z', Mouse3: 'M0 52h3v11H0z' };
/** Drawing of the whole layout: taken keys teal, the keys of the pointed action white. */
export function createBoard(ui, binds) {
  const keys = new Map();
  const board = BOARD.map((r) => h('div', { class: 'board__row' }, r.map(([code, w]) => { const e = h('span', { class: 'board__key', style: { '--w': w } }); if (code) keys.set(code, e); return e; })));
  const mouse = s('svg', { viewBox: '-1 2 56 88', class: 'board__mouse', 'aria-hidden': 'true' }, s('path', { d: 'M4 35h46v28q0 24-23 24T4 63z', class: 'board__body' }), Object.entries(MOUSE).map(([code, d]) => { const e = s('path', { d, class: 'board__button' }); keys.set(code, e); return e; }));
  const el = h('div', { class: 'board', 'aria-hidden': 'true' }, h('div', { class: 'board__keys' }, board), mouse);
  const relabel = () => { for (const [code, e] of keys) if (!code.startsWith('Mouse')) { const n = ui.keys.name(code); e.textContent = SHORT[code] ?? (n.length <= 2 ? n : FALLBACK[code] ?? ''); } };
  return { el, relabel, mark(action) { const on = new Set(action ? binds.of(action) : []); for (const [code, e] of keys) { e.classList.toggle('is-used', !!binds.owner(code)); e.classList.toggle('is-on', on.has(code)); } } };
}
