// Loads every file in src/fx/effects. Each exports `create(fx, ctx)` and returns any of the contract calls plus an optional
// update(dt, t). A file that is missing, does not load or throws is replaced by the plain version in defaults.js.
const FILES = import.meta.glob('../effects/*.js');
export const CALLS = ['muzzle', 'impact', 'tracer', 'blood', 'explosion', 'shell'];
export async function loadHooks(fx, ctx, defaults) {
  const hooks = new Map(), owner = {}, updates = [];
  const report = (name, e) => { console.error(`[fx ${name}]`, e); ctx.errors?.push({ name: `fx/${name}`, message: String(e?.stack || e) }); };
  await Promise.all(Object.entries(FILES).map(async ([path, load]) => {
    const name = path.match(/([^/]+)\.js$/)[1];
    try { const m = await load(); if (!m.create) return; const h = (await m.create(fx, ctx)) ?? {}; h.name = name; hooks.set(name, h); if (h.update) updates.push(h); } catch (e) { report(name, e); }
  }));
  for (const c of CALLS) {
    owner[c] = [...hooks.values()].find((h) => typeof h[c] === 'function') ?? null;
    // Up to five plain arguments, so a call creates no array.
    fx[c] = (a, b, d, e, f) => {
      const h = owner[c]; if (h) { try { return h[c](a, b, d, e, f); } catch (err) { report(`${h.name}.${c}`, err); owner[c] = null; } }
      return defaults[c](a, b, d, e, f);
    };
  }
  return { hooks, owner, update(dt, t) { for (let i = updates.length - 1; i >= 0; i--) { try { updates[i].update(dt, t); } catch (e) { report(`${updates[i].name}.update`, e); updates.splice(i, 1); } } }, clear() { for (const h of hooks.values()) h.clear?.(); } };
}
