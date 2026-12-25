// Test bench for src/weapons/look: the first-person scene with the light of the level, but without the level. Driven by lab.mjs.
// window.LAB.show({ model, pos, rot, fov, yaw, pitch, off, sun, probe }) builds one picture.
import * as THREE from 'three';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { createLook, finishObject, finalMaterial, mapsReady } from '../../../src/weapons/look/index.js';
const q = new URLSearchParams(location.search), canvas = document.getElementById('c'), renderer = new THREE.WebGLRenderer({ canvas, preserveDrawingBuffer: true }), W = innerWidth, H = innerHeight; renderer.setSize(W, H, false);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.outputColorSpace = THREE.SRGBColorSpace;
const on = {}, events = { on(n, f) { (on[n] ??= []).push(f); return () => {}; }, emit(n, e) { for (const f of on[n] ?? []) f(e); } };
const ctx = { THREE, renderer, scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(80, W / H, 0.05, 300), settings: { quality: q.get('quality') ?? 'high' }, events, safeLevel: 0, state: 'menu', ready: true, errors: [], params: q };
const sky = await new HDRLoader().loadAsync('/hdri/kloppenheim_06_puresky_2k.hdr'); sky.mapping = THREE.EquirectangularReflectionMapping; ctx.scene.background = sky; ctx.scene.backgroundIntensity = 0.9; ctx.scene.environment = new THREE.PMREMGenerator(renderer).fromEquirectangular(sky).texture; ctx.scene.environmentIntensity = 0.55;
const sunDir = new THREE.Vector3(0.62, 0.52, 0.42).normalize(), sun = new THREE.DirectionalLight(0xffd3a0, 4.6); sun.position.copy(sunDir).multiplyScalar(40); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20 }); ctx.scene.add(sun);
// A corner of a yard: enough for the reflections to have something to show.
const wall = (c, x, y, z, w, h, d, r = 0.8) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color: c, roughness: r })); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; ctx.scene.add(m); };
wall(0x6f6b63, 0, -0.1, 0, 60, 0.2, 60, 0.6); wall(0x8a4a30, -9, 3, -4, 1, 6, 22); wall(0x2f7f78, 5, 1.3, -9, 6, 2.6, 2.5); wall(0xd0862f, 8, 1.3, 2, 2.5, 2.6, 6); wall(0x9a9890, 0, 4, 14, 26, 8, 1); wall(0xe8e6df, -3, 0.6, -11, 4, 1.2, 3);
ctx.camera.position.set(0, 1.6, 0); const boxes = ctx.scene.children.filter((o) => o.isMesh), ray = new THREE.Raycaster();
ctx.world = { sun, sunDir, layout: { bounds: { x0: -8, x1: 7, z0: -8, z1: 12 }, zoneAt: () => 'Hof', groundY: () => 0 }, raycast(o, d, max) { ray.set(o, d); ray.far = max; const h = ray.intersectObjects(boxes, false)[0]; return h ? { distance: h.distance, point: h.point } : null; } };
const rig = { scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(52, W / H, 0.01, 12), view: new THREE.Group(), sun: new THREE.DirectionalLight(0xffd3a0, 4.6 * 0.8) }; rig.scene.add(rig.view, rig.camera, rig.sun, rig.sun.target, new THREE.HemisphereLight(0xbfd0dc, 0x4a4238, 0.25)); rig.scene.environment = ctx.scene.environment; rig.scene.environmentIntensity = 0.63;
ctx.weapons = { viewmodelCamera: rig.camera }; const off = q.has('off'), look = off ? null : createLook(ctx, rig), loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), cache = new Map();
if (look) await look.probes.capture();
// Hand-held test pieces: what a weapon may have, with known values.
function pieces() {
  const g = new THREE.Group(), add = (geo, o, x, y, z) => { const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial(o)); m.position.set(x, y, z); g.add(m); return m; }, cyl = (r, l) => new THREE.CylinderGeometry(r, r, l, 96, 1).rotateX(Math.PI / 2);
  add(cyl(0.012, 0.2), { color: 0x9a9a98, metalness: 1, roughness: 0.24 }, -0.07, 0.02, 0); add(cyl(0.012, 0.2), { color: 0x1d1e20, metalness: 1, roughness: 0.5 }, -0.035, 0.02, 0); add(cyl(0.012, 0.2), { color: 0x131312, metalness: 0, roughness: 0.62 }, 0, 0.02, 0); add(cyl(0.012, 0.2), { color: 0x8a7656, metalness: 0, roughness: 0.5 }, 0.035, 0.02, 0);
  add(new THREE.BoxGeometry(0.16, 0.004, 0.2), { color: 0x24262a, metalness: 1, roughness: 0.52 }, -0.01, 0, 0); add(new THREE.BoxGeometry(0.018, 0.05, 0.05), { color: 0x141413, metalness: 0, roughness: 0.65 }, 0.08, 0.02, 0.03);
  const s = add(new THREE.SphereGeometry(0.02, 64, 48), { name: 'glove', color: 0x3a3d33, roughness: 0.9 }, 0.085, 0.025, -0.05); s.material.name = 'glove'; const l = add(new THREE.SphereGeometry(0.02, 64, 48), { color: 0x1a1816, roughness: 0.45 }, 0.13, 0.025, -0.05); l.material.name = 'glove leather';
  for (const [i, c] of ['punkt', 'ring', 'scope', 'amber'].entries()) { const lens = add(new THREE.CircleGeometry(0.016, 64), {}, -0.055 + i * 0.037, 0.055, 0.04); lens.material.name = 'glass'; lens.userData.coating = c; lens.rotation.set(-0.55, 0.5, 0); add(new THREE.TorusGeometry(0.017, 0.0018, 16, 64), { color: 0x101112, metalness: 1, roughness: 0.45 }, -0.055 + i * 0.037, 0.055, 0.04).rotation.set(-0.55, 0.5, 0); }
  if (look) g.traverse((m) => { if (m.isMesh && m.material.name === 'glass') m.material = finalMaterial(ctx, m.material, { kind: 'glass', coating: m.userData.coating, mesh: m }); }); else g.traverse((m) => { if (m.material?.name === 'glass') m.material = new THREE.MeshStandardMaterial({ color: 0x0c2b2e, roughness: 0.03, transparent: true, opacity: 0.16, envMapIntensity: 2.6 }); }); return g;
}
async function model(name) {
  if (cache.has(name)) return cache.get(name); const g = new THREE.Group(); let o;
  if (name === 'pieces') o = pieces(); else if (name === 'skinned') { const g = new THREE.CapsuleGeometry(0.03, 0.1, 16, 64), n = g.attributes.position.count, w = new Float32Array(n * 4), j = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const k = THREE.MathUtils.smoothstep(g.attributes.position.getY(i), -0.02, 0.02); w[i * 4] = 1 - k; w[i * 4 + 1] = k; j[i * 4 + 1] = 1; } g.setAttribute('skinIndex', new THREE.BufferAttribute(j, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(w, 4)); o = new THREE.SkinnedMesh(g, new THREE.MeshStandardMaterial({ name: 'glove', color: 0x4a4a40, roughness: 0.85 })); const a = new THREE.Bone(), b = new THREE.Bone(); a.add(b); o.add(a); o.bind(new THREE.Skeleton([a, b])); b.rotation.z = -0.9; o.frustumCulled = false; }
  else if (name === 'mirror') { o = new THREE.Group(); const m = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 1, roughness: 0.02 }); if (look) m.userData.look = 'plain'; o.add(new THREE.Mesh(new THREE.SphereGeometry(0.08, 128, 96), m)); } else { o = (await loader.loadAsync(name.includes('/') ? `/${name}` : `/__models/${name}/${name}.gltf`)).scene; const b = new THREE.Box3().setFromObject(o); o.position.sub(b.getCenter(new THREE.Vector3())); }
  g.add(o); if (look) finishObject(ctx, g); cache.set(name, g); rig.view.add(g); return g;
}
window.LAB = { ctx, rig, look, renderer, THREE, async show({ name = 'pieces', pos = [0.1, -0.11, -0.4], rot = [0, 0, 0], scale = 1, fov = 52, yaw = 0, pitch = 0, only = null, quality = null } = {}) {
  if (quality) { ctx.settings.quality = quality; events.emit('settings:changed'); await new Promise((r) => setTimeout(r, 1200)); } // the live change of the menu
  const g = await model(name); for (const m of cache.values()) m.visible = m === g; g.position.set(...pos); g.rotation.set(...rot); g.scale.setScalar(scale); if (only) g.traverse((m) => { if (m.isMesh) m.visible = only.includes(m.name); });
  ctx.camera.rotation.set(pitch, yaw, 0, 'YXZ'); rig.camera.quaternion.copy(ctx.camera.quaternion); rig.view.quaternion.copy(ctx.camera.quaternion); rig.camera.fov = fov; rig.camera.updateProjectionMatrix();
  if (look) await mapsReady();
  for (let i = 0; i < 12; i++) { rig.sun.position.copy(sunDir); look?.light(0.3); }
  const t = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 }); renderer.toneMapping = THREE.NoToneMapping; renderer.setRenderTarget(t); renderer.shadowMap.autoUpdate = true; renderer.autoClear = true; renderer.info.autoReset = false; renderer.info.reset(); renderer.render(ctx.scene, ctx.camera); const world = renderer.info.render.calls; renderer.autoClear = false; renderer.shadowMap.autoUpdate = false; renderer.clearDepth(); renderer.render(rig.scene, rig.camera); renderer.autoClear = true;
  out.material.map = t.texture; renderer.setRenderTarget(null); renderer.toneMapping = THREE.AgXToneMapping; renderer.toneMappingExposure = 1.15; renderer.render(screen, flat); t.dispose(); return { viewmodelCalls: renderer.info.render.calls - world - 1, places: look?.probes.count, programs: renderer.info.programs.length, level: look?.level.name };
} };
const screen = new THREE.Scene(), flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), out = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ toneMapped: true })); screen.add(out); window.LAB.ready = true;
