// ctx.characters: soldiers of the "Salzwacht". See README.md for the parts, the hooks and the pipeline.
import { loadHooks } from './hooks.js';
import { createMaterials } from './materials.js';
import { createLibrary } from './library.js';
import { Character } from './character.js';
import { VARIANTS, variant } from './variants.js';
import { preload } from './weaponProp.js';
import { debugShapes } from './hitbox.js';
const ATTACH = ['gear', 'locomotion', 'aim', 'lod'];

export async function create(ctx) {
  const hooks = {}, sys = { ctx, hooks, active: [], pool: new Map(), variants: Object.keys(VARIANTS) };
  const materials = (sys.materials = createMaterials({ ctx, hooks })), library = (sys.library = createLibrary({ ctx, materials }));
  Object.assign(hooks, await loadHooks(sys));
  await Promise.all(Object.values(VARIANTS).map((v) => library.prepare(v.id).catch((e) => console.error('[characters]', e)))); Object.values(VARIANTS).forEach((v) => preload(ctx, v.weapon));

  /** spawn({ variant, weapon, pos, yaw, parent }) -> Character. Dead soldiers come back from a pool, so waves do not allocate. */
  sys.spawn = (o = {}) => {
    const id = variant(o.variant).id, free = sys.pool.get(id), c = free?.pop() ?? new Character(sys, library.kit(id)); c.reset(); c.setWeapon(o.weapon ?? c.variant.weapon);
    if (o.pos) c.root.position.copy(o.pos); c.root.rotation.y = o.yaw ?? 0; (o.parent ?? ctx.scene).add(c.root); sys.active.push(c);
    for (const h of ATTACH) c.hook(h, 'attach'); c.update(1 / 60, ctx.time); c.root.updateWorldMatrix(true, true); return c;
  };
  sys.release = (c) => { const i = sys.active.indexOf(c); if (i < 0) return; sys.active.splice(i, 1); for (const h of [...ATTACH, 'death']) c.hook(h, 'detach'); c.root.removeFromParent(); const id = c.variant.id; if (!sys.pool.has(id)) sys.pool.set(id, []); sys.pool.get(id).push(c); };
  sys.update = (dt, t) => { if (ctx.state === 'paused') return; for (let i = 0; i < sys.active.length; i++) sys.active[i].update(dt, t); };

  // ?soldiers=stand,walk,strafe,run,crouch,fire,dead,up  shows a line-up in the yard. &hitboxes=1 draws the capsules.
  if (ctx.params.has('soldiers')) {
    const P = { stand: {}, walk: { speed: 1.6 }, strafe: { strafe: 1.8 }, back: { speed: -1.6 }, jog: { speed: 3.6 }, run: { speed: 6, sprint: true }, crouch: { crouch: 1 }, fire: { firing: true }, up: { aimPitch: 0.5 }, down: { aimPitch: -0.5 }, dead: {} };
    const [x, y, z] = (ctx.params.get('at') ?? '0,0,12').split(',').map(Number), list = ctx.params.get('soldiers').split(',');
    sys.lineup = list.map((n, i) => { const [pose, v] = n.split(':'), c = sys.spawn({ variant: v, yaw: Math.PI }); c.root.position.set(x + (i - (list.length - 1) / 2) * 1.3, y, z); c.setMotion(P[pose] ?? {}); if (pose === 'dead') c.die({ x: 0, y: 0, z: -1 }); return c; });
    if (ctx.params.has('hitboxes')) setTimeout(() => sys.lineup.forEach((c) => ctx.scene.add(debugShapes(c))), 1500);
  }
  return sys;
}
