import * as THREE from 'three';
import { Events } from '../../core/events.js';
import { loadSettings } from '../../core/settings.js';
import * as assets from '../../core/assets.js';
import * as render from '../../core/render.js';
import * as fxSystem from '../index.js';
// A small scene for working on effects without the rest of the game: a floor, one wall per surface, a roofed corner.
// Same renderer, post pipeline and ctx shape as the game. Global: __ARA. ?q=ultra|high|medium|low
const canvas = document.getElementById('game'), params = new URLSearchParams(location.search), settings = { ...loadSettings(), quality: params.get('q') ?? 'high' };
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false }); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.info.autoReset = false; renderer.setPixelRatio(1); renderer.setSize(innerWidth, innerHeight, false);
const ctx = (window.__ARA = { THREE, renderer, canvas, settings, events: new Events(), scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.05, 600), state: 'playing', errors: [], params, time: 0 });
ctx.assets = await assets.create(ctx); const { scene, camera } = ctx, hits = [];
const hdr = await ctx.assets.hdri('kloppenheim_06_puresky_2k'); hdr.mapping = THREE.EquirectangularReflectionMapping; scene.background = hdr; const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromEquirectangular(hdr).texture; scene.environmentIntensity = 0.55; scene.fog = new THREE.FogExp2(0xc9b9a4, 0.0045);
const sun = new THREE.DirectionalLight(0xffd3a0, 4.6), sunDir = new THREE.Vector3(0.62, 0.52, 0.42).normalize(); sun.position.copy(sunDir).multiplyScalar(60); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22, near: 1, far: 130 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04; scene.add(sun, sun.target);
const box = (mat, surface, w, h, d, x, y, z) => { const g = new THREE.BoxGeometry(w, h, d), m = ctx.assets.material(mat), t = m.userData.tile ?? 2, uv = g.attributes.uv, n = g.attributes.normal; for (let i = 0; i < uv.count; i++) { const ax = Math.abs(n.getX(i)) > 0.5 ? d : w, ay = Math.abs(n.getY(i)) > 0.5 ? d : h; uv.setXY(i, uv.getX(i) * ax / t, uv.getY(i) * ay / t); } const o = new THREE.Mesh(g, m); o.position.set(x, y + h / 2, z); o.castShadow = o.receiveShadow = true; o.userData.surface = surface; scene.add(o); hits.push(o); };
box('yard', 'concrete', 40, 1, 40, 0, -1, 0);
[['concrete', 'concrete'], ['steel', 'metal'], ['wood', 'wood'], ['salt', 'salt'], ['brick', 'concrete'], ['dirt', 'dirt']].forEach(([m, s], i) => box(m, s, 2.6, 2.6, 0.3, -7.5 + i * 3, 0, -4));
box('concrete', 'concrete', 6, 0.3, 6, 12, 3, 4); box('concrete', 'concrete', 0.3, 3, 6, 15, 0, 4); box('rust', 'metal', 1, 1, 1, -3, 0, 1);
scene.updateMatrixWorld(true); const caster = new THREE.Raycaster(), M3 = new THREE.Matrix3();
ctx.world = { sun, sunDir, raycast(o, d, max = 200) { caster.ray.origin.copy(o); caster.ray.direction.copy(d); caster.far = max; const h = caster.intersectObjects(hits, false)[0]; return h ? { point: h.point, normal: h.face.normal.clone().applyMatrix3(M3.getNormalMatrix(h.object.matrixWorld)), distance: h.distance, surface: h.object.userData.surface } : null; } };
ctx.weapons = { viewmodelScene: new THREE.Scene(), viewmodelCamera: new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.01, 10) };
ctx.view = (p, l, fov = 62) => { camera.position.set(...p); camera.fov = fov; camera.lookAt(...l); camera.updateProjectionMatrix(); camera.updateMatrixWorld(); };
/** Shoots from the camera at a screen point (-1..1): calls fx.impact there and returns the hit. */
ctx.shoot = (x, y) => { const d = new THREE.Vector3(x, y, 0.5).unproject(camera).sub(camera.position).normalize(), h = ctx.world.raycast(camera.position, d); if (h) ctx.fx.impact(h.point, h.normal, h.surface); return h; };
ctx.view([0, 1.7, 6], [0, 1.2, -4]); ctx.fx = await fxSystem.create(ctx); ctx.render = await render.create(ctx); ctx.ready = true;
let last = performance.now(); renderer.setAnimationLoop((now) => { const dt = Math.min((now - last) / 1000, 0.05); last = now; ctx.time += dt; renderer.info.reset(); ctx.fx.update(dt, ctx.time); ctx.render.update(dt, ctx.time); ctx.frames = (ctx.frames ?? 0) + 1; });
