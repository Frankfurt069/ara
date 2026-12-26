// Real-time look of weapons, attachments and gloves.   Numbers per quality tier: levels.js.   How to use it: README.md
//
//   finalMaterial(ctx, material, { kind, view, coating, mesh, ... })   one call per material: plain in, final out
//   createLook(ctx, rig)                                               light of the first-person scene: shadows, contact shadow, surroundings
import * as THREE from 'three';
import { levelOf } from './levels.js';
import { surface } from './surface.js';
import { glass, coatingFor, COATINGS } from './glass.js';
import { mapsReady } from './maps.js';
import { createShadows } from './shadows.js';
import { createProbes } from './probes.js';
export { COATINGS, coatingFor, mapsReady };
const games = new WeakMap();
/** One per game: the active level and every material that has to follow it. */
const game = (ctx) => { let g = games.get(ctx); if (!g) games.set(ctx, (g = { level: levelOf(ctx), made: new Set() })); return g; };
const SOFT = /glove|handschuh|cloth|fabric|sleeve|leather|gear/i;
/** weapon | soft | glass | led | as-is, from the name of a material in a GLB */
export const kindOf = (name = '') => (/glass|lens/i.test(name) ? 'glass' : /^led_/.test(name) ? 'led' : /reticle/i.test(name) ? 'as-is' : SOFT.test(name) ? 'soft' : 'weapon');
/**
 * Turns a material as it comes from a GLB or from its texture set into the final one. Use what it returns, for surfaces and glass it is a new object.
 *   kind      'weapon' (default) metal, polymer, rubber, wood   'soft' gloves, straps   'glass' lens   'led' lamp   'as-is' untouched
 *   view      'first' (default), 'menu', or 'third': soldiers get no micro-surface, it could not be seen
 *   coating   for glass: an attachment id, a name in COATINGS, or { front, back, edge, bend, gain, body, dim, dust }
 *   mesh      for glass: the lens, gives curvature its middle
 *   grain, marks, oil, sheen   strength, 1 = normal, 0 = off      reflect   strength of the surroundings, 1 = normal
 */
export function finalMaterial(ctx, material, { kind = kindOf(material.name), view = 'first', coating = 'scope', mesh = null, ...o } = {}) {
  const g = game(ctx), take = (s) => { s.apply(g.level); g.made.add(s); s.material.name = material.name || s.material.name; s.material.addEventListener('dispose', () => g.made.delete(s)); return s.material; };
  if (kind === 'glass') return take(glass(ctx, coating, mesh)); if ((kind === 'weapon' || kind === 'soft') && view !== 'third') return take(surface(ctx, material, { ...o, soft: kind === 'soft' }));
  if (kind === 'weapon' || kind === 'soft') material.envMapIntensity = (o.reflect ?? 1) * 1.1; return material;
}
/** Every mesh below root gets its final material; for objects that do not go through attachments/materials.js. o.kind may be a function (material, mesh) -> kind */
export function finishObject(ctx, root, o = {}) {
  const done = new Map(); root.traverse((mesh) => {
    if (!mesh.isMesh || mesh.material?.userData.look) return; const from = mesh.material, kind = typeof o.kind === 'function' ? o.kind(from, mesh) : o.kind ?? kindOf(from.name), key = kind === 'glass' ? mesh : from;
    if (!done.has(key)) done.set(key, finalMaterial(ctx, from, { ...o, kind, mesh })); mesh.material = done.get(key); if (kind === 'glass') mesh.renderOrder = 2;
  }); return root;
}
/** rig = Viewmodel of viewmodel.js. Call light(dt) at the end of its syncLight, warm() instead of compileAsync. */
export function createLook(ctx, rig) {
  const g = game(ctx), shadows = createShadows(ctx, rig, g.level), probes = createProbes(ctx, g.level), { scene, camera } = rig;
  const look = {
    get level() { return g.level; }, get surfaces() { return g.made; }, probes, shadows,
    light(dt) {
      shadows.update(dt); probes.update(dt, ctx.camera.position); const t = probes.texture; if (!t) return; if (scene.environment !== t) scene.environment = t;
      if (!probes.count) return; // the sky only: strength and direction stay as syncLight has set them
      // The pictures already contain roof and shade, so the guess of syncLight about them is not needed. Same strength as the sky has on the level.
      scene.environmentIntensity = (ctx.scene.environmentIntensity ?? 1) * 1.7; scene.environmentRotation.set(0, 0, 0);
    },
    /** Draws the scene once into a small picture of the kind the game uses, so that exactly the shaders needed later are built. Shadow map included. */
    async warm() {
      const { renderer } = ctx; await Promise.race([mapsReady(), new Promise((r) => setTimeout(r, 6000))]); const target = new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType }), before = renderer.getRenderTarget(), auto = renderer.shadowMap.autoUpdate, clear = renderer.autoClear; if (renderer.shadowMap.type === THREE.PCFSoftShadowMap) renderer.shadowMap.type = THREE.PCFShadowMap; /* as core/render.js does later */ shadows.refresh(); this.light(0);
      try { renderer.setRenderTarget(target); const p = rig.withAll(() => renderer.compileAsync(scene, camera)); renderer.setRenderTarget(before); await Promise.race([p, new Promise((r) => setTimeout(r, 15000))]); renderer.setRenderTarget(target); renderer.autoClear = true; renderer.shadowMap.autoUpdate = false; rig.withAll(() => renderer.render(scene, camera)); }
      finally { renderer.setRenderTarget(before); renderer.shadowMap.autoUpdate = auto; renderer.autoClear = clear; target.dispose(); }
    },
    dispose() { shadows.dispose(); probes.dispose(); },
  };
  // The quality may change by itself while the menu is open (core/startup.js), or by hand in the pause menu. New shaders are only built outside a match.
  const check = () => { const next = levelOf(ctx); if (next === g.level || ctx.state === 'playing' || ctx.state === 'paused' || !ctx.ready) return; g.level = next; for (const s of g.made) s.apply(next); shadows.setLevel(next); probes.setLevel(next); look.warm().catch((e) => console.warn('[look] warm', e)); };
  ctx.events.on('settings:changed', check); ctx.events.on('state', check); return look;
}
