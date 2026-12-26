// ctx.characters: soldiers of the "Salzwacht". See README.md for the parts, the hooks and the pipeline.
import { loadHooks } from './hooks.js';
import { createMaterials } from './materials.js';
import { createLibrary } from './library.js';
import { Character } from './character.js';
import { VARIANTS, KINDS, choose } from './variants.js';
import { preload } from './weaponProp.js';
const ATTACH = ['gear', 'locomotion', 'aim', 'lod'];

export async function create(ctx) {
  const hooks = {}, sys = { ctx, hooks, active: [], pool: new Map(), variants: KINDS };
  const materials = (sys.materials = createMaterials({ ctx, hooks })), library = (sys.library = createLibrary({ ctx, materials }));
  Object.assign(hooks, await loadHooks(sys));
  await Promise.all(KINDS.map((id) => library.prepare(id).catch((e) => console.error('[characters]', e)))); KINDS.forEach((id) => preload(ctx, VARIANTS[id].weapon));

  /** spawn({ variant, kit, weapon, friend, pos, yaw, parent }) -> Character. variant: a kind (variants.js), else it follows from the AI's kit name or the weapon. Dead soldiers come back from a pool, so waves do not allocate. */
  sys.spawn = (o = {}) => {
    const id = choose(o), free = sys.pool.get(id), c = free?.pop() ?? new Character(sys, library.kit(id)); c.reset(); c.wear(o.friend ? 'f' : 'a'); c.setWeapon(o.weapon ?? c.variant.weapon);
    if (o.pos) c.root.position.copy(o.pos); c.root.rotation.y = o.yaw ?? 0; (o.parent ?? ctx.scene).add(c.root); sys.active.push(c);
    for (const h of ATTACH) c.hook(h, 'attach'); c.update(1 / 60, ctx.time); c.root.updateWorldMatrix(true, true); return c;
  };
  sys.release = (c) => { const i = sys.active.indexOf(c); if (i < 0) return; sys.active.splice(i, 1); for (const h of [...ATTACH, 'death']) c.hook(h, 'detach'); c.root.removeFromParent(); const id = c.variant.id; if (!sys.pool.has(id)) sys.pool.set(id, []); sys.pool.get(id).push(c); };
  sys.update = (dt, t) => { if (ctx.state === 'paused') return; for (let i = 0; i < sys.active.length; i++) sys.active[i].update(dt, t); };

  if (ctx.params.has('soldiers')) { const { showLineup } = await import('./lineup.js'); sys.lineup = showLineup(ctx, sys); }
  return sys;
}
