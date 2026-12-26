// The list of modes: the built-in ones plus the files of the specialists that exist and load.
import * as schichtdienst from './schichtdienst.js';
import * as frei from './frei.js';
import { fill } from './words.js';

export const DEFAULT_MODE = 'wellen';

export async function createRegistry(files, report, map) {
  const modes = new Map();
  const add = (name, module) => {
    if (!module?.info?.id || typeof module.create !== 'function') throw new Error(`${name} must export info { id, name, text } and create(match)`);
    module.info.text = fill(module.info.text, map); modes.set(module.info.id, module);
  };
  add('schichtdienst', schichtdienst); add('frei', frei);
  for (const [path, load] of Object.entries(files)) {
    if (path === './progress.js') continue;
    try { add(path, await load()); } catch (error) { report(path, error); }
  }
  return {
    get: (id) => modes.get(id) ?? modes.get(DEFAULT_MODE), has: (id) => modes.has(id), free: () => modes.get('frei'),
    /** For the menu: [{ id, name, text }] */
    list: [...modes.values()].map((m) => m.info).filter((i) => !i.hidden).sort((a, b) => (a.order ?? 50) - (b.order ?? 50)),
  };
}
