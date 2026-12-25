import { Pass } from 'postprocessing';
// Draws the first-person scene over the world with a cleared depth buffer and its own camera.
export class ViewmodelPass extends Pass {
  constructor(ctx) { super('Viewmodel'); this.ctx = ctx; this.needsSwap = false; }
  render(r, input) {
    const w = this.ctx.weapons; if (!w?.viewmodelScene || !w.viewmodelCamera || w.hidden) return;
    const clear = r.autoClear, shadows = r.shadowMap.autoUpdate; r.autoClear = false; r.shadowMap.autoUpdate = false;
    try { r.setRenderTarget(input); r.clearDepth(); r.render(w.viewmodelScene, w.viewmodelCamera); } finally { r.autoClear = clear; r.shadowMap.autoUpdate = shadows; }
  }
}
