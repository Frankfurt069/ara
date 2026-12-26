import * as THREE from 'three';
import { Pass } from 'postprocessing';
import { GLSL } from './shared.js';
import { syncLighting } from './lighting.js';
// Draws the fx layers between ambient occlusion and the viewmodel. Smoke is drawn at reduced resolution and joined with a
// depth-aware upscale; sparks are drawn at full resolution; heat haze offsets the picture behind it.
const VERT = 'varying vec2 vUv; void main(){ vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 1., 1.); }';
const JOIN = /* glsl */ `
varying vec2 vUv; uniform sampler2D uSoft, uHaze, uScene; uniform vec2 uSoftRes; uniform float uHasSoft;
${GLSL.depth}
vec4 soft(vec2 uv){
  vec2 p = uv * uSoftRes - .5, b = floor(p), f = p - b; float z = sceneViewZ(uv), wt = 0.; vec4 c = vec4(0.);
  for (int i = 0; i < 4; i++) { vec2 o = vec2(float(i & 1), float(i >> 1)), q = (b + o + .5) / uSoftRes; float w = mix(1. - f.x, f.x, o.x) * mix(1. - f.y, f.y, o.y); w = (w + .001) / (.02 + abs(sceneViewZ(q) - z) / z); c += textureLod(uSoft, q, 0.) * w; wt += w; }
  return c / wt;
}
void main(){
  vec4 s = uHasSoft > .5 ? soft(vUv) : vec4(0.);
#ifdef HAZE
  vec2 off = texture2D(uHaze, vUv).rg; vec3 base = textureLod(uScene, clamp(vUv + off, .001, .999), 0.).rgb; gl_FragColor = vec4(base * (1. - s.a) + s.rgb, 1.);
#else
  gl_FragColor = s;
#endif
}`;
export class FxPass extends Pass {
  constructor(ctx, core) {
    super('Fx'); this.ctx = ctx; this.core = core; this.needsDepthTexture = true; this.needsSwap = false; this.warm = false; this.idle = 0; // pictures since the last call
    const target = (o) => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, ...o });
    this.soft = target({ minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); this.haze = target({ format: THREE.RGFormat }); this.w = this.h = 1; this.clearColor = new THREE.Color();
    const u = core.uniforms, uniforms = { uDepth: u.uDepth, uHasDepth: u.uHasDepth, uReversed: u.uReversed, uProj: u.uProj, uRes: { value: new THREE.Vector2(1, 1) }, uSoft: { value: this.soft.texture }, uHaze: { value: this.haze.texture }, uScene: { value: null }, uSoftRes: { value: new THREE.Vector2(1, 1) }, uHasSoft: { value: 1 } };
    const mat = (o) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: JOIN, uniforms, depthTest: false, depthWrite: false, toneMapped: false, ...o });
    this.blend = mat({ transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }); this.bend = mat({ defines: { HAZE: 1 }, blending: THREE.NoBlending });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.quad = new THREE.Mesh(g, this.blend); this.quad.frustumCulled = false; this.joinScene = new THREE.Scene(); this.joinScene.add(this.quad); this.joinCamera = new THREE.Camera(); this.uniforms = uniforms;
  }
  setDepthTexture(texture) { this.core.uniforms.uDepth.value = texture; this.core.uniforms.uHasDepth.value = texture ? 1 : 0; }
  getDepthTexture() { return this.core.uniforms.uDepth.value; }
  setSize(w, h) {
    this.w = w; this.h = h; const s = this.core.tier.scale, sw = Math.max(1, Math.round(w * s)), sh = Math.max(1, Math.round(h * s));
    this.soft.setSize(sw, sh); this.haze.setSize(Math.max(1, w >> 2), Math.max(1, h >> 2)); this.uniforms.uSoftRes.value.set(sw, sh); this.uniforms.uRes.value.set(w, h);
  }
  draw(r, target, layer, clear) {
    this.core.uniforms.uRes.value.set(target?.width ?? this.w, target?.height ?? this.h); r.setRenderTarget(target); if (clear) r.clear(true, false, false); r.render(this.core.layers[layer], this.ctx.camera);
  }
  render(r, input, output) {
    this.idle = 0; const c = this.core, first = !this.warm; c.beginDraw(first); const soft = c.busy('soft'), sharp = c.busy('sharp'), haze = c.tier.distort && c.busy('distort'); this.needsSwap = false;
    if (soft || sharp || haze) {
      this.warm = true; syncLighting(this.ctx, c.uniforms, this.ctx.camera, c.flash); c.uniforms.uReversed.value = r.state.buffers.depth.getReversed() ? 1 : 0;
      const auto = r.autoClear, alpha = r.getClearAlpha(), shadow = r.shadowMap.autoUpdate; r.getClearColor(this.clearColor); r.autoClear = false; r.shadowMap.autoUpdate = false; r.setClearColor(0, 0);
      if (soft) this.draw(r, this.soft, 'soft', true); if (haze) this.draw(r, this.haze, 'distort', true);
      let out = input;
      if (soft || haze) {
        this.uniforms.uHasSoft.value = soft ? 1 : 0; this.uniforms.uScene.value = haze ? input.texture : null; if (first) { r.setRenderTarget(input); for (const m of [this.bend, this.blend]) { this.quad.material = m; r.compile(this.joinScene, this.joinCamera); } } this.quad.material = haze ? this.bend : this.blend;
        if (haze) { out = output; this.needsSwap = true; } r.setRenderTarget(out); r.render(this.joinScene, this.joinCamera);
      }
      if (sharp) this.draw(r, out, 'sharp', false);
      r.setClearColor(this.clearColor, alpha); r.autoClear = auto; r.shadowMap.autoUpdate = shadow;
    }
  }
  dispose() { this.soft.dispose(); this.haze.dispose(); this.blend.dispose(); this.bend.dispose(); }
}
/** Puts the pass into the composer owned by ctx.render, before the viewmodel. Safe to call every frame. */
export function attachPass(ctx, pass) {
  if (ctx.safeLevel > 1) return false; // the simple picture owns a composer but never runs it
  const comp = ctx.render?.composer; if (!comp?.passes || comp.passes.includes(pass)) return !!comp;
  let i = comp.passes.findIndex((p) => /viewmodel/i.test(p.name)); if (i < 0) i = comp.passes.findLastIndex((p) => /N8AO|GTAO|SSAO|RenderPass/i.test(`${p.name}${p.constructor.name}`)) + 1;
  if (i < 1) i = Math.min(1, comp.passes.length); comp.addPass(pass, i); return true;
}
