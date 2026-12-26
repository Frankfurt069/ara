// Movement numbers of ARA, merged over base/tuning.js by parts.js. Metres, seconds, m/s.
// Only what differs from the defaults, or what the feel depends on, is listed. slide.js, mantle.js, camera.js and health.js keep their own numbers.
// Check after every change:  node src/player/test/feel.mjs   (measures the real controller, compares with version 1, fails outside the targets)
//
// How the ground numbers work together. While a key is held:  dv/dt = accel - friction * moveFriction * v
//   reachable speed  = accel / (friction * moveFriction)      must stay above sprint * 1.02 * fastest weapon (1.10), or light weapons never get there
//   time to speed v  = -ln(1 - v / reachable) / (friction * moveFriction)
// One curve therefore gives both characters: a walk that is there almost at once, for peeking, and a sprint that has to be run up.
// After letting go only `friction` counts: exponential down to stopSpeed, then a straight line to zero, so the body stands instead of gliding out.

// A jump is described by what is seen of it; speed and gravity follow. Gravity is well above the real 9.8: at this eye height a real one looks like the moon.
const JUMP = { height: 0.92, airTime: 0.66 };

export const TUNING = {
  walk: 4.7, sprint: 7, crouch: 2.5, prone: 1,
  back: 0.86, // running backwards never outruns someone who follows
  ads: 0.6,
  accel: 50, friction: 13, moveFriction: 0.43, stopSpeed: 2.6,
  overspeedDrag: 5.5, // from sprint to walk, aim or crouch, and on top of friction when a sprint is let go: firm, without a jerk

  jump: (4 * JUMP.height) / JUMP.airTime, gravity: (8 * JUMP.height) / JUMP.airTime ** 2,
  airAccel: 8, // corrects a jump, does not turn it round
  coyote: 0.1, jumpBuffer: 0.14,

  // Length of a step sets the rhythm of sound, camera and weapon: about 2.7 steps per second walking and 3 sprinting.
  strideWalk: 1.75, strideSprint: 2.35,
};
