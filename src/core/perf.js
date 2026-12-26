import { AgXToneMapping, Vector3 } from 'three';
// Hook "perf": draws one frame behind the loading screen with everything a match can show, so that no shader is compiled while playing.
export function create(ctx, render) {
  return {
    async warm(report) {
      if (ctx.mobile) return; // too much at once for a phone
      const { characters, camera, renderer, scene } = ctx, at = camera.getWorldDirection(new Vector3()).multiplyScalar(4).add(camera.position), here = (characters?.variants ?? []).map((variant) => characters.spawn({ variant, pos: at }));
      const far = [], tone = renderer.toneMapping, was = renderer.getRenderTarget(), plain = ctx.safeLevel > 1; scene.traverse((o) => { if (o.isMesh && o.frustumCulled) { far.push(o); o.frustumCulled = false; } }); // off-screen objects as well
      try {
        ctx.fx?.decals?.sync(0); if (plain) renderer.toneMapping = AgXToneMapping; renderer.setRenderTarget(plain ? null : render.composer.inputBuffer); // the same output as in play
        const ready = renderer.compileAsync(scene, camera); renderer.setRenderTarget(was); renderer.toneMapping = tone; await ready; report(0.7);
        renderer.shadowMap.needsUpdate = true; render.update(0, ctx.time);
      } finally { renderer.setRenderTarget(was); for (const o of far) o.frustumCulled = true; for (const c of here) characters.release(c); renderer.shadowMap.needsUpdate = true; report(1); }
    },
  };
}
