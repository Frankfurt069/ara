import * as THREE from 'three';
// Side views of the real models as masks for the weapon list. Drawn once per weapon with a plain material, so no weapon textures are uploaded for them.
const W = 720, H = 220;
export function createSilhouettes(ctx, models) {
  const done = new Map(); let target = null; const scene = new THREE.Scene(), camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.01, 4);
  // Alpha carries a little shading: tops are solid, undersides thinner. The colour comes from CSS.
  scene.overrideMaterial = new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: 'varying vec3 n;void main(){n=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 n;void main(){vec3 k=normalize(n);gl_FragColor=vec4(clamp(.62+.38*k.y+.1*abs(k.z),.32,1.));}' });
  async function make(id) {
    const m = await models.shape(id), r = ctx.renderer, copy = m.pivot.clone(true); copy.rotation.set(0, 0, 0); copy.scale.setScalar(1); copy.position.set(0, 0, 0); scene.clear(); scene.add(copy);
    // All long guns share one scale, so their real difference in size is visible in the list.
    const h = Math.max(m.size.y * 1.08, 0.3, (m.size.z * 1.04 * H) / W, m.size.z < 0.35 ? 0.24 : 0.92 * (H / W)) / 2; Object.assign(camera, { top: h, bottom: -h, left: -m.size.z / 2 - 0.004, right: -m.size.z / 2 - 0.004 + (2 * h * W) / H }); camera.position.set(2, 0, 0); camera.lookAt(0, 0, 0); camera.updateProjectionMatrix();
    target ??= new THREE.WebGLRenderTarget(W, H, { samples: 4 }); const old = r.getRenderTarget(), clear = r.getClearColor(new THREE.Color()), alpha = r.getClearAlpha(), auto = r.autoClear, tone = r.toneMapping, shadows = r.shadowMap.autoUpdate;
    r.shadowMap.autoUpdate = false; r.autoClear = true; r.toneMapping = THREE.NoToneMapping; r.setRenderTarget(target); r.setClearColor(0, 0); r.render(scene, camera); r.setRenderTarget(old); r.setClearColor(clear, alpha); r.autoClear = auto; r.toneMapping = tone; r.shadowMap.autoUpdate = shadows; scene.clear(); m.dispose?.();
    const px = new Uint8Array(W * H * 4); await r.readRenderTargetPixelsAsync(target, 0, 0, W, H, px); const c = document.createElement('canvas'); c.width = W; c.height = H; const img = new ImageData(W, H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) img.data[(y * W + x) * 4 + 3] = px[((H - 1 - y) * W + x) * 4 + 3]; c.getContext('2d').putImageData(img, 0, 0);
    return URL.createObjectURL(await new Promise((ok) => c.toBlob(ok)));
  }
  /** Resolves to a CSS url(...) for mask-image. */
  return { get(id) { if (!done.has(id)) { const p = make(id).then((u) => `url(${u})`); done.set(id, p); p.catch(() => done.delete(id)); } return done.get(id); } };
}
