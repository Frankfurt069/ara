// Slots for the specialist files next to this one: tuning.js, slide.js, mantle.js, camera.js, health.js.
// None of them has to exist. Every slot starts with the default in base/ and is replaced only by a file that loads,
// creates and has all required hooks. If a hook throws while playing, the error is reported once and that slot returns to the default.
//
// tuning.js exports `TUNING` (any subset of base/tuning.js). The others export `create(p, ctx, kit) -> hooks` (may be async).
//   p    the ctx.player object. Hooks read and write p.pos p.vel p.yaw p.pitch p.stance p.grounded p.groundNormal p.mantling p.health ...
//   kit  { tune, world, intent, base }: live tuning, collision world, input of this frame (intent.js), the default hooks of the slot (to wrap them)
//
//   slide   tryStart()->bool    crouch was pressed; start by setting p.stance = 'slide'; check speed, p.grounded and cooldown yourself
//           update(dt)          every movement step (at most 1/120 s) while p.stance === 'slide'; owns horizontal p.vel; ends by changing p.stance
//           cancel(reason)      'jump' (vertical speed is set right after), 'crouch', 'mantle' or 'death': leave the 'slide' stance
//   mantle  tryStart()->bool    jump is buffered and forward is held, on the ground or in the air; start by setting p.mantling = true
//           update(dt)          every movement step while p.mantling; owns p.pos and p.vel; ends with p.mantling = false
//           cancel(reason)
//   camera  look(dt)            once per frame before movement: apply ctx.input.mouse to p.yaw and p.pitch
//           update(dt, rig)     once per frame after movement: write p.eye and ctx.camera, add rig exactly as given (only rig.eye may be smoothed)
//           addRecoil(pitch, yaw), shake(amount)
//   health  damage(amount, fromPos, info)   only called while alive and playing; emits player:hurt and player:death
//           update(dt)          every frame while playing, also when dead
//           respawn(spawn)      set health, armor and alive
//   all     reset()             required: back to rest (respawn, or this slot is taken over)
//           tick(dt)            optional: once per frame before movement while alive (cooldowns)
//           land(speed)         optional: touched the ground after a fall, m/s
//           camera(rig, dt)     optional: add to rig { eye, x, y, z, pitch, yaw, roll, fov }: eye height above the feet in metres,
//                               world offset in metres, radians, horizontal degrees. Reset every frame, not smoothed for you.
import * as baseSlide from './base/slide.js';
import * as baseMantle from './base/mantle.js';
import * as baseCamera from './base/camera.js';
import * as baseHealth from './base/health.js';
import { applyTuning } from './base/tuning.js';

const SLOTS = {
  slide: { base: baseSlide, required: ['tryStart', 'update', 'cancel', 'reset'] },
  mantle: { base: baseMantle, required: ['tryStart', 'update', 'cancel', 'reset'] },
  camera: { base: baseCamera, required: ['look', 'update', 'addRecoil', 'shake', 'reset'] },
  health: { base: baseHealth, required: ['damage', 'update', 'respawn', 'reset'] },
};
const OPTIONAL = ['tick', 'land', 'camera'];
export const PART_NAMES = ['tuning', ...Object.keys(SLOTS)];

function report(ctx, where, e) {
  console.error(`[player ${where}]`, e); ctx.errors?.push({ name: `player/${where}`, message: String(e?.stack || e) });
}

// loaders: { slide: () => Promise<module>, ... }; names without a file are simply absent.
export async function loadModules(ctx, loaders) {
  const mods = {};
  for (const name of PART_NAMES) if (loaders[name]) { try { mods[name] = await loaders[name](); } catch (e) { report(ctx, name, e); } }
  if (mods.tuning) applyTuning(mods.tuning.TUNING);
  return mods;
}

export async function createParts(mods, p, ctx, kit) {
  const parts = {};
  for (const [name, { base: baseModule, required }] of Object.entries(SLOTS)) {
    const base = baseModule.create(p, ctx, kit); let hooks = base;
    if (mods[name]) try {
      const own = await mods[name].create(p, ctx, { ...kit, base }), missing = required.filter((h) => typeof own?.[h] !== 'function');
      if (missing.length) throw new Error(`missing hooks: ${missing.join(', ')}`); hooks = own;
    } catch (e) { report(ctx, name, e); }
    const slot = (parts[name] = { get isDefault() { return hooks === base; } });
    for (const h of [...required, ...OPTIONAL]) slot[h] = (a, b, c) => {
      try { return hooks[h]?.(a, b, c); } catch (e) {
        if (!slot[`failed_${h}`]) { slot[`failed_${h}`] = true; report(ctx, `${name}.${h}`, e); }
        if (hooks === base) return undefined;
        hooks = base; base.reset(); return base[h]?.(a, b, c);
      }
    };
  }
  return parts;
}
