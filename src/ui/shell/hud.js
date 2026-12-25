import { h } from './dom.js';
// HUD frame: nine slots inside a safe area plus a full-size layer. Widgets are updated only while the HUD is visible.
export const SLOTS = ['top-left', 'top', 'top-right', 'left', 'center', 'right', 'bottom-left', 'bottom', 'bottom-right'];
export function createHud(ui, layer) {
  const { ctx } = ui, slots = { full: h('div', { class: 'hud__full' }) }, widgets = new Map(), frame = h('div', { class: 'hud__frame' });
  for (const name of SLOTS) frame.append((slots[name] = h('div', { class: `hud__slot hud__slot--${name}`, 'data-slot': name })));
  layer.append(slots.full, frame);
  const fail = (w, e) => { w.broken = true; console.error(`[ui widget ${w.name}]`, e); ctx.errors?.push({ name: `ui/${w.name}`, message: String(e?.stack || e) }); };
  return { slots, widgets,
    /** widget('ammo', { slot, order, hz, mount(el, ui), update(dt, t) }); hz 0 = every frame. Returns { el, show(bool), remove() }. */
    widget(name, { slot = 'full', order = 0, hz = 0, mount, update } = {}) {
      widgets.get(name)?.remove(); const el = h('div', { class: 'hud__widget', 'data-widget': name, style: { order } }), w = { name, el, update, step: hz ? 1 / hz : 0, acc: 1, shown: true, broken: false };
      w.show = (v) => { v = !!v; if (v !== w.shown) { w.shown = v; el.hidden = !v; } }; w.remove = () => { el.remove(); widgets.delete(name); };
      try { mount?.(el, ui); } catch (e) { fail(w, e); } (slots[slot] ?? slots.full).append(el); widgets.set(name, w); return w;
    },
    update(dt, t) {
      if (ui.root.dataset.hud === 'off') return;
      for (const w of widgets.values()) { if (!w.update || w.broken) continue; w.acc += dt; if (w.acc < w.step) continue; const d = w.acc; w.acc = 0; try { w.update(w.step ? d : dt, t); } catch (e) { fail(w, e); } }
    } };
}
