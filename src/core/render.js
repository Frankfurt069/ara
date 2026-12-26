import * as THREE from 'three';
import { tierOf } from './tiers.js';
import { GpuTimer } from './gpuTimer.js';
import { Hooks, RENDER_HOOKS } from './hooks.js';
import { Pipeline } from './render/pipeline.js';
import { defaultSlots, sceneSlots } from './render/defaultPasses.js';
import { Multisample } from './render/multisample.js';
// ctx.render: owns the picture. Specialist files are listed in hooks.js, picture passes in render/pipeline.js, numbers in tiers.js.
const WAIT_FOR_TEXTURES = 60000;
export async function create(ctx) {
  if (ctx.mobile) return (await import('../mobile/render.js')).create(ctx); // phones draw straight to the screen
  const { renderer, scene, camera, settings, events } = ctx, hooks = new Hooks(ctx), pipeline = new Pipeline(renderer), gpu = new GpuTimer(renderer, ctx.safeLevel > 0);
  renderer.toneMapping = THREE.NoToneMapping; renderer.shadowMap.type = THREE.PCFShadowMap; // PCFSoft no longer exists in three
  ctx.tier = tierOf(settings); let basics = null, broken = ctx.safeLevel > 1 ? 2 : 0;
  const render = { pipeline, composer: pipeline.composer, gpu, hooks, tier: ctx.tier, update };
  const plain = () => { basics = defaultSlots(pipeline, ctx, render.tier); };

  // Textures first: nobody should see grey walls after pressing start.
  const progress = (from, to) => (v) => events.emit('load:progress', { name: 'textures', value: from + (to - from) * v });
  if (ctx.assets?.library) { ctx.assets.library.onProgress = progress(0.91, 0.96); if (!(await ctx.assets.settled(WAIT_FOR_TEXTURES))) console.warn('[render] textures are still loading'); ctx.assets.library.onProgress = null; }
  sceneSlots(pipeline, ctx); plain();
  for (const name of RENDER_HOOKS) await hooks.load(name, render);
  if (hooks.failed.has('post.create')) plain();
  if (broken < 2) { const smooth = (render.multisample = pipeline.multisample = new Multisample(renderer, pipeline.composer, ctx)); if (ctx.dynres) ctx.dynres.relief = () => smooth.less(); }
  pipeline.resize(); events.on('resize', () => pipeline.resize());
  events.on('settings:changed', () => {
    const tier = tierOf(settings); if (tier === render.tier) return; render.tier = ctx.tier = tier;
    ctx.assets?.setTier?.(tier); if (!hooks.has('post', 'setTier')) plain(); for (const name of RENDER_HOOKS) hooks.call(name, 'setTier', tier);
    ctx.dynres?.refresh?.(); pipeline.resize();
  });
  await hooks.call('perf', 'warm', progress(0.96, 1));

  function update(dt, t) {
    hooks.call('perf', 'frameStart'); hooks.call('sky', 'update', dt, t); hooks.call('shadows', 'update', dt, t); basics?.update(dt); hooks.call('post', 'update', dt, t); hooks.call('perf', 'update', dt, t);
    gpu.begin(); try { draw(dt); } finally { gpu.end(); }
    const ms = gpu.poll(); if (ms) ctx.dynres?.addGpuSample?.(ms); hooks.call('perf', 'frameEnd');
  }
  // A failing pass costs effects, never the picture: first the default passes, then the bare scene.
  function draw(dt) {
    if (broken < 2 && renderer.recorder?.bad.some((n) => /EffectMaterial|N8AO|Luminance|sampling/i.test(n))) broken = 2; // a rejected picture pass would leave the screen black
    if (broken < 2) try { pipeline.render(dt); return; } catch (e) { hooks.report('pipeline', `render${broken}`, e); if (++broken === 1) try { plain(); } catch { broken = 2; } }
    renderer.setRenderTarget(null); renderer.toneMapping = THREE.AgXToneMapping; renderer.autoClear = true; renderer.render(scene, camera);
    const w = ctx.weapons; if (w?.viewmodelScene && w.viewmodelCamera && !w.hidden) { renderer.autoClear = false; renderer.clearDepth(); renderer.render(w.viewmodelScene, w.viewmodelCamera); renderer.autoClear = true; }
  }
  return render;
}
