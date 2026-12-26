import { drawMagazine } from './cartridges.js';
import { ATTACHMENTS } from '../../weapons/attachments/catalog.js';
import { scrub, kick, numberSlot } from './motion.js';
const MODE = { auto: 'Automatik', semi: 'Einzelfeuer' }, ACTION = { pump: 'Pumpe', bolt: 'Repetierer' };
const PIN = 'M5 2.6a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zm0 1.3a1.2 1.2 0 1 1 0 2.4 1.2 1.2 0 0 1 0-2.4zM8.4 2.6H15l4.4 4.2 1.3 8.2-1.7.3-1.2-7.6L14.4 4.6H8.4z';
const FRAG = PIN + 'M8.6 5.4h5v2.3h-5zM8 8.5h6.2c1.6 1 2.6 2.3 3 3.9H5c.4-1.6 1.4-2.9 3-3.9zM4.8 13.3h12.6c.1 1.3 0 2.4-.3 3.5h-12c-.3-1.1-.4-2.2-.3-3.5zM5.4 17.7h11.4c-.6 1.6-1.7 2.9-3.2 3.8H8.6c-1.5-.9-2.6-2.2-3.2-3.8z';
// Canister with a flat lever along its side.
const SMOKE = 'M8.2 2.4h8.4l2.2 2.4v10.4l-1.8.5V5.6l-1.1-1.3H8.2zM8.6 5.4h5v1.7h-5zM5.8 8h9.4l.8 1.3v1.1H5v-1.1zM5 11.4h11v6.8H5zM5 19.2h11v1.2l-.8 1.1H5.8L5 20.4z';

