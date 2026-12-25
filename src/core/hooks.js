// Specialist hooks of the render core. Every file is optional: a missing, broken or throwing one is reported once and the
// default stays in place. All of them live next to this file in src/core/.
//
//   materials.js  create(ctx, assets) -> { build?(name, def, assets) -> Material | null, finish?(material, name, def), setTier?(tier) }
//                 Loaded by assets.js before the map is built. Without `build` the material of assets/surface.js is used.
//   sky.js        create(ctx, render) -> { update?(dt, t), setTier?(tier) }     owns scene.background, environment, fog, world.sun colour
//   shadows.js    create(ctx, render) -> { update?(dt, t), setTier?(tier) }     owns world.sun.shadow and renderer.shadowMap
//   post.js       create(ctx, render) -> { update?(dt, t), setTier?(tier) }     fills render.pipeline slots, see render/pipeline.js.
//                 The default passes are already in place and stay where post.js sets nothing. Without setTier a tier change restores them.
//   perf.js       create(ctx, render) -> { warm?(report), frameStart?(), frameEnd?(), update?(dt, t), setTier?(tier) }
//                 warm() is awaited after everything else exists and before the menu opens; report(0..1) moves the loading bar.
//
// render = { pipeline, composer, tier, gpu, hooks }; tier = an entry of tiers.js (also ctx.tier).
// Update order in a frame: perf.frameStart, sky, shadows, post, perf, picture, perf.frameEnd.
const FILES = import.meta.glob('./{materials,sky,shadows,post,perf}.js');
export const RENDER_HOOKS = ['sky', 'shadows', 'post', 'perf'];

export class Hooks {
  constructor(ctx) { this.ctx = ctx; this.impl = {}; this.failed = new Set(); }
  report(name, call, error) {
    const key = `${name}.${call}`; if (this.failed.has(key)) return; this.failed.add(key);
    console.error(`[core ${key}]`, error); this.ctx.errors?.push({ name: `core/${key}`, message: String(error?.stack || error) });
  }
  async load(name, owner) {
    const file = FILES[`./${name}.js`]; if (!file) return null;
    try { this.impl[name] = (await (await file()).create(this.ctx, owner)) ?? {}; } catch (e) { this.report(name, 'create', e); }
    return this.impl[name] ?? null;
  }
  has(name, call) { return typeof this.impl[name]?.[call] === 'function' && !this.failed.has(`${name}.${call}`); }
  /** Calls one function of one hook. Returns undefined when it is missing or failed once before. */
  call(name, call, a, b, c) {
    if (!this.has(name, call)) return undefined;
    try { const r = this.impl[name][call](a, b, c); if (r?.catch) return r.catch((e) => this.report(name, call, e)); return r; } catch (e) { this.report(name, call, e); return undefined; }
  }
}
