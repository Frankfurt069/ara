// The page behind render.mjs: only the map, no game around it. Pictures come much faster than from the real game, light and tone are close to it, not equal.
import * as THREE from 'three';
import { create as createAssets } from '../../../src/core/assets.js';
import { create as createMap } from '../../../src/map/index.js';
const params = new URLSearchParams(location.search), quality = params.get('quality') ?? 'high', W = innerWidth, H = innerHeight;
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); renderer.setSize(W, H); document.body.append(renderer.domElement); renderer.toneMapping = THREE.AgXToneMapping; renderer.toneMappingExposure = +(params.get('exposure') ?? 1.1); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.debug.onShaderError = (gl, p, v, f) => { window.shaderError = `${gl.getShaderInfoLog(v)} ${gl.getShaderInfoLog(f)}`; console.error('SHADER', window.shaderError.slice(0, 1500)); };
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(+(params.get('fov') ?? 62), W / H, 0.05, 300), ctx = { THREE, renderer, scene, camera, settings: { quality }, params, errors: [], events: { on() {}, emit() {} } };
if (params.has('phone')) ctx.mobile = true;
try {
  ctx.assets = await createAssets(ctx); const t = performance.now(); ctx.world = await createMap(ctx); window.buildMs = Math.round(performance.now() - t); await ctx.assets.settled(60000);
  window.view = (p, l) => { camera.position.set(...p); camera.lookAt(...l); camera.updateMatrixWorld(); ctx.world.update(0.016, 1); renderer.info.reset(); renderer.info.autoReset = false; renderer.render(scene, camera); const i = { calls: renderer.info.render.calls, tris: renderer.info.render.triangles }; renderer.shadowMap.autoUpdate = false; return i; };
  window.ctx = ctx; window.THREE = THREE; window.done = true;
} catch (e) { window.failed = String(e?.stack ?? e); }
