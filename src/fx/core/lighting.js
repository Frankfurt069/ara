import * as THREE from 'three';
import { MAX_FLASH } from './shared.js';
/** Short light flashes (muzzle, explosion). The lights always exist, so using one never recompiles a material. */
export class FlashLights {
  constructor(scene, count) { this.items = Array.from({ length: Math.min(count, MAX_FLASH) }, (_, i) => this.make(scene, `fx-flash-${i}`)); this.view = this.make(null, 'fx-flash-view'); }
  make(scene, name) { const light = new THREE.PointLight(0xffffff, 0, 10, 2); light.name = name; scene?.add(light); return { light, peak: 0, left: 0, life: 1 }; }
  /** intensity in candela at the start; it falls to zero over `life` seconds. view = position is in viewmodel space. */
  flash(pos, color, intensity, life = 0.06, range = 9, view = false) {
    let f = this.view; if (!view) { f = this.items[0]; for (const x of this.items) if (x.light.intensity < f.light.intensity) f = x; if (!f) return; }
    f.light.position.copy(pos); f.light.color.set(color); f.light.distance = range; f.light.intensity = f.peak = intensity; f.left = f.life = life; f.fresh = true;
  }
  update(dt) { for (const f of this.items) this.step(f, dt); this.step(this.view, dt); }
  step(f, dt) { if (f.left <= 0) { f.light.intensity = 0; return; } if (f.fresh) { f.fresh = false; return; } f.left -= dt; const n = Math.max(0, f.left / f.life); f.light.intensity = f.peak * n * n; } // full strength for at least one frame
  write(uniforms, viewMatrix) {
    for (let i = 0; i < MAX_FLASH; i++) { const p = uniforms.uFlashPos.value[i], c = uniforms.uFlashColor.value[i], l = this.items[i]?.light; if (!l || l.intensity <= 0) { c.w = 0; continue; } p.set(l.position.x, l.position.y, l.position.z, 1).applyMatrix4(viewMatrix); p.w = l.distance; c.set(l.color.r, l.color.g, l.color.b, l.intensity); }
  }
}
const V = new THREE.Vector3();
/** Copies sun, sky, fog and shadow map of the scene into the shared uniforms. Runs right before drawing. */
export function syncLighting(ctx, uniforms, camera, flash) {
  const u = uniforms, w = ctx.world, sun = w?.sun, scene = ctx.scene;
  if (sun?.isLight) {
    if (w.sunDir) V.copy(w.sunDir); else V.copy(sun.position).sub(sun.target?.position ?? V.set(0, 0, 0));
    u.uSunView.value.copy(V.normalize()).transformDirection(camera.matrixWorldInverse); u.uSunColor.value.copy(sun.color).multiplyScalar(sun.intensity / Math.PI);
    const map = sun.shadow?.map?.depthTexture, ok = !!map?.compareFunction && sun.isDirectionalLight; // cascaded sun lights: particles stay unshadowed
    u.uHasShadow.value = ok ? 1 : 0; if (ok) { u.uShadowMap.value = map; u.uShadowMatrix.value.copy(sun.shadow.matrix); u.uShadowBias.value = sun.shadow.bias; }
  } else u.uSunColor.value.setScalar(0);
  u.uUpView.value.set(0, 1, 0).transformDirection(camera.matrixWorldInverse); u.uProj.value.copy(camera.projectionMatrix);
  const f = scene.fog; if (f) { u.uFogColor.value.copy(f.color); u.uFogDensity.value = f.density ?? 1.2 / f.far; } else u.uFogDensity.value = 0;
  flash.write(u, camera.matrixWorldInverse);
}
