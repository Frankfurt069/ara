import * as THREE from 'three';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import { createBackdrop } from './backdrop.js';
// The 3D part of the loadout: one weapon on an invisible turntable in front of the bench, lit by the panorama of the same room plus
// two shadow-casting lights where the window and the ceiling tubes are. Rendered through ui.stage. No allocation per frame.
const DIR = `${import.meta.env.BASE_URL}ui/loadout/`, FOV = 27, HOME = { yaw: 0.32, pitch: 0.1 };
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export function createScene(ui, models) {
  const { ctx } = ui, scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(FOV, 16 / 9, 0.05, 12), backdrop = createBackdrop(), table = new THREE.Group(); scene.add(backdrop.mesh, table);
  const light = (color, intensity, x, y, z, size) => { const l = new THREE.DirectionalLight(color, intensity); l.position.set(x, y, z); l.castShadow = true; l.shadow.mapSize.set(size, size); Object.assign(l.shadow.camera, { left: -0.75, right: 0.75, top: 0.75, bottom: -0.75, near: 0.5, far: 5 }); l.shadow.normalBias = 0.0012; l.shadow.bias = -0.0002; l.shadow.radius = 3; scene.add(l, l.target); return l; };
  light(0xffc48c, 3.4, -1.9, 1.15, 1.5, 2048); light(0xfff1dd, 1.5, 0.15, 2.4, 0.75, 2048);
  // The game may freeze shadow updates while nothing moves; this scene always needs its own. Reset by three after the pass.
  scene.onBeforeRender = (r) => { r.shadowMap.needsUpdate = true; };

  let stage = null, prepared = null, model = null, job = 0, equipped = [], frame = null, idle = 0, appear = 1, reveal = 0, pointerX = 0, pointerY = 0, focus = null;
  const pose = { yaw: HOME.yaw, pitch: HOME.pitch, zoom: 1 }, goal = { yaw: HOME.yaw, pitch: HOME.pitch, zoom: 1 }, look = new THREE.Vector3(), lookGoal = new THREE.Vector3(), v = new THREE.Vector3(); let distance = 2;
  const calm = () => ui.prefs.ui.reducedMotion;

  function prepare() {
    return (prepared ??= (async () => {
      const size = ctx.settings.quality === 'low' || ctx.settings.quality === 'medium' ? 'backdrop.2k.webp' : 'backdrop.webp', gone = (what) => (e) => console.warn(`[loadout] ${what}`, e.message);
      await Promise.all([backdrop.load(DIR + size, ctx.renderer).catch(gone('backdrop')), new HDRLoader().loadAsync(DIR + 'room.hdr').then((t) => { t.mapping = THREE.EquirectangularReflectionMapping; scene.environment = t; scene.environmentIntensity = 1.5; }).catch(gone('room light'))]);
    })());
  }
  /** Shows a weapon. Resolves with the model once it is on the turntable. */
  async function setWeapon(id, list) {
    equipped = list; if (model?.id === id) { model.equip(list); return model; } const mine = ++job, next = await models.get(id); if (mine !== job) return null;
    next.equip(equipped); const old = model; model = null; table.clear(); table.add(next.pivot); next.pivot.updateMatrixWorld(true);
    await Promise.race([ctx.renderer.compileAsync(scene, camera).catch(() => {}), new Promise((r) => setTimeout(r, 2500))]); if (mine !== job) return null;
    model = next; focus = null; fit(); appear = calm() ? 1 : 0; if (old || !calm()) pose.yaw = goal.yaw = HOME.yaw; pose.pitch = goal.pitch = HOME.pitch; goal.zoom = 1; idle = 0; look.copy(lookGoal); return next;
  }
  // The weapon fills the free area between the panels. area: { x, y, w, h } as shares of the window, y from the top.
  function fit() {
    if (!model || !frame) return; const t = Math.tan((FOV * Math.PI) / 360), aspect = innerWidth / innerHeight, long = Math.hypot(model.size.z, model.size.x), short = model.size.z < 0.35;
    distance = Math.max(long / (2 * t * aspect * frame.w * (short ? 0.62 : 0.97)), model.size.y / (2 * t * frame.h * (short ? 0.62 : 0.86))) + model.size.x / 2;
  }
  function update(dt) {
    if (!model) { reveal = damp(reveal, 1, 5, dt); step(dt); return; } model.update?.(dt);
    idle += dt; if (!drag.on && !focus && idle > 3.5 && !calm()) goal.yaw += dt * 0.16 * (1 + 2.4 * Math.sin(goal.yaw) ** 2) * Math.min(1, (idle - 3.5) / 2); // passes the narrow end views faster
    if (idle > 5 && !focus) goal.pitch = damp(goal.pitch, HOME.pitch, 0.8, dt);
    const k = calm() ? 60 : drag.on ? 22 : 7; pose.yaw = damp(pose.yaw, goal.yaw, k, dt); pose.pitch = damp(pose.pitch, goal.pitch, k, dt); pose.zoom = damp(pose.zoom, goal.zoom, calm() ? 60 : 6, dt); appear = Math.min(1, appear + dt / 0.55);
    // Muzzle to the right: -Z of the model points to +X of the picture.
    const e = 1 - (1 - appear) ** 4; table.rotation.set(pose.pitch, 0, 0); model.pivot.rotation.set(0, -Math.PI / 2 + pose.yaw - (1 - e) * 0.9, 0); model.pivot.position.set((1 - e) * -0.12, (1 - e) * -0.03, 0); table.updateMatrixWorld(true);
    if (focus) { lookGoal.copy(focus).applyMatrix4(model.root.matrixWorld).multiplyScalar(0.5); } else lookGoal.set(0, 0, 0);
    look.x = damp(look.x, lookGoal.x, 7, dt); look.y = damp(look.y, lookGoal.y, 7, dt); look.z = damp(look.z, lookGoal.z, 7, dt); step(dt);
  }
  function step(dt) {
    const t = Math.tan((FOV * Math.PI) / 360), d = distance / pose.zoom, u = backdrop.uniforms, px = calm() ? 0 : pointerX, py = calm() ? 0 : pointerY; u.amount.value = damp(u.amount.value, u.map.value ? 1 : 0, 5, dt); u.time.value = calm() ? 0 : (u.time.value + dt) % 1; u.aspect.value = innerWidth / innerHeight; u.px.value = ctx.renderer.domElement.height;
    u.shift.value.set(damp(u.shift.value.x, px * 0.006 + look.x * 0.05, 4, dt), damp(u.shift.value.y, -py * 0.004 + look.y * 0.05, 4, dt)); u.zoom.value = 1 + (pose.zoom - 1) * 0.12;
    if (frame) { camera.position.set(look.x - (2 * (frame.x + frame.w / 2) - 1) * t * camera.aspect * d, look.y + (2 * (frame.y + frame.h / 2) - 1) * t * d, look.z + d); camera.updateMatrixWorld(); }
  }
  const drag = { on: false };
  return {
    scene, camera, prepare, setWeapon,
    equip(list) { equipped = list; const m = model; if (!m) return; const done = m.equip(list); fit(); done?.then?.(() => { if (model === m) fit(); }); },
    show(element) { if (!stage) stage = ui.stage.show({ element, scene, camera, update, exposure: 1.05 }); idle = 0; },
    hide() { stage?.stop(); stage = null; drag.on = false; focus = null; goal.zoom = 1; },
    setFrame(f) { frame = f; fit(); }, turn(dx, dy) { idle = 0; focus = null; goal.yaw += dx; goal.pitch = Math.min(1.1, Math.max(-0.9, goal.pitch + dy)); }, hold(on) { drag.on = on; idle = 0; },
    zoom(f) { idle = 0; goal.zoom = !f ? 1 : Math.min(2.6, Math.max(0.8, goal.zoom * f)); }, pointer(x, y) { pointerX = x; pointerY = y; },
    /** Moves the camera to the place of an attachment, null goes back. */
    focus(kind, id) { idle = 0; const was = focus; focus = model && kind ? model.anchor(id, kind) : null; if (focus) { goal.zoom = 1.3; goal.yaw = goal.yaw - wrap(goal.yaw - (kind === 'muzzle' || kind === 'barrel' ? 0.5 : 0.24)); goal.pitch = kind === 'under' || kind === 'magazine' || kind === 'trigger' ? -0.02 : 0.12; } else if (was) goal.zoom = 1; },
    /** Position of an attachment place on the screen in CSS pixels, or null. */
    project(kind, id, out) { if (!model || appear < 0.9) return null; v.copy(model.anchor(id, kind)).applyMatrix4(model.root.matrixWorld).project(camera); out.x = (v.x * 0.5 + 0.5) * innerWidth; out.y = (0.5 - v.y * 0.5) * innerHeight; return out; },
    get model() { return model; }, get pose() { return pose; },
  };
}
