// "[E] ..." for the action behind the interact key, from ctx.mode.hud.hint.
export const hintWidget = () => ({
  slot: 'bottom', order: 10, hz: 10,
  mount(el, ui) { const { h, textSlot, flagSlot } = ui.dom, text = h('span', {}); this.ctx = ui.ctx; el.classList.add('hud-hint'); el.append(ui.components.keycap(ui, 'interact'), text); this.setText = textSlot(text); this.isOn = flagSlot(el, 'is-on'); },
  update() { const p = this.ctx.player, t = (p?.alive !== false && this.ctx.mode?.hud?.hint) || ''; if (t) this.setText(t); this.isOn(t); },
});
