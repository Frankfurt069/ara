import { PerspectiveCamera, Vector3, MathUtils } from 'three';
import { h } from '../shell/dom.js';
import { COUNT } from './schema.js';
// Window into the real map with the chosen field of view. Dragging turns the view exactly as the mouse does in the game, right button = aiming.
const { degToRad, radToDeg, clamp, damp } = MathUtils, ASPECT = 16 / 9;
export function createView(ui) {
  const { ctx } = ui, cam = new PerspectiveCamera(60, ASPECT, 0.05, 600), at = new Vector3(); let yaw = 0, pitch = 0, stage = null, item = null, aim = 0, wantAim = false, held = false;
  const note = h('span', { class: 'view__note' }), el = h('div', { class: 'view' }, h('i', { class: 'view__cross' }), note); cam.rotation.order = 'YXZ';
  el.addEventListener('pointerdown', (e) => { if (e.button !== 0 && e.button !== 2) return; e.preventDefault(); held = true; wantAim = e.button === 2; try { el.requestPointerLock?.({ unadjustedMovement: true })?.catch?.(() => el.requestPointerLock()?.catch?.(() => {})); } catch { /* dragging works without it */ } });
  const release = () => { if (!held) return; held = wantAim = false; if (document.pointerLockElement === el) document.exitPointerLock(); };
  addEventListener('pointerup', release); addEventListener('blur', release);
  addEventListener('mousemove', (e) => { if (!held || !stage) return; const st = ctx.settings, k = COUNT * st.sensitivity * (1 + (st.adsSensitivity * (ctx.weapons?.zoomSens ?? 0.75) - 1) * aim); yaw -= e.movementX * k; pitch = clamp(pitch - e.movementY * k * (st.invertY ? -1 : 1), -1.4, 1.4); });
  function place() { // the player's own eyes while a match is paused, else the first spawn point
    const p = ctx.player, spawn = ctx.world?.spawns?.player?.[0]; if (ctx.state === 'paused' && p?.eye) { at.copy(p.eye); yaw = p.yaw; pitch = p.pitch; return; }
    if (spawn?.pos) { at.copy(spawn.pos); at.y += 1.66; yaw = spawn.yaw ?? 0; } else at.set(0, 1.7, 14); pitch = 0;
  }
  return { el, get active() { return !!stage; },
    show(next) { item = next; note.textContent = next?.zoom ? 'Rechte Maustaste halten und ziehen' : 'Ziehen zum Umsehen, rechte Taste zum Zielen'; if (stage || !ctx.scene) return; place(); stage = ui.stage.show({ element: el, scene: ctx.scene, camera: cam, update }); },
    remeasure() { stage?.remeasure(); }, hide() { release(); stage?.stop(); stage = null; aim = 0; } };
  function update(dt) {
    aim = damp(aim, wantAim || (item?.zoom && !held) ? 1 : 0, 14, dt); const fov = ctx.settings.fov, wide = Math.tan(degToRad(fov) / 2), near = Math.tan(degToRad(fov * (ctx.weapons?.adsFov ?? 0.8)) / 2), v = radToDeg(2 * Math.atan((wide ** (1 - aim) * near ** aim) / ASPECT));
    if (Math.abs(v - cam.fov) > 1e-3) { cam.fov = v; cam.updateProjectionMatrix(); } cam.position.copy(at); cam.rotation.set(pitch, yaw, 0); cam.updateMatrixWorld();
  }
}

/** A piece of the HUD in small: shows size, opacity, contrast, colours and crosshair at once. */
export function createHudSample(ui) {
  const { settings } = ui.ctx, tag = (cls, name, m) => h('div', { class: `sample__tag ${cls}` }, h('i', {}), h('span', {}, name), h('b', { class: 'num' }, m));
  const cross = h('div', { class: 'sample__cross' }, h('i', {}), h('i', {}), h('i', {}), h('i', {}));
  const el = h('div', { class: 'sample', 'aria-hidden': 'true' }, h('div', { class: 'sample__tags' }, tag('is-foe', 'Gegner', '24 m'), tag('is-good', 'Kristallhof', '41 m')), cross, h('div', { class: 'sample__ammo' }, h('b', { class: 'num' }, '23'), h('span', { class: 'num' }, '150'), h('em', {}, 'Falk 7')));
  return { el, update() { cross.hidden = !settings.crosshair; } };
}