export const ammoWidget = () => ({
  slot: 'bottom-right',
  mount(el, ui) {
    const { h, s, textSlot, flagSlot } = ui.dom, { ctx } = ui; this.ctx = ctx; this.ui = ui; el.classList.add('hud-ammo');
    const strip = () => { const path = s('path', { fill: 'currentColor' }), svg = s('svg', { class: 'hud-mag__row', 'aria-hidden': 'true' }, path); return { svg, path }; };
    this.empty = strip(); this.full = strip();
    const inner = h('div', { class: 'hud-mag__inner' }, this.full.svg), cut = h('div', { class: 'hud-mag__cut' }, inner), load = h('div', { class: 'hud-mag__load' });
    const now = h('span', { class: 'num hud-ammo__now' }), rest = h('span', { class: 'num hud-ammo__rest' }), name = h('span', { class: 'hud-ammo__name' }), mode = h('span', { class: 'hud-ammo__mode' });
    const statusText = h('span', {}), key = ui.components.keycap(ui, 'reload'), status = (this.status = h('div', { class: 'hud-ammo__status', hidden: true }, key, statusText)); this.key = key;
    const item = (kind, d, action) => {
      const count = h('span', { class: 'num' }), box = h('span', { class: 'hud-kit' }, s('svg', { viewBox: '0 0 24 24', class: 'hud-kit__icon', 'aria-hidden': 'true' }, s('path', { d, fill: 'currentColor', 'fill-rule': 'evenodd' })), count, h('span', { class: 'data hud-kit__key' }));
      return { kind, last: null, box, key: box.lastChild, action, set: numberSlot(count), none: flagSlot(box, 'is-none'), bump: kick(box, [{ transform: 'translateY(-.4rem)' }, { transform: 'none' }], 260, ui) };
    };
    this.kits = [item('frag', FRAG, 'grenade'), item('smoke', SMOKE, 'tactical')];
    const other = h('span', { class: 'hud-kit hud-kit--weapon' }, h('span', {}), h('span', { class: 'data hud-kit__key' })); this.other = other; this.setOther = textSlot(other.firstChild);
    // What can be switched on this weapon: the sight in use and the lamp or laser. A phone has no keys: there the finger on the word does it.
    const chip = (action) => { const text = h('span', {}), key = h('span', { class: 'data hud-kit__key' }), box = h('span', { class: 'hud-kit hud-switch', hidden: true }, text, key); return { box, key, action, set: textSlot(text), off: flagSlot(box, 'is-off'), bump: kick(box, [{ transform: 'translateY(-.3rem)' }, { transform: 'none' }], 220, ui), said: null }; };
    this.sight = chip('sight'); this.lamp = chip('light'); this.note = h('span', { class: 'hud-switch__note', hidden: true }); this.noteT = 0; const tell = (t) => { this.note.textContent = t; this.note.hidden = false; this.noteT = 2.2; };
    ui.on('weapon:sight', (e) => (e.sight ? this.sight.bump() : tell('Kein zweites Visier montiert'))); ui.on('weapon:light', (e) => (e.device ? this.lamp.bump() : tell('Keine Lampe montiert')));
    const switches = h('div', { class: 'hud-ammo__switch' }, this.note, this.sight.box, this.lamp.box);
    if (ctx.mobile) addEventListener('pointerdown', (e) => { if (ctx.state === 'playing') for (const c of [this.sight, this.lamp]) { if (c.box.hidden) continue; const r = c.box.getBoundingClientRect(); if (e.clientX > r.left - 6 && e.clientX < r.right + 6 && e.clientY > r.top - 10 && e.clientY < r.bottom + 10) ctx.input.tap(c.action); } }, { passive: true });
    el.append(switches, status, h('div', { class: 'hud-ammo__head' }, mode, name), h('div', { class: 'hud-ammo__count' }, now, rest),
      (this.mag = h('div', { class: 'hud-mag' }, this.empty.svg, cut, load)), h('div', { class: 'hud-ammo__kit' }, other, this.kits.map((k) => k.box)));
    const label = () => { for (const k of [...this.kits, this.sight, this.lamp]) k.key.textContent = ui.keys.forAction(k.action); this.relabel = true; }; label(); ui.keys.watch(label);
    this.setNow = numberSlot(now); this.setRest = numberSlot(rest); this.setName = textSlot(name); this.setMode = textSlot(mode); this.setStatus = textSlot(statusText);
    // The frame moves right while its content moves left by the same amount: the row stays still and is cut from the left.
    const a = scrub(cut, { transform: 'translate3d(0,0,0)' }, { transform: 'translate3d(100%,0,0)' }), b = scrub(inner, { transform: 'translate3d(0,0,0)' }, { transform: 'translate3d(-100%,0,0)' });
    this.setUsed = (v) => { a(v); b(v); }; this.setLoad = scrub(load, { transform: 'scaleX(0)' }, { transform: 'none' });
    this.isLow = flagSlot(el, 'is-low'); this.isDry = flagSlot(el, 'is-dry'); this.isLoading = flagSlot(el, 'is-loading'); this.isNone = flagSlot(el, 'is-unarmed');
    const shot = kick(now, [{ transform: 'translateY(-.14rem) scale(1.035)' }, { transform: 'none' }], 110, ui), swap = kick(el, [{ transform: 'translateX(1.25rem)', opacity: 0.2 }, { transform: 'none', opacity: 1 }], 240, ui), dry = kick(now, [{ transform: 'translateX(-.35rem)' }, { transform: 'translateX(.25rem)' }, { transform: 'none' }], 160, ui);
    ui.on('weapon:fire', shot); ui.on('weapon:switch', swap); ui.on('weapon:empty', dry);
    this.pop = kick(rest, [{ transform: 'translateY(-.4rem)' }, { transform: 'none' }], 280, ui); ui.on('mode:supply', this.pop);
    // Fallback clock for a weapon system that only sends the event.
    this.reload = { t: 0, length: 0 }; ui.on('weapon:reload', (e) => { if (e?.phase === 'start') { this.reload.t = 0; this.reload.length = e.duration ?? 0; } else if (e?.phase === 'end' || e?.phase === 'cancel') this.reload.length = 0; });
  },
  show(weapon, id, size) {
    this.weapon = weapon; this.id = id; this.size = size; const m = drawMagazine(id, size);
    for (const { svg, path } of [this.empty, this.full]) { svg.setAttribute('viewBox', `0 0 ${m.width} ${m.height}`); path.setAttribute('d', m.path); }
    this.mag.style.width = `${m.width / 16}rem`;
    const stats = weapon?.stats; this.setName(this.ui.names.weaponName(weapon)); this.setMode(ACTION[stats?.action] ?? MODE[stats?.mode] ?? '');
  },
  showOther(slot, index) {
    this.slot = slot; this.relabel = false; this.setOther(slot ? this.ui.names.weaponName(slot) : ''); this.other.lastChild.textContent = slot ? this.ui.keys.forAction(index === 0 ? 'weapon1' : 'weapon2') : ''; this.other.hidden = !slot;
  },
  update(dt) {
    const w = this.ctx.weapons, cur = w?.current, id = cur?.id ?? (typeof cur === 'string' ? cur : null); this.isNone(!id); if (!id) return;
    const ammo = w.ammo ?? 0, rest = w.reserve ?? 0, size = cur.stats?.mag ?? (id === this.id ? Math.max(this.size, ammo) : Math.max(ammo, 1));
    if (cur !== this.weapon || size !== this.size) this.show(cur, id, size);
    this.setNow(ammo); this.setRest(rest); this.setUsed(1 - Math.min(1, ammo / size));
    const m = w.machine, r = this.reload; if (r.length) { r.t += dt; if (r.t > r.length + 0.5) r.length = 0; }
    const loading = m ? m.action === 'reload' : r.length > 0, low = ammo <= (size <= 8 ? 1 : size * 0.25);
    this.isLoading(loading); this.setLoad(loading ? (m ? m.progress : r.t / r.length) : 0); this.isLow(low); this.isDry(ammo === 0);
    const say = loading ? 'Lädt nach' : ammo + rest === 0 ? 'Keine Munition' : low && rest > 0 ? 'Nachladen' : ''; if (say !== this.said) { this.said = say; this.status.hidden = !say; this.key.hidden = say !== 'Nachladen'; this.setStatus(say); }
    const g = w.sight, many = (cur.stats?.sights?.length ?? 0) > 1, seen = many ? `${ATTACHMENTS[g.id].name}${ATTACHMENTS[g.id].sight.steps.length > 1 ? `, ${g.mag}×` : ''}` : ''; if (seen !== this.sight.said) { this.sight.said = seen; this.sight.box.hidden = !many; this.sight.set(seen); }
    const em = w.emitters, dev = em?.device, lit = dev ? `${dev === 'laser' ? 'Laser' : 'Lampe'} ${em.on ? 'an' : 'aus'}` : ''; if (lit !== this.lamp.said) { this.lamp.said = lit; this.lamp.box.hidden = !dev; this.lamp.set(lit); this.lamp.off(!!dev && !em.on); }
    if (this.noteT > 0 && (this.noteT -= dt) <= 0) this.note.hidden = true;
    const slots = w.slots; let other = null, at = 0; if (slots) for (let i = 0; i < slots.length; i++) if (slots[i] !== cur && slots[i] !== id) { other = slots[i]; at = i; break; }
    if (other !== this.slot || this.relabel) this.showOther(other, at);
    for (let i = 0; i < 2; i++) { const k = this.kits[i], n = w.grenades?.[k.kind]; if (n === k.last) continue; if (k.last != null) k.bump(); k.last = n; k.set(n ?? 0); k.none(!n); k.box.hidden = n === undefined; }
  },
});
