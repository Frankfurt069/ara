// Drives the player without the render loop. Works in Node with the flat world and in the browser with the real map.
//   Node:    const g = await createHeadless();            loads the specialist files that exist ({ specialists: false } for the defaults only)
//   Browser: const g = attach(window.__ARA);              after ctx.ready, called synchronously
//   g.run(seconds, ['forward', 'sprint'], { fps, press: ['jump'], each(p, time) })   returns the player
import { Vector3, PerspectiveCamera } from 'three';
export function attach(ctx) {
  const p = ctx.player, input = ctx.input, log = [];
  for (const e of ['step', 'land', 'jump', 'slide', 'hurt', 'death', 'respawn']) ctx.events.on(`player:${e}`, (d) => log.push({ e, ...d }));
  return {
    ctx, p, log, count: (e) => log.filter((x) => x.e === e).length, speed: () => Math.hypot(p.vel.x, p.vel.z),
    place(x, y, z, yaw = 0) { p.respawn({ pos: new Vector3(x, y, z), yaw }); log.length = 0; },
    run(seconds, hold = [], { fps = 120, press = [], each } = {}) {
      const keys = (a) => input.binds[a][0], n = Math.round(seconds * fps); input.held.clear(); for (const a of [...hold, ...press]) input.held.add(keys(a)); for (const a of press) input.just.add(keys(a));
      for (let i = 0; i < n; i++) { p.update(1 / fps); input.endFrame(); each?.(p, (i + 1) / fps); } input.held.clear(); return p;
    },
  };
}
export async function createHeadless({ specialists = true, modules = {}, world, ctx: extra = {} } = {}) {
  const { loadModules, PART_NAMES } = await import('../parts.js'), { createController } = await import('../controller.js'), { Events } = await import('../../core/events.js');
  globalThis.addEventListener ??= () => {}; globalThis.document ??= { addEventListener() {} };
  const { Input } = await import('../../core/input.js'), { loadSettings } = await import('../../core/settings.js'), { createFlatWorld } = await import('../flatWorld.js');
  const ctx = { input: new Input({}), events: new Events(), settings: loadSettings(), camera: new PerspectiveCamera(60, 16 / 9), world: world ?? createFlatWorld(), state: 'playing', errors: [], params: new URLSearchParams(), ...extra };
  const loaders = {};
  if (specialists) { const { existsSync } = await import('node:fs'); for (const n of PART_NAMES) { const url = new URL(`../${n}.js`, import.meta.url); if (existsSync(url)) loaders[n] = () => import(url.href); } }
  for (const [n, m] of Object.entries(modules)) loaders[n] = async () => m;
  ctx.player = await createController(ctx, await loadModules(ctx, loaders)); return attach(ctx);
}
