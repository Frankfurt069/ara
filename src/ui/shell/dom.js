// Small DOM helpers. The *Slot helpers touch the DOM only when a value really changed, so they are safe to call every frame.
const SVG = 'http://www.w3.org/2000/svg';
function fill(el, props, children) {
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.setAttribute('class', v);
    else if (k === 'style' && typeof v === 'object') for (const [p, x] of Object.entries(v)) el.style.setProperty(p, x);
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat(Infinity)) if (c != null && c !== false) el.append(c.nodeType ? c : String(c));
  return el;
}
/** h('button', { class: 'btn', onclick }, 'Text', child) */
export const h = (tag, props, ...children) => fill(document.createElement(tag), props, children);
export const s = (tag, props, ...children) => fill(document.createElementNS(SVG, tag), props, children);

/** const set = textSlot(el); set(30) writes a single text node, and only on change. */
export function textSlot(el) { const node = document.createTextNode(''); el.replaceChildren(node); let last; return (v) => { if (v !== last) { last = v; node.data = v; } }; }
/** const set = varSlot(el, '--fill'); numbers are rounded to 3 decimals. */
export function varSlot(el, name, unit = '') { let last; return (v) => { const x = typeof v === 'number' ? Math.round(v * 1000) / 1000 : v; if (x !== last) { last = x; el.style.setProperty(name, x + unit); } }; }
/** const set = flagSlot(el, 'is-low'); set(true) */
export function flagSlot(el, cls) { let last; return (v) => { v = !!v; if (v !== last) { last = v; el.classList.toggle(cls, v); } }; }
/** Restarts a CSS animation class without forcing layout. */
export function pulse(el, cls) { el.classList.remove(cls); requestAnimationFrame(() => el.classList.add(cls)); }
