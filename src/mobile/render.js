import * as THREE from 'three';
import { GpuTimer } from '../core/gpuTimer.js';
import { createLamps } from './lamps.js';
import { createBlobs } from './blobs.js';
import { joinSmall } from './shapes.js';
import * as seen from './seen.js';
// The picture on a phone: the level, then the weapon on top, straight to the screen. No extra targets, no picture effects.
// Tone and colour of the PC picture (AgX, a little more contrast and colour) are part of every material.
const GRADE = `vec3 CustomToneMapping( vec3 color ) { vec3 c = pow( max( AgXToneMapping( color ), vec3( 0. ) ), vec3( 1.16 ) ) * 1.1; return clamp( mix( vec3( dot( c, vec3( .2126, .7152, .0722 ) ) ), c, 1.2 ), 0., 1. ); }`;
export async function create(ctx) {
  const { renderer, scene, camera, events } = ctx, tier = ctx.tier, gpu = new GpuTimer(renderer, true);
  THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', GRADE);
  renderer.toneMapping = THREE.CustomToneMapping; renderer.toneMappingExposure = 1; renderer.setRenderTarget(null);
  const progress = (from, to) => (v) => events.emit('load:progress', { name: 'textures', value: from + (to - from) * v });
  if (ctx.assets?.library) { ctx.assets.library.onProgress = progress(0.91, 0.96); await ctx.assets.settled(60000); ctx.assets.library.onProgress = null; }

  // The sun shadow of the level is drawn once. Soldiers get a soft spot on the ground instead.
  const shadow = renderer.shadowMap, sun = ctx.world?.sun; shadow.type = THREE.PCFShadowMap; shadow.autoUpdate = false; shadow.needsUpdate = shadow.enabled;
  if (sun?.shadow) { sun.shadow.mapSize.set(tier.shadow.size, tier.shadow.size); sun.shadow.map?.dispose(); sun.shadow.map = null; }
  try { joinSmall(ctx.world?.root); } catch (e) { console.warn('[phone] join', e); }
  // Things of the maps keep colour and relief; the third picture (roughness, metal, dirt) becomes one number. Saves about 40 MB in the Hallenbad.
  const plainer = new Set(); ctx.world?.root?.traverse((o) => { for (const m of [o.material].flat()) if (m?.isMeshStandardMaterial && m.roughnessMap?.image && !m.userData.own && m.roughnessMap.image.width > 4) plainer.add(m); });
  for (const m of plainer) { const metal = !!m.metalnessMap && m.metalness > 0.5; m.roughnessMap?.dispose(); m.roughnessMap = m.metalnessMap = m.aoMap = null; m.roughness = metal ? 0.6 : 0.8; m.metalness = metal ? 0.25 : 0; m.needsUpdate = true; }
  const lamps = createLamps(scene), blobs = createBlobs(ctx); let slow = 0;
  const render = { tier, gpu, pipeline: null, composer: null, lamps, blobs, simple: true, update, shadows() { shadow.needsUpdate = shadow.enabled; } };
  scene.traverse((o) => { if (o.isMesh && o.userData.static) { o.updateMatrix(); o.matrixAutoUpdate = false; } });

  // The dot of a sight is made for a large screen. On a small one it covers a little more, otherwise nobody sees it.
  let look = 0; const marks = () => ctx.weapons?.viewmodelScene?.traverse((o) => { if (o.material?.name !== 'ARA reticle' || o.userData.phone) return; o.userData.phone = true; const m = o.material, c = m.uniforms.uColor.value, top = Math.max(c.r, c.g, c.b); if (top > 1) c.multiplyScalar(1 / top); m.toneMapped = false; m.needsUpdate = true; const own = o.onBeforeRender; o.onBeforeRender = function (...a) { own.apply(this, a); const e = o.material.uniforms?.uExtent; if (e && e.value < 0.012) e.value *= 3.4; }; });
  function draw() {
    ctx.seen?.update?.(camera.position);
    renderer.autoClear = true; renderer.render(scene, camera); const w = ctx.weapons;
    if (w?.viewmodelScene && w.viewmodelCamera && !w.hidden) { renderer.autoClear = false; renderer.clearDepth(); renderer.render(w.viewmodelScene, w.viewmodelCamera); renderer.autoClear = true; }
  }
  // The effects join the scene with the first picture, the pictures of the explosion and other weapons come later still. Whatever is new gets its shader in the menu or while a match starts, never at the first shot.
  let next = 0, early = 0; const build = () => { next = ctx.state !== 'playing' ? 4 : early-- > 0 ? 1.5 : Infinity; if (ctx.renderer.getContext().isContextLost()) return; const w = ctx.weapons; try { renderer.compile(scene, camera); if (w?.viewmodelScene && w.viewmodelCamera) renderer.compile(w.viewmodelScene, w.viewmodelCamera); } catch (e) { console.warn('[phone] build', e); } };
  events.on('state', ({ state }) => { next = 0; early = 1; });
  function update(dt) { if (ctx.ready && (next -= dt) <= 0) build(); if ((look -= dt) <= 0) { look = 0.5; marks(); } lamps.update(dt, camera); if (ctx.state === 'playing' || slow-- <= 0) { blobs.update(); slow = 10; } draw(); }
  // Fewer steps through the smoke of a grenade: the most expensive thing a phone has to draw.
  for (const c of ctx.fx?.smokeClouds ?? []) for (const m of c.materials) if (m.defines.STEPS > 18) { m.defines.STEPS = 18; m.defines.FINE = '0.450'; m.needsUpdate = true; }
  // Everything a match shows is built behind the loading screen: one soldier of each kind stands in front of the camera for one picture.
  const guests = [], ahead = new THREE.Vector3(); camera.updateMatrixWorld();
  try { for (const [i, variant] of (ctx.characters?.variants ?? []).entries()) guests.push(ctx.characters.spawn({ variant, pos: camera.localToWorld(ahead.set((i - 2) * 0.9, -1.6, -6)).clone() })); } catch (e) { console.warn('[phone] soldiers', e); }
  let crate = null; try { crate = (await ctx.assets?.gltf?.('models/equipment/supply/crate.glb'))?.scene.clone(true); if (crate) { crate.traverse((o) => { if (o.isMesh) o.receiveShadow = true; }); crate.position.copy(camera.localToWorld(ahead.set(0, -1, -4))); scene.add(crate); } } catch { /* the mode does without it too */ }
  for (const g of guests) g.root.traverse((o) => { o.castShadow = false; });
  marks(); lamps.update(1, camera); blobs.update(); try { await Promise.race([renderer.compileAsync(scene, camera), new Promise((r) => setTimeout(r, 15000))]); draw(); } catch (e) { console.warn('[phone] warm', e); }
  for (const g of guests) ctx.characters.release(g); crate?.removeFromParent();
  if (ctx.params?.has('whole')) ctx.seen = seen; else try { ctx.seen = await seen.cut(ctx.world?.root, ctx.world?.id); } catch (e) { console.warn('[phone] seen', e); } // ?whole=1: tools/mobile/seen.mjs needs every triangle
  progress(0.96, 1)(1);
  const spawn = ctx.characters?.spawn; if (spawn) ctx.characters.spawn = (o) => { const c = spawn(o); if (!c.root.userData.phone) { c.root.userData.phone = true; c.root.traverse((x) => { x.castShadow = false; }); } return c; };
  return render;
}
