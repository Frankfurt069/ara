import * as THREE from 'three';
import { NX, NY, NZ, TIMES, SmokeField } from './smoke/field.js';
import { syncLighting } from './core/lighting.js';
import { vertexShader, fragmentShader, plainShader } from './smoke/shader.js';
// Smoke grenades. ctx.fx.smoke(pos, radius) starts a cloud. smoke/field.js decides where the smoke is, smoke/shader.js draws it.
//   fx.smoke(pos, radius, { seconds, follow }) -> { seconds, stop() }   seconds it stays thick; follow = live position of a rolling pot
//   fx.smokeBetween(a, b)  metres of thick smoke between two points     fx.smokeClouds  running clouds, for tests
// Without the third argument it also emits the event smoke { pos, radius, seconds }; a caller that gives options does that itself. Reacts to weapon:fire, enemy:fire and explosion.
// Wiring: create() is a normal effect of src/fx/effects (see README.md there); it puts `smoke` on ctx.fx by itself.
const CLOUDS = 3, SIZE = 0.54; // SIZE: the picture for the radius of the rules; radius 6 gives a cloud about 6 m wide and 3 m high
const TIERS = { low: { steps: 34, fine: 0.21, detail: false }, medium: { steps: 44, fine: 0.165, detail: true }, high: { steps: 60, fine: 0.13, detail: true }, ultra: { steps: 76, fine: 0.11, detail: true } };
const BORE = { brecher12: [0.62, 1.5], lanze338: [0.5, 1.6], amboss6: [0.42, 1.35], marder308: [0.42, 1.35], keiler762: [0.42, 1.35], hammer44: [0.42, 1.35] }, ROUND = [0.36, 1.25];
const BASE = import.meta.env?.BASE_URL ?? './', DOWN = new THREE.Vector3(0, -1, 0), V = new THREE.Vector3(), W = new THREE.Vector3(), SUN = new THREE.Vector3(0.62, 0.52, 0.42).normalize();

function volume(data, x, y, z, name, tile) {
  const t = new THREE.Data3DTexture(data, x, y, z); t.name = name; t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.magFilter = THREE.LinearFilter; t.minFilter = tile ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
  t.wrapS = t.wrapT = t.wrapR = tile ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.generateMipmaps = !!tile; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}
async function loadNoise() {
  try { const r = await fetch(`${BASE}fx/smoke/noise.bin`); if (!r.ok) throw new Error(`noise.bin ${r.status}`); const b = new Uint8Array(await r.arrayBuffer()); if (b.length !== 64 ** 3 * 4) throw new Error(`noise.bin has ${b.length} bytes`); return b; }
  catch (e) { console.warn('[fx smoke] billows are missing, the smoke stays smooth', e); return new Uint8Array(64 ** 3 * 4).fill(190); }
}

