// Key bindings. settings.binds keeps only what differs from the defaults, ctx.input.binds is what the game reads.
// Actions that a system adds later (input.binds.x ??= [...]) are picked up the next time apply() runs.
export const GROUPS = [
  ['Bewegung', ['forward', 'back', 'left', 'right', 'sprint', 'jump', 'crouch', 'prone', 'leanL', 'leanR']],
  ['Kampf', ['fire', 'ads', 'reload', 'melee', 'sight', 'weapon1', 'weapon2', 'inspect']],
  ['Ausrüstung', ['grenade', 'tactical', 'plate', 'light', 'interact']],
  ['Übersicht', ['scoreboard']],
];
const LATER = { plate: ['KeyX'] }, LABELS = { plate: 'Panzerplatte einsetzen' };
const NEEDED = new Set(['forward', 'back', 'left', 'right', 'fire', 'ads', 'reload', 'jump', 'crouch', 'sprint']);
export const SLOTS = 2;
const BLOCKED = { F5: 'lädt die Seite neu', F11: 'schaltet das Vollbild um', F12: 'öffnet die Werkzeuge des Browsers', MetaLeft: 'gehört dem Betriebssystem', MetaRight: 'gehört dem Betriebssystem', ContextMenu: 'gehört dem Betriebssystem' };
export const blocked = (code) => BLOCKED[code] ?? null;
const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
const valid = (list) => Array.isArray(list) && list.length <= SLOTS && list.every((c) => typeof c === 'string' && /^[A-Za-z0-9]{2,24}$/.test(c));

export function createBinds(ui) {
  const { input, settings } = ui.ctx, defaults = {};
  if (!settings.binds || typeof settings.binds !== 'object' || Array.isArray(settings.binds)) settings.binds = {};
  for (const [a, list] of Object.entries(settings.binds)) if (!valid(list)) delete settings.binds[a];
  const learn = () => { for (const a in input.binds) if (a !== 'pause' && !(a in defaults)) defaults[a] = [...(LATER[a] ?? input.binds[a])]; }; // runs before anything stored is written into input.binds
  learn();
  const of = (a) => settings.binds[a] ?? defaults[a] ?? [];
  const api = {
    of, label: (a) => LABELS[a] ?? ui.keys.action(a), needed: (a) => NEEDED.has(a), changed: (a) => a in settings.binds,
    get actions() { return Object.keys(defaults); },
    /** Writes the bindings into the input system. Old actions of a former version stay stored but do nothing. */
    apply() { learn(); for (const a in settings.binds) if (a in defaults || a in LATER) input.binds[a] = [...settings.binds[a]]; for (const a in defaults) if (!(a in settings.binds)) input.binds[a] = [...defaults[a]]; },
    groups() { api.apply(); const known = new Set(GROUPS.flatMap(([, l]) => l)), rest = Object.keys(defaults).filter((a) => !known.has(a)); return [...GROUPS, ...(rest.length ? [['Weitere', rest]] : [])].map(([t, l]) => [t, l.filter((a) => a in defaults)]); },
    /** Puts code into a slot. A key does one thing only: it leaves its old action, whose name is returned. */
    assign(action, slot, code) {
      let from = null;
      ui.prefs.commit((s) => {
        for (const a in defaults) if (a !== action && of(a).includes(code)) { from = a; store(s, a, of(a).filter((c) => c !== code)); }
        const list = of(action).filter((c, i) => c !== code || i === slot); if (slot < list.length) list[slot] = code; else list.push(code); store(s, action, list.slice(0, SLOTS));
      }); return from;
    },
    clear(action, slot) { ui.prefs.commit((s) => store(s, action, of(action).filter((_, i) => i !== slot))); },
    reset() { ui.prefs.commit((s) => { s.binds = {}; }); },
    owner(code) { for (const a in defaults) if (of(a).includes(code)) return a; return null; },
  };
  function store(s, a, list) { if (same(list, defaults[a] ?? [])) delete s.binds[a]; else s.binds[a] = list; }
  api.apply(); return api;
}

/** Waits for the next key or mouse button. done(code | null | 'clear'). Everything else on the page stays untouched meanwhile. */
export function capture(ui, done) {
  const opts = { capture: true }; let over = false;
  const eat = (e) => { e.preventDefault(); e.stopImmediatePropagation(); };
  const end = (v) => { if (over) return; over = true; removeEventListener('blur', cancel); done(v); setTimeout(() => { for (const [n, f] of list) removeEventListener(n, f, opts); ui.capturing = false; }, 60); }; // the click and key-up that follow must not hit the page
  const cancel = () => end(null);
  const key = (e) => { eat(e); if (over || e.repeat) return; end(e.code === 'Escape' ? null : e.code === 'Delete' ? 'clear' : e.code || null); };
  const mouse = (e) => { eat(e); if (!over) end('Mouse' + e.button); };
  const list = [['keydown', key], ['pointerdown', (e) => e.stopImmediatePropagation()], ['mousedown', mouse], ...['keyup', 'mouseup', 'click', 'auxclick', 'contextmenu', 'wheel'].map((n) => [n, eat])];
  ui.capturing = true; for (const [n, f] of list) addEventListener(n, f, n === 'wheel' ? { capture: true, passive: false } : opts); addEventListener('blur', cancel); return cancel;
}
