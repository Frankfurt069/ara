// ctx.player. The specialist files are optional: import.meta.glob lists only those that exist. Their interface is described in parts.js.
import { loadModules } from './parts.js';
import { createController } from './controller.js';
export { TUNING } from './base/tuning.js';

const files = import.meta.glob(['./tuning.js', './slide.js', './mantle.js', './camera.js', './health.js']), own = import.meta.glob('./body/index.js');
export async function create(ctx) {
  const loaders = Object.fromEntries(Object.entries(files).map(([path, load]) => [path.slice(2, -3), load]));
  const player = await createController(ctx, await loadModules(ctx, loaders));
  ctx.camera.position.set(0, 1.7, 20);
  // Legs and shadow of the player (body/README.md). They follow the finished movement and camera of the frame.
  for (const load of Object.values(own)) try {
    const body = await (await load()).create(ctx, player), move = player.update; if (body) { player.body = body; player.update = (dt, t) => { move(dt, t); body.update(dt); }; }
  } catch (e) { console.error('[player body]', e); ctx.errors.push({ name: 'player/body', message: String(e?.stack || e) }); }
  return player;
}
