import { RenderPass, EffectPass, BloomEffect, SMAAEffect, VignetteEffect, ToneMappingEffect, ToneMappingMode, BrightnessContrastEffect, HueSaturationEffect } from 'postprocessing';
import { N8AOPostPass } from 'n8ao';
import { ViewmodelPass } from './viewmodelPass.js';
// Plain picture without specialists. post.js replaces single slots or all of them.
export function sceneSlots(pipeline, ctx) { pipeline.set('scene', new RenderPass(ctx.scene, ctx.camera)); pipeline.set('viewmodel', new ViewmodelPass(ctx)); }
export function defaultSlots(pipeline, ctx, tier) {
  const { scene, camera } = ctx, effect = (...e) => new EffectPass(camera, ...e); let ao = null;
  if (tier.ao) { ao = new N8AOPostPass(scene, camera); Object.assign(ao.configuration, { aoRadius: 1.6, intensity: 2.6, halfRes: tier.ao.halfRes, gammaCorrection: false }); ao.setQualityMode(tier.ao.quality); }
  const vignette = new VignetteEffect({ darkness: 0.42, offset: 0.28 }), grade = [new ToneMappingEffect({ mode: ToneMappingMode.AGX }), new HueSaturationEffect({ saturation: 0.16 }), new BrightnessContrastEffect({ contrast: 0.14, brightness: 0.01 }), vignette];
  if (tier.bloom) grade.unshift(new BloomEffect({ intensity: 0.55, luminanceThreshold: 1, luminanceSmoothing: 0.3, mipmapBlur: true })); // same pass as the grade: one full-screen draw less
  pipeline.set('ao', ao); pipeline.set('bloom', null); pipeline.set('grade', effect(...grade)); pipeline.set('aa', tier.aa ? effect(new SMAAEffect()) : null); pipeline.set('sharpen', null); pipeline.set('overlay', null);
  return { update() { const p = ctx.player; vignette.darkness = 0.42 + (p ? (1 - Math.max(0, p.health ?? 100) / 100) * 0.45 : 0); } };
}
