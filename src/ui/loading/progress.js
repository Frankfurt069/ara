// Real loading progress. main.js announces every system before it starts; render.js reports textures and shaders with their own share.
// Inside a system the bar follows the files that have really arrived (Resource Timing), never a clock.
// How long each part takes differs a lot between machines, so the share of every part is learned from the last start of the same quality tier.
const KEY = 'ara.load.v1';
// A system with long work of its own can announce it: events.emit('load:progress', { name: 'world', part: 0.4 }).
// id: [German text, share on a first start]. Shares are rounded from a start in the software renderer; a GPU corrects them after its first start.
export const STAGES = {
  ui: ['Oberfläche wird eingerichtet', 3], world: ['Salzwerk wird aufgebaut', 34], fx: ['Funken, Rauch und Staub', 8], characters: ['Figuren werden ausgerüstet', 10], player: ['Bewegung wird vorbereitet', 5],
  weapons: ['Waffen werden bereitgelegt', 6], ai: ['Gegner beziehen Stellung', 2], mode: ['Einsatz wird geplant', 1], render: ['Bild wird eingerichtet', 3], textures: ['Oberflächen werden geladen', 16], shaders: ['Licht und Schatten', 8], ready: ['Erstes Bild wird gezeichnet', 4],
};
const IDS = Object.keys(STAGES), UNKNOWN = 6; // with nothing learned yet, this many files count as half a part

const read = () => { try { const o = JSON.parse(localStorage.getItem(KEY) || '{}'); return o && typeof o === 'object' ? o : {}; } catch { return {}; } };
const good = (n) => Number.isFinite(n) && n >= 0;

/** createProgress({ events, tier(), change(state) }); state = { value 0..1, stage, label, bytes, totalBytes, stalled } (one reused object). */
export function createProgress({ events, tier, change }) {
  const started = performance.now(), log = {}, state = { value: 0, stage: '', label: '', bytes: 0, totalBytes: 0, stalled: false };
  let known = null, total = 0, before = 0, now = null, since = started, idle = 0, over = false;

  function learn() { // the tier is only fixed once the assets system exists, so this runs with the first announcement
    const last = read()[tier()]; const ok = last && IDS.every((id) => Array.isArray(last[id]) && last[id].every(good)); known = {};
    const sum = ok ? IDS.reduce((s, id) => s + last[id][0], 0) : 0; total = 0;
    for (const id of IDS) { const share = sum > 0 ? Math.min(id === 'ready' ? 8 : 100, Math.max(0.8, (last[id][0] / sum) * 100)) : STAGES[id][1]; known[id] = { share, files: ok ? last[id][1] : 0 }; total += share; }
    state.totalBytes = ok ? last.bytes : 0; if (!good(state.totalBytes)) state.totalBytes = 0;
  }
  function publish(part = 0) { const s = known[now], v = Math.min(1, (before + s.share * Math.min(0.98, part)) / total); if (v > state.value) state.value = v; state.stalled = false; idle = 0; change(state); }
  function enter(id) {
    if (!known) learn(); if (id === now || !(id in known)) return; const t = performance.now(); if (now) log[now][0] += t - since; since = t; now = id; log[id] ??= [0, 0];
    before = 0; for (const x of IDS) { if (x === id) break; before += known[x].share; } state.stage = id; state.label = STAGES[id][0];
  }
  const files = () => { const n = log[now][1], want = known[now].files; return want ? n / want : n / (n + UNKNOWN); };

  const offs = [events.on('load:progress', ({ name, value, part }) => {
    if (over) return;
    if (name === 'textures') { const late = value >= 0.96; enter(late ? 'shaders' : 'textures'); publish(late ? (value - 0.96) / 0.04 : (value - 0.91) / 0.05); } else { enter(name); if (now) publish(name === now ? part ?? 0 : files()); }
  })];
  let watch = null;
  try { watch = new PerformanceObserver((list) => {
    if (over) return; let n = 0; for (const e of list.getEntries()) { state.bytes += e.encodedBodySize || e.transferSize || 0; n++; }
    if (!n) return; idle = 0; if (!now) return change(state); log[now][1] += n; publish(now === 'textures' || now === 'shaders' ? 0 : files());
  }); watch.observe({ type: 'resource', buffered: true }); } catch { /* the bar then moves from part to part */ }
  // Counted in ticks: while the main thread builds geometry no tick comes, and that is work, not a stall.
  const timer = setInterval(() => { if (++idle === 20 && !state.stalled) { state.stalled = true; change(state); } }, 1000);

  return {
    state, begin(id) { enter(id); publish(0); },
    /** The first picture is on the canvas, the menu takes over. Stores what was learned; calling it again does nothing. */
    finish() {
      if (over) return; over = true; clearInterval(timer); watch?.disconnect(); for (const off of offs) off?.(); if (now) log[now][0] += performance.now() - since; state.value = 1; state.stalled = false; state.totalBytes = state.bytes; change(state);
      if (IDS.slice(1).filter((id) => log[id]).length < IDS.length - 3) return; // a preview or a broken start teaches nothing
      const entry = { bytes: state.bytes }; for (const id of IDS) entry[id] = [Math.round(log[id]?.[0] ?? 0), log[id]?.[1] ?? 0]; try { localStorage.setItem(KEY, JSON.stringify({ ...read(), [tier()]: entry })); } catch { /* storage can be blocked */ }
    },
  };
}
