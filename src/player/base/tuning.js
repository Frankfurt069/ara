// Default movement numbers. A specialist file src/player/tuning.js may export TUNING with any subset; it is merged over these.
// Everything in the player reads the live TUNING object, so values can also be changed at run time.
export const DEFAULTS = Object.freeze({
  // ground speeds, m/s
  walk: 4.7, sprint: 7, crouch: 2.5, prone: 1.1, back: 1, ads: 0.62,
  accel: 62, airAccel: 14, friction: 11, moveFriction: 0.55, stopSpeed: 2, overspeedDrag: 9,
  // air
  jump: 5.4, gravity: 15.5, maxFall: 40, coyote: 0.1, jumpBuffer: 0.12, landMin: 2,
  // body: capsule heights and eye heights per stance, metres
  radius: 0.35, heights: { stand: 1.8, crouch: 1.2, slide: 0.95, prone: 0.74 }, eyes: { stand: 1.66, crouch: 1.08, slide: 0.8, prone: 0.45 },
  stepHeight: 0.42, stepSpeed: 5, snapDown: 0.42,
  // slide
  slideSpeed: 9.4, slideTime: 0.72, slideMin: 5.6, slideDrag: 1.5, slideCooldown: 0.9,
  // health
  health: 100, armor: 50, armorShare: 0.6, regenDelay: 4.5, regen: 38,
  // footsteps, metres per step
  strideWalk: 1.9, strideSprint: 2.5,
});
export const TUNING = structuredClone(DEFAULTS);
export function applyTuning(values) {
  for (const [k, v] of Object.entries(values ?? {})) TUNING[k] = v && typeof v === 'object' && !Array.isArray(v) ? { ...TUNING[k], ...v } : v;
}
