import * as THREE from 'three';
import { Engine } from './core/engine.js';
import { Decals } from './core/decals.js';
import { Bodies } from './core/bodies.js';
import { FxPass, attachPass } from './core/pass.js';
import { loadHooks } from './core/hooks.js';
import { GLSL } from './core/shared.js';
import { createDefaults } from './defaults.js';
// ctx.fx. The contract calls (muzzle, impact, tracer, blood, explosion, shell) go to the file in effects/ that offers them,
// else to defaults.js. README.md explains how to write an effect.
export async function create(ctx) {
  const engine = new Engine(ctx), decals = new Decals(ctx, engine), bodies = new Bodies(ctx, engine.tier), last = { at: -1, pos: new THREE.Vector3() }, UP = new THREE.Vector3(0, 1, 0);
  const pass = (engine.pass = new FxPass(ctx, engine)); let inScene = false;
  const fx = {
    engine, bodies, decals, glsl: GLSL, uniforms: engine.uniforms, tier: engine.tier, sheets: engine.sheets, emitters: engine.emitters, timeScale: 1,
    get time() { return engine.time; }, get bloodEnabled() { return ctx.settings.blood !== false; },
    recipe: (o) => engine.recipe(o), add: (layer, mesh) => engine.add(layer, mesh),
    light: (pos, color, intensity, life, range, view) => engine.flash.flash(pos, color, ctx.mobile && life < 0.15 ? intensity * 0.3 : intensity, life, range, view), // phones: no exposure control, steady fire would dye the whole room
    decal(point, normal, kind, o) { decals.add(point, normal ?? UP, kind, o?.size, o?.rotation, o?.life, o?.heat); },
    /** Advances only the effects; with timeScale = 0 this gives exact still frames for checks. */
    step(dt) { const n = Math.max(1, Math.ceil(dt * 60)); for (let i = 0; i < n; i++) tick(dt / n); },
    clear() { engine.clear(); decals.clear(); bodies.clear(); hooks?.clear(); },
    update(dt) {
      if (!inScene && ctx.ready && (!attachPass(ctx, pass) || (ctx.state === 'playing' && ++pass.idle > 240))) { inScene = true; let first = true; engine.drawInScene(); ctx.scene.onBeforeRender = () => { engine.beginDraw(first); first = false; engine.syncScene(); }; } // checked each frame: the composer may be rebuilt
      if (ctx.state !== 'paused' && fx.timeScale > 0) tick(dt * fx.timeScale); decals.sync(engine.time);
    },
  };
  let hooks = null; const tick = (dt) => { engine.advance(dt); bodies.update(dt); hooks?.update(dt, engine.time); };
  hooks = await loadHooks(fx, ctx, createDefaults(fx)); fx.hooks = hooks;
  // An explosion may arrive as a call or as an event; whichever comes second within a moment is the same one.
  const explode = fx.explosion; fx.explosion = (pos, o) => { if (engine.time - last.at < 0.05 && last.pos.distanceToSquared(pos) < 1) return; last.at = engine.time; last.pos.copy(pos); explode(pos, o); };
  ctx.events.on('explosion', (e) => { if (e?.pos) fx.explosion(e.pos, e); });
  ctx.events.on('state', ({ state }) => { if (state === 'menu') fx.clear(); });
  await engine.sheets.whenLoaded(); return fx;
}
