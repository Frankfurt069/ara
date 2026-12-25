// Builds ctx.player and runs one frame: look, stance, movement steps, gait, camera.
import { Vector3, MathUtils } from 'three';
import { TUNING as tune } from './base/tuning.js';
import { createParts } from './parts.js';
import { createIntent } from './intent.js';
import { createStance } from './stance.js';
import { createMotor } from './motor.js';
import { createGait } from './gait.js';
import { createFlatWorld } from './flatWorld.js';
const MAX_STEP = 1 / 120;

export async function createController(ctx, mods = {}) {
  const p = {
    pos: new Vector3(0, 0, 14), vel: new Vector3(), yaw: 0, pitch: 0, eye: new Vector3(), height: tune.heights.stand,
    health: tune.health, armor: tune.armor, alive: true, grounded: true, groundNormal: new Vector3(0, 1, 0), stance: 'stand', sprinting: false, mantling: false,
    adsAmount: 0, // 0 to 1, written by the weapons system
    moveAmount: 0, bob: 0, surface: 'concrete', stepOffset: 0,
  };
  const world = ctx.world?.capsuleMove && ctx.world.raycast ? ctx.world : createFlatWorld();
  const intent = createIntent(p, ctx, tune), kit = { tune, world, intent }, rig = { eye: 0, x: 0, y: 0, z: 0, pitch: 0, yaw: 0, roll: 0, fov: 0 };
  // The public functions exist before the parts, because a part may keep a reference to them.
  let parts;
  Object.assign(p, {
    damage(amount, fromPos, info) { if (p.alive && ctx.state === 'playing' && amount > 0) { parts.health.damage(amount, fromPos, info); if (!p.alive) die(); } },
    addRecoil(pitch, yaw) { parts.camera.addRecoil(pitch, yaw); },
    shake(amount) { parts.camera.shake(amount); },
    respawn(spawn) {
      if (spawn?.pos) p.pos.copy(spawn.pos); p.yaw = spawn?.yaw ?? 0; p.pitch = 0; p.vel.set(0, 0, 0);
      p.stance = 'stand'; p.height = tune.heights.stand; p.sprinting = p.mantling = false; p.grounded = true; intent.clear(); motor.reset(); gait.reset();
      for (const name in parts) parts[name].reset(); parts.health.respawn(spawn); ctx.events.emit('player:respawn', {});
    },
    update,
  });
  parts = p.parts = await createParts(mods, p, ctx, kit);
  const gait = createGait(p, ctx, kit), stance = createStance(p, kit, parts);
  const motor = createMotor(p, ctx, kit, parts, stance, (speed) => { gait.feelGround(); for (const name in parts) parts[name].land(speed); ctx.events.emit('player:land', { speed, surface: p.surface }); });

  function die() { intent.clear(); p.sprinting = false; if (p.mantling) parts.mantle.cancel('death'); if (p.stance === 'slide') parts.slide.cancel('death'); }
  function update(dt) {
    if (ctx.debug?.pinned || !(dt > 0)) return;
    if (ctx.state === 'playing') {
      parts.health.update(dt);
      if (p.alive) { parts.camera.look(dt); intent.read(dt); for (const name in parts) parts[name].tick(dt); stance.update(); }
      const n = Math.ceil(dt / MAX_STEP - 1e-6); for (let i = 0; i < n; i++) motor.step(dt / n); // a dead body still falls and comes to rest
      stance.fit(); gait.update(dt);
    }
    p.stepOffset = MathUtils.clamp(MathUtils.damp(p.stepOffset, 0, 18, dt), -0.5, 0.5);
    rig.x = rig.z = rig.pitch = rig.yaw = rig.roll = rig.fov = 0; rig.y = p.stepOffset; rig.eye = tune.eyes[p.stance] ?? tune.eyes.stand;
    parts.slide.camera(rig, dt); parts.mantle.camera(rig, dt); parts.health.camera(rig, dt);
    parts.camera.update(dt, rig);
  }
  return p;
}
