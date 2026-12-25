// Terrain, air and a plain sea without the game, for quick looks.  node tools/vista/terrain/stage.mjs <outDir> [--parts town,trees] [--size 1280x720] name:x,y,z:tx,ty,tz[:fov] ...
import * as THREE from 'three';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import { show } from './preview.js';
import { create as createAssets } from '/src/core/assets.js';
import { Events } from '/src/core/events.js';
const q = new URLSearchParams(location.search), renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('c'), antialias: true, preserveDrawingBuffer: true }); renderer.setSize(innerWidth, innerHeight); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.info.autoReset = false;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.05, 600), sun = new THREE.DirectionalLight(0xffd3a0, 4.6); sun.position.set(0.62, 0.52, 0.42).normalize().multiplyScalar(90); scene.add(sun, sun.target);
const ctx = { THREE, renderer, scene, camera, settings: { quality: q.get('quality') ?? 'high' }, params: q, events: new Events(), errors: [], state: 'menu', world: { sun, layout: null } };
ctx.assets = await createAssets(ctx); const sky = await new HDRLoader().loadAsync('/hdri/kloppenheim_06_puresky_2k.hdr'); sky.mapping = THREE.EquirectangularReflectionMapping; scene.background = sky; scene.backgroundIntensity = 0.9; const p = new THREE.PMREMGenerator(renderer); scene.environment = p.fromEquirectangular(sky).texture; scene.environmentIntensity = 0.55;
const yard = new THREE.Mesh(new THREE.BoxGeometry(88, 5, 70), new THREE.MeshStandardMaterial({ color: 0x77716a, roughness: 0.9 })); yard.position.set(-0.4, -2.5, 0); scene.add(yard);
const parts = (q.get('parts') ?? '').split(',').filter(Boolean); window.info = await show(ctx, { parts });
window.shot = (a, b, fov = 60) => { camera.fov = fov; camera.position.set(...a); camera.lookAt(...b); camera.updateProjectionMatrix(); renderer.info.reset(); renderer.render(scene, camera); return { calls: renderer.info.render.calls, tris: renderer.info.render.triangles, textures: renderer.info.memory.textures }; };
window.ready = true;
