// ctx.ai - enemy soldiers. Entry for the game: collects the specialist files (a missing one is simply not in the list)
// and hands over to core.js, which has no Vite or browser dependency and also runs headless in Node.
import { createAI } from './core.js';
import { SPECIALISTS } from './hooks.js';

const files = import.meta.glob(['./perception.js', './cover.js', './squad.js', './combat.js']);

export async function create(ctx) {
  const specialists = {};
  for (const name of SPECIALISTS) {
    const load = files[`./${name}.js`];
    if (!load) continue;
    try { specialists[name] = await load(); } catch (error) { console.error(`[ai ${name}] not loaded, basic version is used`, error); }
  }
  return createAI(ctx, specialists);
}
