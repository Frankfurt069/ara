// "[E] ..." for the action behind the interact key, from ctx.mode.hud.hint.
export const hintWidget = () => ({
  slot: 'bottom', order: 10, hz: 10,
  mount(el, ui) { const { h, textSlot, flagSlot } = ui.dom, text = h('span', {}); this.ctx = ui.ctx; el.classList.add('hud-hint'); el.append(ui.components.keycap(ui, 'interact'), text); this.setText = textSlot(text); this.isOn = flagSlot(el, 'is-on'); this.shown = '';
    // On a phone the text itself is the button. The HUD takes no touches, so the finger is found by its place.
    const { input, mobile } = ui.ctx; if (mobile) { el.classList.add('is-touch'); addEventListener('pointerdown', (e) => { if (!this.shown || this.ctx.state !== 'playing') return; const r = el.getBoundingClientRect(); if (e.clientX > r.left && e.clientX < r.right && e.clientY > r.top - 6 && e.clientY < r.bottom + 6) input.tap('interact'); }, { passive: true }); } },
  update() { const p = this.ctx.player, t = (p?.alive !== false && this.ctx.mode?.hud?.hint) || ''; this.shown = t; if (t) this.setText(t); this.isOn(t); },
});
