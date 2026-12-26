import * as THREE from 'three';
// Team modes: a sign with the name over every comrade, also through walls, and the name of an opponent under the crosshair.
// Whoever carries no sign is an opponent. Pooled elements, moved by transform only.
const MOST = 8, LOOK = 0.1, HOLD = 0.35, ABOVE = 0.16;
const at = new THREE.Vector3(), dir = new THREE.Vector3();
export const tagsWidget = () => ({
  slot: 'full', order: 1,
  mount(el, ui) {
    const { h, textSlot, flagSlot } = ui.dom; this.ui = ui;
    this.tags = Array.from({ length: MOST }, () => { const name = h('span'), box = h('div', { class: 'mate', hidden: true }, h('b', {}, name), h('i')); el.append(box); return { box, set: textSlot(name), hide: flagSlot(box, 'is-hidden'), far: flagSlot(box, 'is-far'), on: false, clear: true, alpha: -1 }; });
    const foe = h('div', { class: 'foe-name' }); el.append(foe); this.setFoe = textSlot(foe); this.showFoe = flagSlot(foe, 'is-on'); this.foeLeft = 0; this.wait = 0; this.next = 0;
  },
  put(t, on) { if (on !== t.on) t.box.hidden = !(t.on = on); },
  update(dt) {
    const { ctx } = this.ui, mates = ctx.ai?.sides ? ctx.ai.friends?.enemies : null, { camera: c } = ctx; let n = 0; this.wait -= dt; this.foeLeft -= dt;
    if (!mates) { if (this.used) { for (const t of this.tags) this.put(t, false); this.showFoe(false); this.used = false; } return; } this.used = true;
    const w = innerWidth, hgt = innerHeight, look = this.wait <= 0; if (look) this.wait = LOOK;
    for (let i = 0; i < mates.length && n < MOST; i++) {
      const m = mates[i]; if (!m.alive) continue; at.set(m.pos.x, m.pos.y + m.height + ABOVE, m.pos.z); const d = c.position.distanceTo(at); if (d < 0.9) continue; at.project(c); if (at.z > 1 || Math.abs(at.x) > 1.02 || Math.abs(at.y) > 1.02) continue;
      const t = this.tags[n++]; this.put(t, true); t.set(m.name ?? ''); if (look) t.clear = ctx.ai.sight.clear(c.position, m.eye); t.hide(!t.clear); t.far(d > 22);
      const mid = Math.hypot(at.x * w, at.y * hgt) / hgt, alpha = Math.round((mid < 0.12 ? 0.35 + (mid / 0.12) * 0.65 : 1) * 20) / 20; if (alpha !== t.alpha) t.box.style.opacity = t.alpha = alpha; // never in the way of the sights
      t.box.style.transform = `translate3d(${((at.x + 1) / 2 * w).toFixed(1)}px,${((1 - at.y) / 2 * hgt).toFixed(1)}px,0)`;
    }
    for (let i = n; i < MOST; i++) this.put(this.tags[i], false);
    if (look && ctx.player?.alive !== false) { c.getWorldDirection(dir); const wall = ctx.world?.raycast?.(c.position, dir, 80)?.distance ?? 80, hit = ctx.ai.hitTest(c.position, dir, wall); if (hit?.enemy && !ctx.ai.smoke?.hides(c.position, hit.point)) { this.setFoe(hit.enemy.name ?? ''); this.foeLeft = HOLD; } }
    this.showFoe(this.foeLeft > 0);
  },
});
