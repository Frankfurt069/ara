import * as THREE from 'three';
// Marks at places of the level: ctx.mode.hud.marks = [{ pos, label, on }]. At the edge of the picture they show the direction. Moved by transform only.
const MOST = 3, at = new THREE.Vector3(), EDGE = 0.86;
export const marksWidget = () => ({
  slot: 'full', order: 2,
  mount(el, ui) {
    const { h, s, textSlot, flagSlot } = ui.dom; this.ui = ui;
    this.items = Array.from({ length: MOST }, () => { const name = h('b'), far = h('span', { class: 'num' }), box = h('div', { class: 'goal', hidden: true }, s('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, s('path', { class: 'goal__plate', d: 'M0 0H18V6H24V24H0z' }), s('path', { class: 'goal__sign', d: 'M4.5 9.5H16V12H4.5zM4.5 13.5H19.5V20H4.5zM10.5 13.5V16.5H13.5V13.5z', 'fill-rule': 'evenodd' })), h('span', { class: 'goal__text' }, name, far)); el.append(box); return { box, name: textSlot(name), far: textSlot(far), edge: flagSlot(box, 'is-edge'), on: false }; });
  },
  update() {
    const { ctx } = this.ui, marks = ctx.mode?.hud?.marks, c = ctx.camera, w = innerWidth, hgt = innerHeight;
    for (let i = 0; i < MOST; i++) {
      const t = this.items[i], m = marks?.[i], on = !!m?.on && ctx.player?.alive !== false; if (on !== t.on) t.box.hidden = !(t.on = on); if (!on) continue;
      const d = c.position.distanceTo(m.pos); at.copy(m.pos).applyMatrix4(c.matrixWorldInverse); const behind = at.z > -0.2; at.applyMatrix4(c.projectionMatrix); let { x, y } = at; if (behind) { x = -x; y = -Math.abs(y) - 1; }
      const out = behind || Math.abs(x) > EDGE || Math.abs(y) > EDGE * 0.85; if (out) { const k = Math.max(Math.abs(x) / EDGE, Math.abs(y) / (EDGE * 0.85), 1e-3); x /= k; y /= k; }
      t.edge(out); t.name(m.label); t.far(`${Math.max(1, Math.round(d))} m`); t.box.style.transform = `translate3d(${((x + 1) / 2 * w).toFixed(1)}px,${((1 - y) / 2 * hgt).toFixed(1)}px,0)`;
    }
  },
});
