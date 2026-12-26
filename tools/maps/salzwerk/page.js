// The page behind render.mjs: the map (or the sample wall) with the real picture of the game (src/core/render.js: AgX, bloom, corner shadows), without player, HUD, weapons and sound.
import '/src/core/safeNormals.js';
import '/src/core/steady.js';
import * as THREE from 'three';
import { Events } from '/src/core/events.js';
import { loadSettings } from '/src/core/settings.js';
import { isPhone } from '/src/mobile/detect.js';
const params = new URLSearchParams(location.search), phone = isPhone ? await import('/src/mobile/index.js') : null; await phone?.prepare();
// &tex=512 takes small pictures: the software browser of a test machine holds the full ones uncompressed and runs out of memory
if (params.has('tex')) (await import('/src/core/tiers.js')).TIERS[params.get('quality') ?? 'high'].textureSize = +params.get('tex');
const canvas = document.createElement('canvas'), renderer = new THREE.WebGLRenderer({ canvas, antialias: isPhone, preserveDrawingBuffer: true }), W = innerWidth, H = innerHeight; document.body.append(canvas); renderer.setSize(W, H); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.info.autoReset = false;
renderer.debug.onShaderError = (gl, p, v, f) => { const log = [v, f].map((s) => gl.getShaderInfoLog(s) ?? '').join(' '); console.error('SHADER', log.slice(0, 1500)); (window.shaderErrors ??= []).push(log.slice(0, 400)); };
const settings = loadSettings(); settings.quality = params.get('quality') ?? 'high'; phone?.phoneSettings(settings);
const ctx = (window.ctx = { THREE, renderer, canvas, settings, params, events: new Events(), scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(settings.fov, W / H, 0.1, 600), mobile: isPhone, safeLevel: 0, errors: [], time: 0, dt: 0.016, state: 'loading' }); if (params.has('fov')) ctx.camera.fov = +params.get('fov'); ctx.camera.updateProjectionMatrix(); window.THREE = THREE;
const list = (o) => { let tris = 0, calls = 0; const f = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(ctx.camera.projectionMatrix, ctx.camera.matrixWorldInverse)); o.traverseVisible((m) => { if (!m.isMesh || (m.frustumCulled && !f.intersectsObject(m))) return; calls += Array.isArray(m.material) ? m.material.length : 1; tris += (Math.min(m.geometry.drawRange.count, m.geometry.index?.count ?? m.geometry.attributes.position.count) / 3) * (m.count ?? 1); }); return { calls, tris }; };
try {
  const t = performance.now(); ctx.assets = await (await import('/src/core/assets.js')).create(ctx);
  ctx.world = params.has('samples') ? await (await import('/tools/maps/salzwerk/samples.js')).create(ctx, params.get('samples')) : await (await import('/src/map/index.js')).create(ctx);
  ctx.render = await (await import('/src/core/render.js')).create(ctx); ctx.ready = true; ctx.state = 'playing'; window.buildMs = Math.round(performance.now() - t);
  window.view = (p, l, fov) => { const c = ctx.camera; if (fov) c.fov = fov; c.updateProjectionMatrix(); c.position.set(...p); c.lookAt(...l); c.updateMatrixWorld(); for (let i = 0; i < 2; i++) { ctx.time += 0.016; ctx.world.update(0.016, ctx.time); renderer.info.reset(); ctx.render.update(0.016, ctx.time); } return list(ctx.scene); };
  window.done = true;
} catch (e) { window.failed = String(e?.stack ?? e); }
