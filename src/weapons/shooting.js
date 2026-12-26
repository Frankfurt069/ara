// Turns machine shots into hits: hitscan against world and enemies, thin-wall penetration, damage, effects and events.
// Every other system is optional. Vectors in event payloads are reused: listeners copy what they keep.
import * as THREE from 'three';
import { damageAt, spreadAngle, spreadDir } from './ballistics.js';
import { MELEE } from './data.js';
const SOFT = { glass: 1, wood: 1, fabric: 1, salt: 0.5, metal: 0.35, dirt: 0.3, concrete: 0.3 };
export function createShooting(w, ctx) {
  const V = () => new THREE.Vector3(), aim = V(), dir = V(), from = V(), end = V(), muzzle = V(), viewMuzzle = V(), VIEW = { view: true, world: muzzle, id: '', ads: 0, muzzle: null, barrel: null, port: null }, eject = V(), vel = V(), back = V(), probe = V(), side = V(), top = V(), { events } = ctx;
  const fire = { weapon: '', origin: V(), dir: V(), suppressed: false, muzzle }, spread = { ads: 0, move: 0, air: false, low: false, bloom: 0 };
  // The AI team may emit hit/kill itself; then we stay silent.
  let sawHit = false, sawKill = false; events.on('hit', () => { sawHit = true; }); events.on('kill', () => { sawKill = true; });
  function strike(h, damage, d, weapon) {
    const e = h.enemy, before = e?.alive !== false, info = { part: h.part, dir: d, point: h.point, weapon, fromPos: ctx.player?.pos ?? ctx.camera.position, scaled: true }; sawHit = sawKill = false;
    const r = ctx.ai?.damage ? ctx.ai.damage(e, damage, info) : e?.damage?.(damage, info), killed = before && (r === true || r?.killed === true || e?.alive === false || e?.health <= 0);
    ctx.fx?.blood?.(h.point, h.normal); if (!sawHit) events.emit('hit', { part: h.part, damage, killed, point: h.point, enemy: e }); if (killed && !sawKill) events.emit('kill', { enemy: e, weapon, headshot: h.part === 'head' });
  }
  function bullet(s, d) {
    from.copy(ctx.camera.position); let travelled = 0, power = 1; const max = 220;
    for (let layer = 0; layer < 3; layer++) {
      const wall = ctx.world?.raycast?.(from, d, max - travelled) ?? null, foe = ctx.ai?.hitTest?.(from, d, wall ? wall.distance : max - travelled) ?? null;
      if (foe) { strike(foe, damageAt(s, travelled + foe.distance, foe.part) * power, d, s.id); end.copy(foe.point); return; }
      if (!wall) { end.copy(from).addScaledVector(d, max - travelled); return; }
      end.copy(wall.point); ctx.fx?.impact?.(wall.point, wall.normal, wall.surface);
      const depth = s.penetration * (SOFT[wall.surface] ?? 0.3); if (depth < 0.01) return;
      // Look back from behind the wall: an exit face within reach means the bullet goes through.
      probe.copy(wall.point).addScaledVector(d, depth); const out = ctx.world.raycast(probe, back.copy(d).negate(), depth - 0.002); if (!out) return;
      const thick = depth - out.distance; power *= 1 - 0.7 * (thick / depth) - 0.1; if (power < 0.15) return; ctx.fx?.impact?.(out.point, out.normal, wall.surface);
      travelled += wall.distance + thick; from.copy(out.point).addScaledVector(d, 0.004);
    }
  }
  const api = {
    /** current cone half angle in radians; the crosshair can use it */
    spread() { const p = ctx.player, m = w.machine; spread.ads = m.ads; spread.move = Math.min(1, p?.moveAmount ?? 0); spread.air = p?.grounded === false; spread.low = p?.stance === 'crouch' || p?.stance === 'prone'; spread.bloom = m.bloom; return spreadAngle(w.current.stats, spread); },
    shot(index) {
      const s = w.current.stats, cam = ctx.camera, rig = w.rig; cam.getWorldDirection(aim); rig.toWorld(rig.parts.muzzle, muzzle); const a = api.spread();
      for (let i = 0; i < s.pellets; i++) { spreadDir(dir, aim, a, i, s.pellets); bullet(s, dir); if (s.tracerEvery && index % s.tracerEvery === 0 && !s.suppressed) ctx.fx?.tracer?.(muzzle, end); }
      // The flash is drawn in the viewmodel scene (opts.view, opts.world = same point in the level); the level gets its own light.
      VIEW.id = s.id; VIEW.ads = w.machine.ads; VIEW.muzzle = rig.parts.muzzle; VIEW.barrel = rig.cant; ctx.fx?.muzzle?.(rig.parts.muzzle.getWorldPosition(viewMuzzle), aim, s.suppressed ? 'suppressed' : s.flash, VIEW); if (!s.suppressed) ctx.fx?.light?.(muzzle, 0xffc48a, 5, 0.05, 7); rig.kickFlash(s.suppressed ? 0.25 : 1); if (!s.cycle) api.shell();
      fire.weapon = s.id; fire.suppressed = s.suppressed; fire.origin.copy(cam.position); fire.dir.copy(aim); events.emit('weapon:fire', fire);
    },
    shell() { const c = ctx.camera; w.rig.toWorld(w.rig.parts.ejection, eject); side.set(1, 0, 0).applyQuaternion(c.quaternion); top.set(0, 1, 0).applyQuaternion(c.quaternion); vel.copy(side).multiplyScalar(2.1 + Math.random() * 0.8).addScaledVector(top, 1.3 + Math.random() * 0.6); if (ctx.player?.vel) vel.add(ctx.player.vel); VIEW.port = w.rig.parts.ejection; ctx.fx?.shell?.(eject, vel, w.current.stats.flash, VIEW); },
    melee() {
      ctx.camera.getWorldDirection(aim); const o = ctx.camera.position; let hit = null;
      // Three rays, centre first: forgiving without a wide sweep through walls.
      for (let i = 0; i < 3 && !hit; i++) { dir.copy(aim); if (i) { side.set(i === 1 ? 0.22 : -0.22, -0.08, 0).applyQuaternion(ctx.camera.quaternion); dir.add(side).normalize(); } const wall = ctx.world?.raycast?.(o, dir, MELEE.range); hit = ctx.ai?.hitTest?.(o, dir, wall ? wall.distance : MELEE.range) ?? null; if (hit) strike(hit, MELEE.damage, dir, 'melee'); }
      let surface = hit ? 'flesh' : null; if (!hit) { const wall = ctx.world?.raycast?.(o, aim, MELEE.range); if (wall) { surface = wall.surface; ctx.fx?.impact?.(wall.point, wall.normal, wall.surface); } }
      ctx.player?.shake?.(surface ? 0.25 : 0.08); events.emit('weapon:melee', { weapon: w.current.id, surface }); return surface;
    },
  };
  return api;
}
