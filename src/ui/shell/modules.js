// Specialist modules: src/ui/<name>/index.js exporting create(ui). The glob only contains files that exist, so a missing one is simply skipped.
const FILES = import.meta.glob(['../loading/index.js', '../hud/index.js', '../crosshair/index.js', '../menu/index.js', '../loadout/index.js', '../settings/index.js', '../pause/index.js', '../feed/index.js', '../career/index.js']);
export const MODULES = ['settings', 'hud', 'crosshair', 'feed', 'pause', 'loadout', 'career', 'menu'];
const LIMIT = 6000;
export async function loadModule(ui, name) {
  const load = FILES[`../${name}/index.js`]; if (!load) return null;
  try {
    const work = load().then((m) => m.create?.(ui)), late = new Promise((r) => setTimeout(r, LIMIT, 'late')), api = await Promise.race([work, late]);
    if (api === 'late') { console.warn(`[ui ${name}] create() takes longer than ${LIMIT} ms, the game goes on without waiting`); work.then((x) => { ui.modules[name] = x ?? {}; }, (e) => report(ui, name, e)); return null; }
    return (ui.modules[name] = api ?? {});
  } catch (e) { report(ui, name, e); return null; }
}
function report(ui, name, e) { console.error(`[ui ${name}]`, e); ui.ctx.errors?.push({ name: `ui/${name}`, message: String(e?.stack || e) }); }
