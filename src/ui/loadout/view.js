import { ALL, PRIMARY, SECONDARY, isPrimary, groups, attachment, sheet, effects, toggle } from './stats.js';
import { createModels } from './models.js';
import { createScene } from './scene.js';
import { createSilhouettes } from './silhouettes.js';
import { createSheet } from './sheet.js';
import { FINISHES } from '../../weapons/attachments/index.js';
import { finishMaps } from '../../weapons/attachments/registry.js';
// What sits in a place when no attachment is chosen: the factory part, or nothing.
const BARE = { muzzle: 'Standard', barrel: 'Standard', magazine: 'Standard', stock: 'Standard', under: 'Ohne', side: 'Ohne', canted: 'Ohne', optic: 'Offene Visierung' };
/** Finishes with own textures; a weapon without them shows no choice. */
const paints = (id) => Object.keys(FINISHES).filter((f) => f === 'werk' || finishMaps(id, f, 'main').length);

const LINES = {
  falk7: 'Ruhig auf mittlere Entfernung, ohne echte Schwäche.', wespe9: 'Schnell im Anschlag und stark auf kurze Entfernung.', brecher12: 'Aus der Nähe reicht oft ein Schuss. Danach musst du durchladen.',
  lanze338: 'Ein Körpertreffer genügt. Braucht Ruhe und Abstand.', amboss6: 'Viel Munition und viel Wirkung, dafür schwer und langsam.', dorn45: 'Schneller gezogen, als die Hauptwaffe nachgeladen ist.',
  keiler762: 'Schwere Treffer auf jede Entfernung, dafür kräftiger Rückstoß.', natter57: 'Sehr hohe Feuerrate und schnell in der Hand.', marder308: 'Zwei Treffer genügen. Jeder Schuss will gezielt sein.', hammer44: 'Sechs schwere Schüsse, danach langes Nachladen.',
};
export function createView(ui, kit) {
  const { h, textSlot, flagSlot } = ui.dom, { button, hint } = ui.components, { icon } = ui.icons, { ctx } = ui;
  let scene = null, models = null, pictures = null, specs = null, root = null, space = null, viewed = null, open = false, late = null, preview = null, startButton = null, title, kind, line, wait, strip, row, note, slot = 'optic';
  const rack = new Map(), marks = new Map(), options = new Map(), tabs = new Map(), point = { x: 0, y: 0 };

  function mount(el) {
    models = createModels(ctx); scene = createScene(ui, models); pictures = createSilhouettes(ctx, models); specs = createSheet(ui, sheet(ALL[0]).rows);
    const heading = (id, text) => h('h2', { class: 'rack__head', id }, text), list = (id, ids) => h('div', { class: 'rack__list', role: 'group', 'aria-labelledby': id }, ids.map(gun));
    title = h('h1', { class: 'lo__name' }); kind = h('p', { class: 'lo__kind' }); line = h('p', { class: 'lead' }); wait = h('p', { class: 'lo__wait', role: 'status', hidden: true }, 'Waffe wird geladen');
    space = h('div', { class: 'lo__space' }); strip = h('div', { class: 'slots', role: 'tablist', 'aria-label': 'Plätze für Aufsätze' }); row = h('div', { class: 'parts__row', role: 'tabpanel', id: 'lo-parts' }); note = h('p', { class: 'lo__note', hidden: true }, 'Änderungen gelten ab dem nächsten Einsatz.');
    startButton = button('Einsatz starten', () => ui.flow.start(), { kind: 'main', iconName: 'forward' });
    root = h('div', { class: 'lo' }, h('div', { class: 'lo__area' }), h('div', { class: 'lo__marks', 'aria-hidden': 'true' }),
      h('aside', { class: 'rack', 'aria-label': 'Waffen' }, h('p', { class: 'title' }, 'Ausrüstung'), heading('rack-1', 'Primärwaffe'), list('rack-1', PRIMARY), heading('rack-2', 'Sekundärwaffe'), list('rack-2', SECONDARY)),
      h('header', { class: 'lo__head' }, title, kind, line), space, wait, specs.el, h('div', { class: 'lo__strip' }, strip, row),
      h('footer', { class: 'lo__foot' }, hint('Esc', 'Zurück', () => ui.back()), hint('Maus', 'Ziehen zum Drehen, Rad für die Nähe'), hint(turnKeys(), 'Drehen'), h('span', { class: 'lo__fill' }), note, startButton));
    el.append(root); pointer(root.firstChild); addEventListener('resize', () => { if (open) requestAnimationFrame(measure); });
  }
  const turnKeys = () => { const a = h('kbd', { class: 'key' }), set = () => { a.textContent = `${ui.keys.name('KeyQ')} ${ui.keys.name('KeyE')}`; }; set(); ui.keys.watch(set); return a; };

  function gun(id) {
    const shape = h('span', { class: 'gun__shape' }), b = h('button', { type: 'button', class: 'gun', 'data-sfx': 'click', onclick: () => choose(id) }, shape, h('span', { class: 'gun__name' }, ui.names.weaponName(id)), h('span', { class: 'gun__kind' }, ui.names.weaponKind(id)), h('span', { class: 'gun__tag' }, icon('check')));
    watchPreview(b, () => { if (id !== viewed && isPrimary(id) === isPrimary(viewed)) specs.show(sheet(id, kit.parts(id)), sheet(viewed, kit.parts(viewed)), `${ui.names.weaponName(id)} statt ${ui.names.weaponName(viewed)}`); });
    rack.set(id, { b, shape, viewed: flagSlot(b, 'is-viewed'), carried: flagSlot(b, 'is-carried') }); return b;
  }
  // Mouse and keyboard focus show the same preview.
  function watchPreview(b, on, off) { const start = () => { preview = b; on(); }, stop = () => { if (preview !== b) return; preview = null; off?.(); values(); }; b.addEventListener('pointerenter', start); b.addEventListener('pointerleave', stop); b.addEventListener('focus', () => { if (b.matches(':focus-visible')) start(); }); b.addEventListener('blur', stop); }

  /** The sheet in its resting state: the weapon as it is, compared with the bare weapon. */
  function values() { const list = kit.parts(viewed); specs.show(sheet(viewed, list), list.length ? sheet(viewed) : null, list.length ? 'Wirkung der Aufsätze' : ''); }
  function state() {
    const c = kit.carried, list = kit.parts(viewed); for (const [id, r] of rack) { const on = id === c.primary || id === c.secondary; r.viewed(id === viewed); r.carried(on); r.b.setAttribute('aria-pressed', String(on)); r.b.toggleAttribute('data-first', id === viewed); }
    for (const [a, b] of options) b.setAttribute('aria-pressed', String(list.includes(a))); for (const [k, m] of marks) { const a = list.find((x) => attachment(x).kind === k); m.on(!!a); m.text(a ? attachment(a).name : m.label); m.part = a; const t = tabs.get(k); if (t) { t.on(!!a); t.text(a === 'kimme' ? 'Kimme' : a ? attachment(a).name : BARE[k] ?? 'Ohne'); } }
    const f = tabs.get('finish'); if (f) { const now = kit.finish(viewed); f.on(now !== 'werk'); f.text(FINISHES[now].name); for (const [a, b] of options) if (a in FINISHES) b.setAttribute('aria-pressed', String(a === now)); }
  }
  function choose(id) { kit.carry(id); if (id !== viewed) { view(id); document.activeElement?.blur?.(); rack.get(id).b.focus({ preventScroll: true }); } preview = null; state(); values(); }
  function view(id) {
    viewed = id; title.textContent = ui.names.weaponName(id); kind.textContent = ui.names.weaponKind(id); line.textContent = LINES[id] ?? '';
    marks.clear(); tabs.clear(); const layer = root.children[1], list = groups(id); layer.replaceChildren();
    for (const g of list) {
      const text = h('span', { class: 'mark-label' }), el = h('div', { class: 'anchor' }, h('i'), text); layer.append(el); marks.set(g.kind, { el, label: g.label, text: textSlot(text), on: flagSlot(el, 'is-on'), near: flagSlot(el, 'is-near'), seen: flagSlot(el, 'is-seen'), part: null, x: NaN, y: NaN });
const now = h('span', { class: 'slot__now' }), t = h('button', { type: 'button', role: 'tab', class: 'slot', 'aria-controls': 'lo-parts', 'data-sfx': 'click', onclick: () => { pick(id, g.kind); state(); } }, h('span', { class: 'slot__name' }, g.label), now);
      tabs.set(g.kind, { el: t, text: textSlot(now), on: flagSlot(t, 'is-on'), options: g.options }); t.addEventListener('pointerenter', () => marks.get(g.kind)?.near(true)); t.addEventListener('pointerleave', () => marks.get(g.kind)?.near(false));
    }
    if (paints(id).length > 1) { const now = h('span', { class: 'slot__now' }), t = h('button', { type: 'button', role: 'tab', class: 'slot', 'aria-controls': 'lo-parts', 'data-sfx': 'click', onclick: () => { pick(id, 'finish'); state(); } }, h('span', { class: 'slot__name' }, 'Lackierung'), now); tabs.set('finish', { el: t, text: textSlot(now), on: flagSlot(t, 'is-on'), options: paints(id) }); }
    strip.replaceChildren(...[...tabs.values()].map((t) => t.el)); pick(id, tabs.has(slot) ? slot : list[0]?.kind); clearTimeout(late); late = setTimeout(() => { wait.hidden = false; }, 500); const mine = id;
    scene.setWeapon(id, kit.parts(id)).catch((e) => { console.error('[loadout]', e); ui.notice('Das Modell konnte nicht geladen werden.', 'warn'); }).then(() => { if (viewed === mine) { clearTimeout(late); wait.hidden = true; } }); requestAnimationFrame(measure);
  }
  /** Shows the attachments of one place. Only one place is open at a time, so every card has room for its text. */
  function pick(id, kindId) { if (!kindId) { row.replaceChildren(); return; } slot = kindId; options.clear(); for (const [k, t] of tabs) t.el.setAttribute('aria-selected', String(k === kindId)); if (kindId === 'finish') { row.replaceChildren(...tabs.get(kindId).options.map((f) => paint(id, f))); row.setAttribute('aria-label', 'Lackierung'); return; } row.replaceChildren(...tabs.get(kindId).options.map((a) => option(id, kindId, a))); row.setAttribute('aria-label', attachment(tabs.get(kindId).options[0]) ? marks.get(kindId).label : ''); }
  function paint(id, f) {
    const b = h('button', { type: 'button', class: 'part', 'data-sfx': 'click', onclick: () => { kit.paint(id, f); scene.model?.weapon.setFinish(f).catch((e) => console.warn('[loadout] finish', e)); state(); } }, h('span', { class: 'part__name' }, FINISHES[f].name, icon('check')), h('span', { class: 'part__text' }, FINISHES[f].text)); options.set(f, b); return b;
  }
  function option(id, kindId, a) {
    const all = effects(id, a), pick = [all.find((e) => e.good), all.find((e) => !e.good)].filter(Boolean);
    const b = h('button', { type: 'button', class: 'part', 'data-sfx': 'click', title: all.map((e) => e.text).join('\n'), onclick: () => { scene.equip(kit.toggle(id, a)); state(); values(); } }, h('span', { class: 'part__name' }, attachment(a).name, icon('check')), pick.map((e) => h('span', { class: `part__effect ${e.good ? 'is-good' : 'is-bad'}` }, e.text)));
    watchPreview(b, () => { const now = kit.parts(id), next = toggle(id, now, a); scene.focus(kindId, a); marks.get(kindId)?.near(true); specs.show(sheet(id, next), sheet(id, now), `${attachment(a).name} ${now.includes(a) ? 'abnehmen' : 'anbringen'}`); }, () => { scene.focus(null); marks.get(kindId)?.near(false); });
    options.set(a, b); return b;
  }

  function measure() { const r = space.getBoundingClientRect(); if (r.width > 1) scene.setFrame({ x: r.left / innerWidth, y: r.top / innerHeight, w: r.width / innerWidth, h: r.height / innerHeight }); }
  function pointer(area) {
    let id = null, x = 0, y = 0; area.addEventListener('pointerdown', (e) => { if (e.button) return; id = e.pointerId; x = e.clientX; y = e.clientY; area.setPointerCapture(id); area.classList.add('is-held'); scene.hold(true); });
    area.addEventListener('pointermove', (e) => { if (e.pointerId !== id) return; scene.turn(((e.clientX - x) / innerHeight) * 4.2, ((e.clientY - y) / innerHeight) * 2.6); x = e.clientX; y = e.clientY; });
    const end = (e) => { if (e.pointerId !== id) return; id = null; area.classList.remove('is-held'); scene.hold(false); }; area.addEventListener('pointerup', end); area.addEventListener('pointercancel', end);
    area.addEventListener('wheel', (e) => { e.preventDefault(); scene.zoom(Math.exp(-Math.sign(e.deltaY) * 0.12)); }, { passive: false }); area.addEventListener('dblclick', () => scene.zoom(0));
    root.addEventListener('pointermove', (e) => scene.pointer((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1), { passive: true });
  }
  const keys = (e) => { if (e.ctrlKey || e.metaKey || e.altKey) return; if (e.code === 'KeyQ') scene.turn(-0.3, 0); else if (e.code === 'KeyE') scene.turn(0.3, 0); };
  async function drawRack() { for (const id of [viewed, ...ALL.filter((x) => x !== viewed)]) { const r = rack.get(id); if (r.drawn) continue; if (!open) return; try { r.shape.style.setProperty('--shape', await pictures.get(id)); r.drawn = true; r.shape.classList.add('is-drawn'); } catch (e) { console.warn('[loadout] silhouette', id, e); } await new Promise((ok) => setTimeout(ok, 60)); } }

  return {
    get scene() { return scene; }, mount,
    enter(params) {
      open = true; const c = kit.carried, id = ALL.includes(params.weapon) ? params.weapon : params.slot === 'secondary' ? c.secondary : c.primary; preview = null; if (id !== viewed) view(id); else scene.setWeapon(id, kit.parts(id));
      state(); values(); const paused = ctx.state === 'paused'; note.hidden = !paused; startButton.hidden = paused; scene.show(root.firstChild); scene.prepare(); addEventListener('keydown', keys); requestAnimationFrame(measure); setTimeout(drawRack, 400);
    },
    leave() { open = false; scene.hide(); removeEventListener('keydown', keys); },
    update() {
      for (const [k, m] of marks) { const p = scene.project(k, m.part, point); m.seen(!!p); if (!p) continue; const x = Math.round(p.x * 4) / 4, y = Math.round(p.y * 4) / 4; if (x !== m.x || y !== m.y) { m.x = x; m.y = y; m.el.style.transform = `translate3d(${x}px,${y}px,0)`; } }
    },
  };
}
