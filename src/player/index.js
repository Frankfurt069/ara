// ctx.player. The specialist files are optional: import.meta.glob lists only those that exist. Their interface is described in parts.js.
import { loadModules } from './parts.js';
import { createController } from './controller.js';
export { TUNING } from './base/tuning.js';

const files = import.meta.glob(['./tuning.js', './slide.js', './mantle.js', './camera.js', './health.js']);
export async function create(ctx) {
  const loaders = Object.fromEntries(Object.entries(files).map(([path, load]) => [path.slice(2, -3), load]));
  const player = await createController(ctx, await loadModules(ctx, loaders));
  ctx.camera.position.set(0, 1.7, 20);
  return player;
}
