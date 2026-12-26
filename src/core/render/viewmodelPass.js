import * as THREE from 'three';
import { Pass } from 'postprocessing';
// Draws the first-person scene over the world with a cleared depth buffer and its own camera. With multisampling (multisample.js) the picture so far
// is copied into the buffer with samples first, when it is not there already, so that the edges of the weapon are smooth as well.
export class ViewmodelPass extends Pass {
  constructor(ctx) {
    super('Viewmodel'); this.ctx = ctx; this.needsSwap = false;
    this.copy = new THREE.ShaderMaterial({ name: 'AraCopy', uniforms: { tPicture: { value: null } }, vertexShader: 'varying vec2 vAt; void main() { vAt = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: 'uniform sampler2D tPicture; varying vec2 vAt; void main() { gl_FragColor = texture2D(tPicture, vAt); }', depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    const quad = new THREE.Mesh(g, this.copy); quad.frustumCulled = false; this.sheet = new THREE.Scene(); this.sheet.add(quad); this.flat = new THREE.Camera(); this.shape = g;
  }
  render(r, input, output) {
    this.needsSwap = false; const w = this.ctx.weapons; if (!w?.viewmodelScene || !w.viewmodelCamera || w.hidden) return;
    const clear = r.autoClear, shadows = r.shadowMap.autoUpdate, smooth = output?.samples > 0 && !(input.samples > 0), target = smooth ? output : input, depth = target.resolveDepthBuffer; r.autoClear = false; r.shadowMap.autoUpdate = false; target.resolveDepthBuffer = false; // nobody reads the depth of the weapon
    try {
      if (smooth) { this.copy.uniforms.tPicture.value = input.texture; r.setRenderTarget(target); r.render(this.sheet, this.flat); this.copy.uniforms.tPicture.value = null; this.needsSwap = true; }
      r.setRenderTarget(target); r.clearDepth(); r.render(w.viewmodelScene, w.viewmodelCamera);
    } finally { target.resolveDepthBuffer = depth; r.autoClear = clear; r.shadowMap.autoUpdate = shadows; }
  }
  dispose() { this.copy.dispose(); this.shape.dispose(); }
}
