import * as THREE from 'three';
// Draws a separate 3D scene into the area of a DOM element, on top of the finished game frame and with the same renderer
// (no second WebGL context). Used for the rotating weapon and for showcase pictures. 4x MSAA, AgX, transparent background.
export function createStage(ui) {
  const { ctx } = ui, buf = new THREE.Vector2(), oldClear = new THREE.Color(), oldView = new THREE.Vector4(); let cur = null, target = null, quad = null, queued = false;
  const measure = () => { if (cur) cur.rect = cur.element.getBoundingClientRect(); };
  const draw = () => {
    queued = false; const job = cur, r = ctx.renderer; if (!job || !r || r.xr?.isPresenting) return;
    if (job.fresh > 0) { job.fresh--; measure(); } const { rect } = job; if (!rect || rect.width < 2 || rect.height < 2) return;
    r.getDrawingBufferSize(buf); const kx = buf.x / innerWidth, ky = buf.y / innerHeight, w = Math.round(rect.width * kx), hgt = Math.round(rect.height * ky);
    if (!target) target = new THREE.WebGLRenderTarget(w, hgt, { type: THREE.HalfFloatType, samples: 4 }); else if (target.width !== w || target.height !== hgt) target.setSize(w, hgt);
    if (!quad) quad = makeQuad(); const cam = job.camera, asp = w / hgt; if (cam.isPerspectiveCamera && Math.abs(cam.aspect - asp) > 1e-3) { cam.aspect = asp; cam.updateProjectionMatrix(); }
    const auto = r.autoClear, tone = r.toneMapping, exp = r.toneMappingExposure, alpha = r.getClearAlpha(), prev = r.getRenderTarget(); r.getClearColor(oldClear); r.getViewport(oldView);
    r.setRenderTarget(target); r.setClearColor(0, 0); r.autoClear = true; r.render(job.scene, cam); r.setRenderTarget(null);
    const pr = r.getPixelRatio(); r.autoClear = false; r.toneMapping = THREE.AgXToneMapping; r.toneMappingExposure = job.exposure; r.setViewport((rect.left * kx) / pr, ((innerHeight - rect.bottom) * ky) / pr, w / pr, hgt / pr);
    quad.material.uniforms.map.value = target.texture; quad.material.uniforms.opacity.value = job.opacity; r.render(quad, quad.userData.camera);
    r.setViewport(oldView); r.setRenderTarget(prev); r.setClearColor(oldClear, alpha); r.autoClear = auto; r.toneMapping = tone; r.toneMappingExposure = exp;
  };
  addEventListener('resize', () => requestAnimationFrame(measure));
  return {
    /** show({ element, scene, camera, update(dt), exposure, opacity }) -> { job, stop() }. One stage at a time; a new one replaces the old one. */
    show({ element, scene, camera, update, exposure = 1, opacity = 1 }) { const job = (cur = { element, scene, camera, exposure, opacity, step: update, rect: null, fresh: 40 }); if (scene.environment === null && ctx.scene?.environment) scene.environment = ctx.scene.environment; return { job, remeasure: () => { job.fresh = 40; }, stop() { if (cur === job) { cur = null; target?.dispose(); target = null; } } }; },
    get active() { return !!cur; },
    // The microtask runs right after the frame callback, so the game picture is finished and nothing has been shown yet.
    update(dt) { if (!cur) return; try { cur.step?.(dt); } catch (e) { console.error('[ui stage]', e); cur.step = null; } if (!queued) { queued = true; queueMicrotask(draw); } } };
}
function makeQuad() {
  const m = new THREE.ShaderMaterial({ uniforms: { map: { value: null }, opacity: { value: 1 } }, transparent: true, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: 'uniform sampler2D map;uniform float opacity;varying vec2 vUv;void main(){vec4 c=texture2D(map,vUv);if(c.a<.002)discard;gl_FragColor=vec4(c.rgb/c.a,c.a*opacity);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
  const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); q.frustumCulled = false; q.userData.camera = new THREE.Camera(); return q;
}
