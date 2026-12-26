// The scene behind the main menu: a soldier inside the real level and the real render pipeline. Where he stands comes from look.menu of the map
// (docs/MAPS.md); on the Salzwerk it is the south gate of the Siedehalle against the low sun. Owns: soldiers, portrait light, sun beams, dust, wet floor, depth of field and the camera. All of it is gone during a match.
import * as THREE from 'three';
import { EffectPass, DepthOfFieldEffect } from 'postprocessing';
import { HeroPose } from './pose.js';
import { createStudio } from './studio.js';
import { AirEffect, createDust } from './air.js';
import { createWetFloor } from './puddle.js';
import { createTour } from './tour.js';
const V = THREE.Vector3, { damp, smoothstep, degToRad } = THREE.MathUtils;
/** What decides the picture on every map; hero, camera and look come from the map. tune is reachable as ui.modules.menu.scene.tune for work on the composition. */
const TUNE = {
  frame: 0.655, parallax: 0.16, focusRange: 3.4, bokeh: 3.6, shade: 0.86, air: 0.028, mist: 0.0015,
};
/** Openings of the hall that face the sun, taken from the level data. */
function openings(h, sun) {
  const [x0, x1, z0, z1] = h.footprint, list = [];
  for (const w of h.walls) { const n = w.axis === 'x' ? (w.at > (z0 + z1) / 2 ? 1 : -1) * sun.z : (w.at > (x0 + x1) / 2 ? 1 : -1) * sun.x; if (n > 0.05) for (const [a0, a1, b0, b1] of w.openings) list.push({ axis: w.axis, at: w.at, a0, a1, b0: w.y + b0, b1: w.y + b1 }); }
  if (h.roof) for (const i of h.roof.open) list.push({ axis: 'y', at: h.roof.y, a0: h.roof.x0, a1: h.roof.x1, b0: h.roof.z0 + i * h.roof.strip, b1: h.roof.z0 + (i + 1) * h.roof.strip });
  return list;
}

