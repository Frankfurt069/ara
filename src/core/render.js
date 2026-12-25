import * as THREE from 'three';
import { EffectComposer, RenderPass, EffectPass, BloomEffect, SMAAEffect, VignetteEffect, ToneMappingEffect, ToneMappingMode, Pass, BrightnessContrastEffect, HueSaturationEffect } from 'postprocessing';
import { N8AOPostPass } from 'n8ao';
class ViewmodelPass extends Pass {
  constructor(ctx) { super('Viewmodel'); this.ctx = ctx; this.needsSwap = false; }
  render(r, input) { const w = this.ctx.weapons; if (!w?.viewmodelScene || w.hidden) return; const a = r.autoClear, s = r.shadowMap.autoUpdate; r.autoClear = false; r.shadowMap.autoUpdate = false; r.setRenderTarget(input); r.clearDepth(); r.render(w.viewmodelScene, w.viewmodelCamera); r.autoClear = a; r.shadowMap.autoUpdate = s; }
}
export async function create(ctx) {
  const { renderer, scene, camera, settings } = ctx; renderer.toneMapping = THREE.NoToneMapping;
  const composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType }), q = settings.quality;
  composer.addPass(new RenderPass(scene, camera));
  if (q !== 'low') { const ao = new N8AOPostPass(scene, camera); ao.configuration.aoRadius = 1.6; ao.configuration.intensity = 2.6; ao.configuration.halfRes = q !== 'ultra'; ao.configuration.gammaCorrection = false; ao.setQualityMode(q === 'ultra' ? 'High' : 'Performance'); composer.addPass(ao); }
  composer.addPass(new ViewmodelPass(ctx));
  const vig = new VignetteEffect({ darkness: 0.42, offset: 0.28 });
  const fx = [new BloomEffect({ intensity: 0.55, luminanceThreshold: 1, luminanceSmoothing: 0.3, mipmapBlur: true }), new ToneMappingEffect({ mode: ToneMappingMode.AGX }), new HueSaturationEffect({ saturation: 0.16 }), new BrightnessContrastEffect({ contrast: 0.14, brightness: 0.01 }), vig];
  composer.addPass(new EffectPass(camera, ...fx)); if (q !== 'low') composer.addPass(new EffectPass(camera, new SMAAEffect()));
  const size = () => { const s = renderer.getSize(new THREE.Vector2()); composer.setSize(s.x, s.y, false); }; ctx.events.on('resize', size); size();
  return { composer, update(dt) { const p = ctx.player; vig.darkness = 0.42 + (p ? (1 - p.health / 100) * 0.45 : 0); composer.render(dt); } };
}
