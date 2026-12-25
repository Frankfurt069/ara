// Soldiers only: same lights as the game, no map. Open /src/characters/dev/index.html?soldiers=stand,run  (poses in ../lineup.js)
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { create as createAssets } from '../../core/assets.js';
import { loadSettings } from '../../core/settings.js';
import { Events } from '../../core/events.js';
import { create } from '../index.js';
const canvas = document.getElementById('game'), renderer = new THREE.WebGLRenderer({ canvas, antialias: true }), params = new URLSearchParams(location.search), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1, 0.05, 200);
if (!params.has('soldiers')) params.set('soldiers', 'stand,walk,run,crouch,dead'); if (!params.has('at')) params.set('at', '0,0,0');
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.9;
const ctx = { THREE, renderer, canvas, scene, camera, params, settings: { ...loadSettings(), quality: params.get('quality') ?? 'high' }, events: new Events(), time: 0, state: 'playing', errors: [] }; window.__DEV = ctx;
ctx.assets = await createAssets(ctx);
const env = await ctx.assets.hdri(params.get('sky') ?? 'kloppenheim_06_puresky_2k'); env.mapping = THREE.EquirectangularReflectionMapping; scene.environment = env; scene.environmentIntensity = 0.55; scene.background = env; scene.backgroundBlurriness = 0.35;
const sun = new THREE.DirectionalLight(0xffdfb8, 3.2); sun.position.set(-4, 6, 5); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.normalBias = 0.015; sun.shadow.bias = -0.0002; Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 4, bottom: -4, near: 0.5, far: 20 }); scene.add(sun);
const floor = new THREE.Mesh(new THREE.CircleGeometry(12, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x6d6a64, roughness: 0.8 })); floor.receiveShadow = true; scene.add(floor);
ctx.characters = await create(ctx);
const orbit = new OrbitControls(camera, canvas); ctx.view = (p, l, fov = 30) => { camera.position.set(...p); orbit.target.set(...l); camera.fov = fov; camera.updateProjectionMatrix(); orbit.update(); }; ctx.view([1.5, 1.6, 9], [0, 0.95, 0]);
const size = () => { renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }; addEventListener('resize', size); size();
/** Fixed steps, so pictures are repeatable however slow the machine is. */
ctx.advance = (seconds) => { for (let i = 0; i < seconds * 60; i++) { ctx.time += 1 / 60; ctx.characters.update(1 / 60, ctx.time); } renderer.render(scene, camera); };
ctx.advance(params.has('t') ? +params.get('t') : 1.4); ctx.ready = true;
if (!params.has('still')) { const clock = new THREE.Timer(); renderer.setAnimationLoop(() => { clock.update(); const dt = Math.min(clock.getDelta(), 0.05); ctx.time += dt; ctx.characters.update(dt, ctx.time); renderer.render(scene, camera); }); }
