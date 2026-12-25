import { count } from './words.js';
// Course of the match as a strip: one block per shift, bars for kills over time, a rust cross where the player went down.
// Pointing at a block or focusing it calls pick(index), leaving calls pick(null).
const BINS = 84;
export function createHistory(ui, pick) {
  const { h, s } = ui.dom, { clock } = ui.names, head = h('div', { class: 'course__text', 'aria-live': 'polite' }), strip = h('div', { class: 'course__strip' }), playhead = h('i', { class: 'course__head' }), el = h('section', { class: 'course' }, h('header', { class: 'course__title' }, h('h2', { class: 'subtitle' }, 'Verlauf'), head), strip);
  let blocks = [], rest = '', chosen = null;
  const say = (r, kills, deaths) => [r.name ? `Schicht ${r.n}, ${r.name}` : `Schicht ${r.n}`, count(kills, 'Abschuss', 'Abschüsse'), deaths && count(deaths, 'Ausfall', 'Ausfälle'), r.flawless && 'ohne Schaden', clock((r.to ?? r.from) - r.from)].filter(Boolean).join(', ');
  function choose(i) { if (i === chosen) return; chosen = i; blocks.forEach((b, k) => { b.el.classList.toggle('is-picked', k === i); b.el.classList.toggle('is-dim', i != null && k !== i); }); head.textContent = i == null ? rest : blocks[i].text; pick(blocks[i]?.real ? i : null); }
  // Leaving one block for the next must not flash back to the whole match in between.
  strip.addEventListener('pointerleave', () => choose(strip.contains(document.activeElement) && document.activeElement.matches(':focus-visible') ? blocks.findIndex((b) => b.el === document.activeElement) : null)); strip.addEventListener('focusout', (e) => { if (!strip.contains(e.relatedTarget)) choose(null); });
  return {
    el,
    show(log, { replay = 0 } = {}) {
      const total = Math.max(1, log.time), real = log.rounds.length > 0, rounds = real ? log.rounds : [{ n: 0, name: '', from: 0, to: total, kind: 'normal' }], bin = total / BINS; chosen = undefined;
      const heights = rounds.map((r) => { const to = r.to ?? total, n = Math.max(1, Math.round((to - r.from) / bin)), list = new Array(n).fill(0); for (const k of log.kills) if (k.t >= r.from && k.t < to) list[Math.min(n - 1, Math.floor(((k.t - r.from) / (to - r.from)) * n))]++; return list; }), top = Math.max(3, ...heights.flat());
      blocks = rounds.map((r, i) => {
        const to = r.to ?? total, dur = Math.max(1, to - r.from), bars = heights[i], n = bars.length; let d = ''; bars.forEach((v, k) => { if (v) d += `M${k + 0.14} ${top}v${-v}h.72v${v}z`; });
        const kills = real ? log.kills.filter((k) => k.round === i).length : log.kills.length, deaths = log.deaths.filter((x) => !real || x.round === i), text = real ? say({ ...r, to }, kills, deaths.length) : '';
        const downs = deaths.map((x) => h('span', { class: 'course__down', style: { left: `${Math.min(99, ((x.t - r.from) / dur) * 100)}%` } }, s('svg', { viewBox: '0 0 10 10' }, s('path', { d: 'M1 1l8 8M9 1L1 9' }))));
        const svg = s('svg', { class: 'course__bars', viewBox: `0 0 ${n} ${top}`, preserveAspectRatio: 'none', 'aria-hidden': 'true' }, s('path', { d }));
        const node = h(real ? 'button' : 'div', { type: real && 'button', class: `course__block${r.kind && r.kind !== 'normal' ? ' is-heavy' : ''}${real && !r.cleared ? ' is-open' : ''}`, style: { 'flex-grow': dur }, 'aria-label': text || 'Verlauf des Einsatzes', onpointerenter: real && (() => choose(i)), onfocus: real && (() => { if (node.matches(':focus-visible')) choose(i); }), onclick: real && (() => choose(i)) },
          h('span', { class: 'course__area' }, svg, downs), real && h('span', { class: 'course__name' }, h('b', { class: 'num' }, r.n), r.name && h('span', {}, r.name)));
        return { el: node, text, real };
      });
      rest = real && rounds.length > 1 ? 'Zeig auf eine Schicht, um sie im Plan zu sehen.' : `Dauer ${clock(total)}`; strip.replaceChildren(...blocks.map((b) => b.el), playhead); choose(null);
      if (replay) { for (const b of blocks) b.el.querySelector('.course__area').animate([{ opacity: 0.25 }, { opacity: 1 }], { duration: 200, delay: ([...blocks].indexOf(b) / blocks.length) * replay, fill: 'backwards' }); playhead.animate([{ opacity: 1, transform: 'translateX(0)' }, { opacity: 1, transform: `translateX(${strip.clientWidth}px)`, offset: 0.999 }, { opacity: 0, transform: `translateX(${strip.clientWidth}px)` }], { duration: replay }); }
    },
  };
}
