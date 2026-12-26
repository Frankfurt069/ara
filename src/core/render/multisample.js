import * as THREE from 'three';
import { classify } from '../startup.js';
// Real multisampling (MSAA) of the picture: thin bars, wires and grids stay calm, which SMAA alone cannot do, because it only sees finished pixels.
// Only the first buffer of the composer has samples. The scene is drawn into it and three resolves colour and depth, so corner shading, smoke and the
// copies of the depth get plain textures as before. The weapon is drawn into the same buffer again (viewmodelPass.js), over a copy of the picture so far.
//   samples   from the tier (tiers.js); none on weak cards, in software, on phones and from start level 1 on. ?samples=0|2|4 forces a number for tests.
//   memory    a pixel takes 12 bytes per sample. Over LIMIT it is 2 samples: at 4K the pixels are small enough for that.
//   fallback  a trial copy shows whether the card can do it; an error switches it off for good. less() gives samples back when the card is too slow.
const LIMIT = 210e6, BYTES = 12;
export class Multisample {
  constructor(renderer, composer, ctx) {
    this.renderer = renderer; this.composer = composer; this.ctx = ctx; this.most = 4; this.tried = new Map();
    const p = ctx.params?.get?.('samples'), group = classify(ctx.gpu ?? '').group; this.forced = p == null ? null : Math.max(0, Math.min(4, +p || 0));
    this.allowed = this.forced !== null || (!(ctx.safeLevel > 0) && group !== 'weak' && group !== 'software');
  }
  get samples() { return this.composer.inputBuffer.samples; }
  /** Fewer samples for good, because frames take too long. False when there is nothing left to give. */
  less() { const now = this.samples; if (!now || this.forced !== null) return false; this.most = now > 2 ? 2 : 0; this.fit(); return true; }
  #wanted() {
    if (!this.allowed) return 0; const b = this.composer.inputBuffer, f = this.ctx.dynres?.factor || 1, pixels = (b.width * b.height) / (f * f); // the full size, so that a lower resolution does not change the samples
    const want = this.forced ?? Math.min(this.most, this.ctx.tier?.samples ?? 0), fits = want > 2 && this.forced === null && pixels * BYTES * want > LIMIT ? 2 : want; return fits && this.#works(fits) ? fits : 0;
  }
  /** After every change of size or tier. */
  fit() { const b = this.composer.inputBuffer, n = this.#wanted(); if (n > 2) this.#leaves(); if (b.samples === n) return; b.samples = n; b.dispose(); }
  // Pictures with holes (leaves, grass, fences) use the samples as well: their edge covers a part of a pixel instead of all or nothing. The part must not end
  // up in the alpha of the picture, therefore the blending that leaves it alone. Without samples such a material looks as before.
  #leaves() {
    this.ctx.world?.root?.traverse((o) => { for (const m of o.isMesh ? [o.material].flat() : []) if (m?.alphaTest > 0 && !m.transparent && m.blending === THREE.NormalBlending && !m.isShaderMaterial) Object.assign(m, { alphaToCoverage: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, needsUpdate: true }); });
  }
  // One small trial per number of samples, with the same formats as the real buffer: allocated completely, and colour and depth can be resolved.
  #works(n) {
    if (this.tried.has(n)) return this.tried.get(n); const r = this.renderer, gl = r.getContext(), like = this.composer.inputBuffer; let ok = false, t = null;
    try {
      const most = gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES)?.[0] ?? 0;
      if (most >= n && r.capabilities.maxSamples >= n) {
        t = new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType, samples: n, depthBuffer: true }); if (like.depthTexture) { t.depthTexture = new THREE.DepthTexture(8, 8, like.depthTexture.type); t.depthTexture.format = like.depthTexture.format; }
        for (let i = 0; i < 8 && gl.getError(); i++); r.initRenderTarget(t); const p = r.properties.get(t), s = r.state;
        if (p.__webglMultisampledFramebuffer) {
          s.bindFramebuffer(gl.READ_FRAMEBUFFER, p.__webglMultisampledFramebuffer); s.bindFramebuffer(gl.DRAW_FRAMEBUFFER, p.__webglFramebuffer); ok = gl.checkFramebufferStatus(gl.READ_FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE && gl.checkFramebufferStatus(gl.DRAW_FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
          if (ok) { gl.blitFramebuffer(0, 0, 8, 8, 0, 0, 8, 8, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST); ok = gl.getError() === gl.NO_ERROR; } s.bindFramebuffer(gl.READ_FRAMEBUFFER, null); s.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
        }
      }
    } catch (e) { console.warn('[render] no multisampling:', e?.message ?? e); ok = false; } finally { t?.depthTexture?.dispose(); t?.dispose(); r.setRenderTarget(null); }
    this.tried.set(n, ok); return ok;
  }
}
