// "Quellen und Lizenzen": shows docs/credits/*.md, so the game always names the makers of the free material it uses.
const FILES = import.meta.glob('../../../docs/credits/*.md', { query: '?raw', import: 'default' });
const TITLE = { base: 'Grundmaterial', map: 'Karte', ui: 'Oberfläche', characters: 'Figuren', weapons: 'Waffen', audio: 'Ton', fx: 'Effekte', music: 'Musik', player: 'Bewegung', render: 'Bild', ai: 'Gegner', modes: 'Spielmodi', core: 'Technik' };
const teamOf = (path) => { const id = path.split('/').pop().replace('.md', ''), team = id.split('-')[0]; return TITLE[team] ?? id; };
const FOREIGN = /https?:|github\.com|npm|CC[0 -]|OFL|Apache|MIT/; // notes that only say "own work" are left out

export function registerSources(ui) {
  const { h } = ui.dom, { sheet } = ui.components;
  const inline = (text) => { // links and code; everything else stays text, nothing is parsed as HTML
    const out = []; let last = 0; for (const m of text.matchAll(/\[([^\]]+)\]\((https?:[^)\s]+)\)|(https?:\/\/[^\s|)<>]+)|`([^`]+)`|\*\*([^*]+)\*\*/g)) {
      out.push(text.slice(last, m.index)); last = m.index + m[0].length; const url = m[2] ?? m[3];
      out.push(url ? h('a', { href: url, target: '_blank', rel: 'noreferrer noopener' }, m[1] ?? url.replace(/^https?:\/\//, '')) : m[4] ? h('span', { class: 'sources__file' }, m[4]) : h('b', {}, m[5])); }
    return [...out, text.slice(last)];
  };
  function render(md) {
    const out = [], lines = md.split('\n'); let list = null, table = null;
    for (const raw of lines) {
      const line = raw.trim(); if (!line.startsWith('|')) table = null; if (!/^[-*] /.test(line)) list = null; if (!line || /^# /.test(line)) continue;
      if (/^#{2,} /.test(line)) out.push(h('h3', { class: 'sources__sub' }, line.replace(/^#+ /, '')));
      else if (line.startsWith('|')) { const cells = line.replace(/^\||\|$/g, '').split('|').map((x) => x.trim()); if (cells.every((x) => /^:?-+:?$/.test(x))) continue; const head = !table; if (head) out.push((table = h('table', { class: 'sources__table' }))); table.append(h('tr', {}, cells.map((x) => h(head ? 'th' : 'td', {}, inline(x))))); }
      else if (/^[-*] /.test(line)) { if (!list) out.push((list = h('ul', { class: 'sources__list' }))); list.append(h('li', {}, inline(line.slice(2)))); }
      else out.push(h('p', {}, inline(line)));
    }
    return out;
  }
  ui.screen('sources', {
    mount(el) {
      const s = sheet(ui, { title: 'Quellen und Lizenzen', lead: 'ARA ist ein eigenständiges Spiel. Diese freien Werke stecken darin, danke an alle, die sie teilen.' }); this.body = h('div', { class: 'sources', tabindex: 0, 'data-first': true }); s.body.append(this.body); el.append(s.el);
    },
    async enter() {
      if (this.done) return; this.done = true;
      const teams = new Map();
      await Promise.all(Object.entries(FILES).map(async ([path, load]) => { try { const md = await load(); if (FOREIGN.test(md)) teams.set(teamOf(path), [...(teams.get(teamOf(path)) ?? []), ...render(md)]); } catch { /* one missing note does not close the page */ } }));
      const parts = [...teams].sort(([a], [b]) => a.localeCompare(b, 'de')).map(([name, body]) => h('section', { class: 'sources__part' }, h('h2', {}, name), h('div', {}, body)));
      this.body.replaceChildren(...parts);
    },
  });
}
