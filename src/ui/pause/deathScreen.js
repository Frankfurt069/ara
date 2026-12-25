import { createPlan } from './plan.js';
import { deathWords } from './words.js';
import { weaponArt } from './weaponArt.js';
// Death: an overlay over the falling camera. Who, with what, from where, and how long until the replacement arrives.
export function deathScreen(ui) {
  const { h, textSlot, varSlot, flagSlot } = ui.dom, { ctx } = ui; let el, how, who, detail, foe, foeBar, art, map, plan = null, setWait, setFill, isLast, setRest, total = 0, clock = 0;
  return {
    overlay: true,
    mount(root) {
      el = root; root.classList.add('screen--pass', 'death'); how = h('p', { class: 'death__how' }); who = h('h1', { class: 'death__who' }); detail = h('p', { class: 'death__detail' }); foeBar = h('i'); foe = h('div', { class: 'death__foe' }, h('span', { class: 'death__foetext' }), h('span', { class: 'death__foebar' }, foeBar)); map = h('div', { class: 'death__map' }); art = h('div', { class: 'death__art' });
      const wait = h('span', {}), fill = h('i'), rest = h('span', { class: 'death__rest' }), back = h('div', { class: 'death__back' }, h('div', { class: 'death__line' }, wait, rest), h('div', { class: 'death__track' }, fill));
      setWait = textSlot(wait); setRest = textSlot(rest); setFill = varSlot(fill, '--p'); isLast = flagSlot(back, 'is-last'); root.append(h('div', { class: 'death__shade' }), h('div', { class: 'death__card' }, h('div', { class: 'death__main' }, how, who, h('div', { class: 'death__with' }, art, detail), foe), map), back);
    },
    enter(e) {
      total = clock = 0; const text = deathWords(ui, e), killer = e?.killer ?? e?.info?.enemy ?? null, from = killer?.pos ?? e?.fromPos ?? null, p = ctx.player?.pos; how.textContent = text.how; who.textContent = text.who; detail.replaceChildren(...text.detail.map((t) => h('span', {}, t))); detail.hidden = !text.detail.length; const id = e?.weapon ?? e?.info?.weapon, gun = id && killer ? weaponArt(id) : null; art.replaceChildren(...(gun ? [gun] : [])); art.hidden = !gun;
      const max = killer?.maxHealth ?? 0, left = Math.max(0, Math.ceil(killer?.health ?? 0)); foe.hidden = !(max > 0); if (max > 0) { foe.firstChild.textContent = left > 0 ? `Gegner hatte noch ${Math.max(1, Math.round((left / max) * 100))} % Gesundheit` : 'Ihr habt euch gegenseitig ausgeschaltet'; foeBar.style.setProperty('--p', Math.min(1, left / max)); }
      plan ??= createPlan(ui, { labels: false }); if (plan && !plan.el.isConnected) map.append(plan.el); map.hidden = !plan || !from || !p; if (!map.hidden) { const w = plan.zoom([p, from]); plan.duel(from, p, w / 30); }
      this.update(0);
    },
    update(dt) {
      clock += dt; const m = ctx.mode?.hud, left = m?.respawnIn; if (left != null) { total = Math.max(total, left); setWait(`Ablösung in ${Math.max(1, Math.ceil(left))}`); setFill(total ? 1 - left / total : 0); setRest(m.lives == null ? '' : m.lives > 0 ? `Danach noch ${m.lives} in Reserve` : 'Das ist die letzte Ablösung'); isLast(false); }
      else if (m) { isLast(true); setWait('Keine Ablösung mehr'); setRest(m.round ? `Dienstschluss in Schicht ${m.round}` : ''); setFill(1); } else { isLast(true); setWait(''); setRest(''); }
    },
  };
}