export async function create(fx, ctx) {
  const engine = fx.engine, shared = fx.uniforms, tier = TIERS[ctx.settings?.quality] ?? TIERS.high, geometry = new THREE.BoxGeometry(1, 1, 1);
  const noise = volume(await loadNoise(), 64, 64, 64, 'fx:smoke-noise', true); ctx.renderer.initTexture(noise); let plain = false, next = 0, inScene = false, drawn = 0; const frames = () => ctx.renderer.info.render.frame;
  const cast = (o, d, max) => ctx.world?.raycast?.(o, d, max) ?? null;
  const clouds = Array.from({ length: CLOUDS }, (_, i) => {
    const field = new SmokeField(), grid = volume(field.data, NX, NY, NZ, `fx:smoke-grid-${i}`), v3 = () => ({ value: new THREE.Vector3() }), one = (v = 0) => ({ value: v });
    const uniforms = { ...shared, uHasDepth: one(), uGrid: { value: grid }, uNoise: { value: noise }, uLo: v3(), uHi: v3(), uGridLo: v3(), uGridSize: v3(), uCenter: v3(), uFlow: v3(), uFlow2: v3(), uPot: v3(), uJet: { value: new THREE.Vector3(0, 1, 0) }, uSun: v3(), uPuff: one(1), uDense: one(1), uThin: one(), uJetPower: one(), uCell: one(0.36) };
    const make = (name, fragment, defines) => new THREE.ShaderMaterial({ name, vertexShader, fragmentShader: fragment, defines, uniforms, transparent: true, depthWrite: false, depthTest: false, side: THREE.BackSide, forceSinglePass: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
    const full = make('fx:grenade-smoke', fragmentShader, { STEPS: tier.steps, FINE: tier.fine.toFixed(3), ...(tier.detail && { DETAIL: 1 }), SHADOWS: 1 }), mesh = new THREE.Mesh(geometry, full); mesh.name = `fx:grenade-smoke-${i}`; mesh.castShadow = false;
    ctx.renderer.initTexture(grid); const c = { field, grid, uniforms, mesh, make, materials: [full], seen: false, wind: 1, bend: Math.random() * 6 };
    mesh.onAfterRender = () => { c.seen = true; drawn = frames(); }; fx.add('soft', mesh); speck(c); return c;
  });
  /** Drawn once as a speck in the menu, so that nothing is compiled during play. */
  function speck(c) { c.seen = false; c.mesh.scale.setScalar(1e-4); c.mesh.visible = true; }

  function sunDirection() { const w = ctx.world; if (w?.sunDir) SUN.copy(w.sunDir); else if (w?.sun?.isLight) SUN.copy(w.sun.position).sub(w.sun.target?.position ?? V.set(0, 0, 0)); return SUN.normalize(); }
  function start(pos, radius = 6, options) {
    let c = clouds.find((x) => !x.field.alive); if (!c) { c = clouds[0]; for (const x of clouds) if (x.field.time > c.field.time) c = x; }
    const r = SIZE * Math.max(2, Math.min(9, radius || 6)), u = c.uniforms, sun = sunDirection(), h = cast(V.copy(pos).setY(pos.y + 0.06), DOWN, 12), f = c.field; f.start(pos, r, h ? V.y - h.distance : pos.y, sun, cast, (next = (next + 17.3) % 401), Math.max(4, Math.min(40, (options?.seconds ?? 14) + 0.5))); c.follow = options?.follow ?? null;
    u.uSun.value.copy(sun); u.uPot.value.copy(pos); u.uCenter.value.set(pos.x, pos.y + r * 0.2, pos.z); u.uGridLo.value.fromArray(f.min); u.uGridSize.value.set(NX, NY, NZ).multiplyScalar(f.cell); u.uCell.value = f.cell; u.uFlow.value.set(next * 0.137, next * 0.31, next * 0.057); u.uFlow2.value.set(next * 0.21, next * 0.11, next * 0.43);
    c.wind = 0.25 + 0.75 * engine.openness(pos); c.mesh.visible = false; c.seconds = f.thin + 2.5; if (!options) ctx.events?.emit('smoke', { pos: new THREE.Vector3(pos.x, pos.y, pos.z), radius: r / SIZE, seconds: c.seconds }); return c;
  }
  function advance(c, dt) {
    const f = c.field, u = c.uniforms, wind = shared.uWind.value; if (!f.alive) return; if (f.advance(dt, wind.x * c.wind, wind.z * c.wind, Math.min(220, 40 + dt * 2400))) c.grid.needsUpdate = true; if (!f.alive) { c.mesh.visible = false; return; }
    if (c.follow) u.uPot.value.copy(c.follow); const t = f.time, swell = Math.min(1, t / TIMES.swell), wane = 1 - f.strength; u.uPuff.value = 1 / (0.42 + 0.58 * (1 - (1 - swell) ** 2) + 0.012 * t); // billows grow together with the cloud
    const stir = dt * (0.55 + 1.6 * (1 - swell)); u.uFlow.value.x -= wind.x * c.wind * 0.034 * stir; u.uFlow.value.y -= 0.042 * stir; u.uFlow.value.z -= wind.z * c.wind * 0.034 * stir; u.uFlow2.value.x -= wind.x * c.wind * 0.06 * stir; u.uFlow2.value.y -= 0.115 * stir; u.uFlow2.value.z -= wind.z * c.wind * 0.075 * stir;
    u.uThin.value = wane * wane * (3 - 2 * wane); u.uDense.value = 4.6 * (1 - 0.72 * wane);
    const spit = 0.78 + 0.22 * Math.sin(t * 31 + 2 * Math.sin(t * 7.3)); u.uJetPower.value = 0.95 * Math.min(1, t / 0.08) * Math.max(0, 1 - Math.max(0, t - f.thin + 2) / 3) * spit; c.bend += dt * 2.1; u.uJet.value.set(wind.x * c.wind * 0.16 + 0.07 * Math.sin(c.bend), 0.95 + 0.3 * swell, wind.z * c.wind * 0.16 + 0.07 * Math.cos(c.bend * 1.3));
    // The box holds the cloud, the jet and the shadow on the ground.
    const lo = u.uLo.value.fromArray(f.lo), hi = u.uHi.value.fromArray(f.hi), p = u.uPot.value, far = Math.min(16, (hi.y - lo.y) / Math.max(0.15, u.uSun.value.y)), a = V.set(Math.min(lo.x, p.x - 0.6), Math.min(lo.y, p.y - 0.1), Math.min(lo.z, p.z - 0.6)), b = W.set(Math.max(hi.x, p.x + 0.6), Math.max(hi.y, p.y + 1.3), Math.max(hi.z, p.z + 0.6)), s = u.uSun.value;
    if (!inScene) { if (s.x > 0) a.x -= s.x * far; else b.x -= s.x * far; if (s.z > 0) a.z -= s.z * far; else b.z -= s.z * far; }
    const at = c.mesh.position.addVectors(a, b).multiplyScalar(0.5); c.mesh.scale.subVectors(b, a); c.mesh.visible = true;
    if (ctx.camera) c.mesh.renderOrder = (inScene ? 51 : 0) - Math.min(5000, at.distanceTo(ctx.camera.position)) / 10000; // far clouds first; in the scene after road markings and decals, which would shine through
  }
  /** The simple picture (start levels 2 and 3) has no smoke layer and no depth texture: the cloud then belongs to the scene and writes its own depth. */
  function moveToScene() {
    inScene = true; for (const c of clouds) { ctx.scene.add(c.mesh); for (const m of c.materials) { m.defines.IN_SCENE = 1; m.depthTest = true; m.needsUpdate = true; } if (!c.field.alive) speck(c); }
  }
  /** A round passes: every cloud on its way is torn open up to the first wall. */
  function pierce(origin, dir, weapon) {
    if (!origin || !dir || !clouds.some((c) => c.field.alive)) return; V.copy(dir).normalize(); const h = cast(origin, V, 90), [width, strength] = BORE[weapon?.id ?? weapon] ?? ROUND; for (const c of clouds) if (c.field.alive) c.field.tunnel(origin, V, h ? h.distance : 90, width, strength);
  }
  ctx.events?.on('weapon:fire', (e) => pierce(e?.origin, e?.dir, e?.weapon)); ctx.events?.on('enemy:fire', (e) => pierce(e?.pos, e?.dir, e?.weapon));
  ctx.events?.on('explosion', (e) => { if (e?.pos) for (const c of clouds) if (c.field.alive) c.field.blast(e.pos, Math.min(5, (e.radius ?? 7) * 0.62)); });

  const update = (dt) => {
    if (!plain && ctx.renderer.recorder?.bad?.some((n) => n.includes('fx:grenade-smoke'))) { plain = true; for (const c of clouds) c.materials.push((c.mesh.material = c.make('fx:plain-smoke', plainShader, inScene ? { IN_SCENE: 1 } : {}))); for (const c of clouds) { c.mesh.material.depthTest = inScene; if (!c.field.alive) speck(c); } }
    let running = false; for (const c of clouds) if (c.field.alive) { advance(c, dt); running = true; } else if (c.mesh.visible && c.seen) c.mesh.visible = false;
    if (!running) { drawn = frames(); return; } if (!inScene && (engine.layers.soft.parent || frames() - drawn > 300)) moveToScene(); // the smoke layer is not drawn as a layer
    for (const c of clouds) c.uniforms.uHasDepth.value = inScene ? 0 : shared.uHasDepth.value;
    if (inScene) { syncLighting(ctx, shared, ctx.camera, engine.flash); ctx.renderer.getDrawingBufferSize(shared.uRes.value); shared.uReversed.value = ctx.renderer.state.buffers.depth.getReversed() ? 1 : 0; }
  };
  if (ctx.safeLevel > 1) moveToScene();
  // A practice run while loading: the first real cloud then finds compiled code.
  { const f = clouds[0].field, floor = { distance: 0.06, back: false }; f.start({ x: 0, y: 0, z: 0 }, 6, 0, SUN, (o, d) => (d.y < 0 && o.y > 0 ? ((floor.distance = o.y), floor) : null)); for (let i = 0; i < 12; i++) f.advance(1 / 60, 0.5, 0.2, 200); f.stop(); }

  const smoke = (pos, radius, options) => { if (!pos) return null; const c = start(pos, radius, options), f = c.field, id = f.seed; return { seconds: c.seconds, density: (x, y, z) => (f.seed === id ? f.at(x, y, z) : 0), stop() { if (f.seed === id) f.end = (f.thin = Math.min(f.thin, f.time)) + TIMES.fade; } }; };
  fx.smokeClouds = clouds; fx.smokeBetween = (a, b) => { let s = 0; for (const c of clouds) if (c.field.alive) s += c.field.between(a, b); return s; };
  fx.smoke = smoke; return { update, clear() { for (const c of clouds) { c.field.stop(); c.mesh.visible = false; if (!c.seen) speck(c); } } };
}