export function createScene(ui) {
  const { ctx } = ui, tune = structuredClone(TUNE), pointer = { x: 0, y: 0, sx: 0, sy: 0 }, pose = new HeroPose(), eye = new V(), aim = new V(), head = new V(), tmp = new V(), look = { yaw: 0, pitch: 0 };
  let place = null, layout = null, FLOOR = 0, tour = null; // look.menu of the map, its layout, height of the floor under the soldier
  let hero = null, guard = null, studio = null, passes = null, dust = null, floor = null, shown = false, t = 0, frame = tune.frame, weapon = null, beat = 0, cover = 0, wantCover = 0, tierName = '', studioTier;
  const sun = new V(0, 1, 0); const patrol = { dir: 1, wait: 0, turn: 0 };
  addEventListener('pointermove', (e) => { pointer.x = (e.clientX / innerWidth) * 2 - 1; pointer.y = (e.clientY / innerHeight) * 2 - 1; }, { passive: true });

  const sunDir = () => { const s = ctx.world?.sunDir ?? ctx.world?.sun?.position; return s ? new V().copy(s).normalize() : new V(0.62, 0.52, 0.42).normalize(); };
  const variantOf = (...ids) => ids.find((id) => ctx.characters.variants?.includes(id));
  const quiet = (what, fn) => { try { return fn(); } catch (e) { console.error(`[menu ${what}]`, e); ctx.errors?.push({ name: `ui/menu ${what}`, message: String(e?.stack || e) }); return null; } };

  function people() {
    if (!ctx.characters?.spawn) return;
    hero = ctx.characters.spawn({ variant: variantOf('showcase', 'held', 'hero'), weapon: ui.prefs.loadout.primary, yaw: tune.hero.yaw }); hero.root.name = 'menu hero'; hero.root.position.set(tune.hero.x, FLOOR, tune.hero.z);
    // The system keeps calling update(); this soldier answers with the showcase pose and falls back to the normal one if that ever fails.
    let broken = false; const lod = ctx.characters.hooks?.lod;
    hero.update = function update(dt, time) {
      if (broken) return Object.getPrototypeOf(this).update.call(this, dt, time);
      try { lod?.has('tick') && lod.call('tick', this, dt, time); this.time += dt; pose.update(this, dt, look); } catch (e) { broken = true; console.error('[menu pose]', e); }
    };
    if (studioTier !== ctx.tier?.name) studio?.dispose(); studioTier = ctx.tier?.name; studio ??= quiet('light', () => createStudio(ctx));
    const PATROL = place.patrol; if (!PATROL) return;
    guard = ctx.characters.spawn({ variant: variantOf('wache'), yaw: -Math.PI / 2 }); guard.root.name = 'menu patrol'; guard.root.position.set(PATROL.x0, layout.groundY(PATROL.x0, PATROL.z), PATROL.z); Object.assign(patrol, { dir: 1, wait: 0, turn: 0 });
  }
  function air() {
    const pipe = ctx.render?.pipeline, tier = ctx.tier ?? {}; if (!pipe || !ctx.world?.layout) return; const composer = pipe.composer, hall = place.hall && layout.buildings[place.hall.building], list = hall ? openings(hall, sun) : [], HALL = hall?.footprint;
    // Sun beams only exist where the map names a hall with openings towards the sun.
    tierName = tier.name; const effect = hall ? new AirEffect(ctx.camera) : null; effect?.build(list, sun, [[HALL[0], 0, HALL[2]], [HALL[1], place.hall.top, HALL[3]]]);
    const dof = tier.name === 'low' ? null : new DepthOfFieldEffect(ctx.camera, { focusDistance: 5, focusRange: tune.focusRange, bokehScale: tune.bokeh, resolutionScale: Math.min(1, 1080 / ctx.renderer.getDrawingBufferSize(new THREE.Vector2()).y) });
    if (!effect && !dof) return;
    passes = { air: effect, dof, list: [...(effect ? [new EffectPass(ctx.camera, effect)] : []), ...(dof ? [new EffectPass(ctx.camera, dof)] : [])] };
    const at = () => { const v = pipe.get('viewmodel')?.[0], i = composer.passes.indexOf(v); return i < 0 ? composer.passes.length - 1 : i; };
    for (const p of passes.list) { p.renderToScreen = false; composer.addPass(p, at()); } pipe.sync();
    const gate = list.find((o) => o.axis === 'x' && tune.hero.x > o.a0 && tune.hero.x < o.a1 && o.b0 === 0); if (gate) { effect.uniforms.get('airGate').value.set(gate.a0, gate.a1, gate.b1, gate.at); dust = createDust(gate, sun, place.hall.dust, tier.name === 'low' ? 250 : 700); ctx.scene.add(dust); }
  }
  function ground() {
    if (ctx.tier?.name === 'low' || !place.wet) return; const s = ctx.renderer.getDrawingBufferSize(new THREE.Vector2()), k = Math.min(1, (ctx.tier?.textureSize >= 4096 ? 2560 : 1600) / s.x), w = Math.round(s.x * k), h = Math.round(s.y * k);
    floor ??= createWetFloor({ ...place.wet, y: FLOOR + 0.004 }, [w, h]); floor.getRenderTarget().setSize(w, h); ctx.scene.add(floor);
  }
  function show() {
    if (shown || tour) return; const world = ctx.world, menu = world?.look?.menu; if (!world?.layout) return;
    // In a safe start, or without a place for the soldier, the camera only travels through the map. The Salzwerk has its tour in shell/backdrop.js.
    if (ctx.safeLevel > 0 || !menu?.hero) { if (world.id !== 'salzwerk') ui.backdrop.use((tour = createTour(ui, world))); return; }
    if (!place) { place = menu; layout = world.layout; Object.assign(tune, structuredClone({ hero: menu.hero, camera: menu.camera, look: menu.look }), menu.frame && { frame: menu.frame }); FLOOR = menu.hero.y ?? layout.groundY(menu.hero.x, menu.hero.z); }
    shown = true; t = 0; pose.at = -3.5; pose.i = 0;
    sun.copy(sunDir()); quiet('people', people); quiet('air', air); quiet('floor', ground); ui.backdrop.use(view);
  }
  /** Takes everything out of the level. Material copies and the floor shader stay, so coming back does not compile them again; their big buffers go. */
  function hide() {
    if (tour) { tour = null; ui.backdrop.use(null); }
    if (!shown) return; shown = false; ui.backdrop.use(null); quiet('light off', () => studio?.undress());
    for (const c of [hero, guard]) if (c) quiet('soldier off', () => { delete c.update; c.root.name = `soldier:${c.variant.id}`; if (ctx.characters.active?.includes(c)) c.dispose(); }); hero = guard = weapon = null;
    if (passes) { quiet('air off', () => { for (const p of passes.list) { ctx.render.pipeline.composer.removePass(p); p.dispose(); } ctx.render.pipeline.sync(); }); passes = null; }
    if (dust) { dust.removeFromParent(); dust.geometry.dispose(); dust.material.dispose(); dust = null; } if (floor) { floor.removeFromParent(); floor.getRenderTarget().dispose(); }
  }

  function walk(dt) {
    if (!guard) return; const PATROL = place.patrol, p = guard.root.position, s = patrol, goal = s.dir > 0 ? PATROL.x1 : PATROL.x0;
    if (s.wait > 0) { s.wait -= dt; guard.setMotion({ speed: 0 }); if (s.wait < 1.4) s.turn = damp(s.turn, s.dir > 0 ? 0 : 1, 4, dt); }
    else { guard.setMotion({ speed: PATROL.speed, sprint: true }); p.x += s.dir * guard.motion.speed * dt; if ((goal - p.x) * s.dir <= 0) { s.dir *= -1; s.wait = PATROL.wait; } }
    guard.root.rotation.y = -Math.PI / 2 + Math.PI * s.turn;
  }
  const view = { update(cam, dt) {
    const c = tune.camera, calm = ui.prefs.ui.reducedMotion; t += dt; pose.calm = calm; cover = damp(cover, wantCover, 4, dt);
    pointer.sx = damp(pointer.sx, calm ? 0 : pointer.x, 2.6, dt); pointer.sy = damp(pointer.sy, calm ? 0 : pointer.y, 2.6, dt);
    if (hero) { hero.root.position.set(tune.hero.x, FLOOR, tune.hero.z); hero.root.rotation.y = tune.hero.yaw; if (hero.weapon !== weapon || (beat -= dt) < 0) { weapon = hero.weapon; beat = 1; studio?.dress(hero.root); } }
    walk(dt);
    aim.set(tune.hero.x, FLOOR + tune.look.y, tune.hero.z); eye.set(c.x, c.y, c.z); const dist = eye.distanceTo(aim), side = tmp.set(aim.z - eye.z, 0, eye.x - aim.x).normalize();
    const drift = calm ? 0 : 1, intro = calm ? 0 : (1 - smoothstep(t, 0, 3.2)) ** 2 * c.intro, sx = -pointer.sx * tune.parallax + Math.sin(t * 0.19) * 0.035 * drift, sy = -pointer.sy * tune.parallax * 0.4 + Math.sin(t * 0.27 + 1) * 0.012 * drift;
    eye.lerp(aim, -(intro + cover * 0.5) / dist); eye.addScaledVector(side, sx); eye.y += sy;
    cam.up.set(0, 1, 0); cam.position.copy(eye); cam.lookAt(aim);
    // The soldier stands in the middle of the free part of the screen; narrower pictures get a wider lens so that he still fits.
    const asp = cam.aspect, fov = Math.min(62, asp < 1.6 ? c.fov * Math.min(1.7, 1.6 / asp) : c.fov), half = Math.tan(degToRad(fov) / 2) * asp;
    cam.rotateY(Math.atan((frame * 2 - 1) * half)); if (Math.abs(cam.fov - fov) > 1e-3) { cam.fov = fov; cam.updateProjectionMatrix(); }
    if (hero) {
      head.set(tune.hero.x, FLOOR + 1.62, tune.hero.z); const a = Math.atan2(-(eye.x - head.x), -(eye.z - head.z)) - tune.hero.yaw; look.yaw = Math.max(-0.95, Math.min(0.95, Math.atan2(Math.sin(a), Math.cos(a)) + 0.16 + pointer.sx * 0.1)); look.pitch = -0.02 - pointer.sy * 0.05;
    }
    if (studio) studio.uniforms.studioSun.value.copy(sun).transformDirection(cam.matrixWorldInverse);
    if (passes) { if (passes.air) { passes.air.set('airDensity', tune.air); passes.air.set('airMist', tune.mist); passes.air.set('airShade', tune.shade); } if (passes.dof) { const d = eye.distanceTo(head) - 0.08; passes.dof.cocMaterial.focusDistance = d; passes.dof.cocMaterial.focusRange = tune.focusRange; passes.dof.bokehScale = tune.bokeh * (1 + cover * 0.6); } }
    if (dust) { dust.material.uniforms.uTime.value = t + 60; dust.material.uniforms.uH.value = ctx.renderer.domElement.height; dust.material.uniforms.uAspect.value = cam.aspect; }
    if (floor?.parent) floor.material.uniforms.uTime.value = calm ? 0 : t;
    if (tierName && ctx.tier?.name !== tierName) { const at = t; hide(); show(); t = at; } // other textures
  } };
  return { tune, show, hide, get shown() { return shown; }, get hero() { return hero; }, get studio() { return studio; }, get passes() { return passes; }, pose,
    /** Share of the screen width at which the soldier stands, 0..1 */
    setFrame(x) { frame = x; }, setCover(on) { wantCover = on ? 1 : 0; }, setWeapon(id) { hero?.setWeapon(id); } };
}
