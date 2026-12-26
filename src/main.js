import './core/safeNormals.js';
import './core/steadyShadows.js';
import * as THREE from 'three';
import { Events } from './core/events.js';
import { Input } from './core/input.js';
import { loadSettings } from './core/settings.js';
import { DynamicResolution } from './core/dynamicResolution.js';
import { isPhone } from './mobile/detect.js';
import { createRenderer, firstQuality, gpuName, guard, startLevel } from './core/safety.js';

// Order matters: a system may use everything created before it. A system that is missing or fails is reported and skipped.
const SYSTEMS = [
  ['assets', () => import('./core/assets.js')], ['audio', () => import('./audio/index.js')], ['ui', () => import('./ui/index.js')],
  ['world', () => import('./map/index.js')], ['fx', () => import('./fx/index.js')], ['characters', () => import('./characters/index.js')],
  ['player', () => import('./player/index.js')], ['weapons', () => import('./weapons/index.js')], ['ai', () => import('./ai/index.js')],
  ['mode', () => import('./modes/index.js')], ['render', () => import('./core/render.js')],
];
const phone = isPhone ? await import('./mobile/index.js') : null; await phone?.prepare();
const canvas = document.getElementById('game');
const renderer = createRenderer(THREE, canvas);
renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.info.autoReset = false;
const settings = loadSettings(), gpu = gpuName(renderer.getContext());
firstQuality(settings, gpu); phone?.phoneSettings(settings);
const ctx = { THREE, renderer, canvas, uiRoot: document.getElementById('ui'), settings, events: new Events(), input: new Input(canvas),
  scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(settings.fov, 1, 0.1, 600), time: 0, dt: 0, state: 'loading', errors: [], params: new URLSearchParams(location.search) };
window.__ARA = ctx; ctx.mobile = isPhone; ctx.gpu = gpu; ctx.safeLevel = startLevel(); if (ctx.safeLevel > 2) renderer.shadowMap.enabled = false; guard(ctx, gpu);
const resize = () => { const w = innerWidth, h = innerHeight; renderer.setPixelRatio(Math.min(devicePixelRatio, settings.maxPixelRatio) * dyn.scale); renderer.setSize(w, h, false); ctx.camera.aspect = w / h; ctx.camera.updateProjectionMatrix(); ctx.events.emit('resize', { w, h, scale: dyn.scale }); };
const dyn = (ctx.dynres = new DynamicResolution(settings, () => resize()));
addEventListener('resize', resize); resize();
const active = [];
for (const [i, [name, load]] of SYSTEMS.entries()) {
  ctx.events.emit('load:progress', { name, value: i / SYSTEMS.length });
  try { const m = await load(); const sys = await m.create(ctx); ctx[name] = sys; if (sys?.update) active.push([name, sys]); }
  catch (e) { console.error(`[system ${name}]`, e); ctx.errors.push({ name, message: String(e?.stack || e) }); }
}
if (phone) try { const part = phone.attach(ctx); active.unshift(['phone', { update: (dt) => part.touch.update(dt) }]); } catch (e) { console.error('[phone]', e); ctx.errors.push({ name: 'phone', message: String(e?.stack || e) }); }
ctx.events.emit('load:progress', { name: 'ready', value: 1 });
if (ctx.state === 'loading') { ctx.state = 'menu'; ctx.events.emit('state', { state: 'menu' }); }
ctx.ready = true; try { sessionStorage.removeItem('ara.again'); } catch { /* no storage */ }
// A piece of the program could not be loaded (a new version went online in between, or the line dropped): while loading, start afresh, once.
addEventListener('vite:preloadError', (e) => { if (ctx.state !== 'loading' || sessionStorage.getItem('ara.again') === '1') return; sessionStorage.setItem('ara.again', '1'); e.preventDefault(); location.reload(); });
let last = performance.now();
renderer.setAnimationLoop((now) => {
  const ms = now - last; last = now; const dt = Math.max(0, Math.min(ms / 1000, 0.05));
  ctx.dt = dt; if (ctx.state === 'playing') ctx.time += dt; ctx.frameMs = ms; renderer.info.reset();
  dyn.update(ms, dt); // before drawing: a new size empties the canvas, after drawing that would be a black flash
  for (const [name, sys] of active) { try { sys.update(dt, ctx.time); } catch (e) { if (!sys.__err) { sys.__err = 1; console.error(`[update ${name}]`, e); ctx.errors.push({ name, message: String(e?.stack || e) }); } } }
  if (!ctx.render?.update) renderer.render(ctx.scene, ctx.camera);
  ctx.input.endFrame(); renderer.recorder?.tick(ctx.state === 'playing');
});
