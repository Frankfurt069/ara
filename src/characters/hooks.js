// Specialist modules. Vite resolves the glob at build time, so a missing folder simply is not in the list.
// Every module: src/characters/<name>/index.js with `export async function create(shared)` returning an object.
// Used members (all optional):
//   materials : decorate(material, { slot, set, part })        locomotion: attach(c) update(c, dt, t) detach(c)
//   aim       : attach(c) update(c, dt, t) play(c, name) detach(c)
//   death     : die(c, dir) update(c, dt, t) detach(c)          (while c.alive is false)
//   lod       : attach(c) tick(c, dt, t) -> seconds to simulate now, 0 = skip this frame; detach(c)
//   gear      : attach(c) detach(c)                              showcase  : anything; reachable as ctx.characters.hooks.showcase
// update() returning false means "not handled", then the built-in pose runs. A module that throws is switched off, the game goes on.
const FILES = import.meta.glob('./{materials,locomotion,aim,death,lod,gear,showcase}/index.js');

export async function loadHooks(shared) {
  const hooks = {};
  await Promise.all(Object.entries(FILES).map(async ([path, load]) => {
    const name = path.split('/')[1];
    try { hooks[name] = guard(name, await (await load()).create(shared), shared); } catch (e) { report(name, e, shared); }
  }));
  return hooks;
}

function report(name, e, { ctx }) { console.error(`[characters/${name}]`, e); ctx.errors.push({ name: `characters/${name}`, message: String(e?.stack || e) }); }

function guard(name, impl, shared) {
  const h = { impl, off: false, has: (fn) => !h.off && typeof impl?.[fn] === 'function',
    call(fn, a, b, c) { if (!h.has(fn)) return false; try { return impl[fn](a, b, c); } catch (e) { h.off = true; report(name, e, shared); return false; } } };
  return h;
}
