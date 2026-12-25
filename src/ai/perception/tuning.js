// Numbers of the perception. Metres, seconds, radians.
export const SIGHT = {
  range: 75, near: 1.9, // near: felt without looking
  // Attention by angle from the line of sight: [angle, factor], linear in between. Wider when suspicious or fighting.
  cone: [[0.42, 1], [0.95, 0.42], [1.4, 0.1], [1.5, 0]], widen: { calm: 1, suspicious: 1.08, combat: 1.16 },
  // The same for angles above or below. Hardly anybody looks up.
  tilt: [[0.32, 1], [0.7, 0.3], [1.05, 0]],
  noticeBase: 0.14, noticeScale: 30, noticePower: 1.5, // time to notice = base + (distance / scale) ^ power * 1.15
  reacquire: 0.09, surprise: 0.32, linger: 0.17,
  smokeDepth: 1.3, smokeTime: 14,
};
export const HEARING = {
  // How much farther a sound seems behind a wall.
  wall: { shot: 1.2, explosion: 1.1, other: 1.7 },
  surface: { metal: 1.25, water: 1.3, glass: 1.35, salt: 1.12, wood: 1.08, dirt: 0.82, fabric: 0.7 },
  comradeFire: 45,
};
export const MEMORY = {
  growth: 2.2, maxError: 30, // a belief gets worse by this many metres every second
  followTime: 0.7, disproveAfter: 1.6, alarmTime: 75, decay: 0.09,
};
export const COMMS = {
  shout: 26, wall: 1.6, radio: 60,
  shoutDelay: [0.4, 0.8], radioDelay: [2.4, 3.6], // the time to stop the speaker
  updateEvery: [4, 6.5], echo: 4,
};

/** Value of a [[x, y], ...] table at x; the first y before it, the last after it. */
export function table(points, x) {
  if (x <= points[0][0]) return points[0][1];
  for (let i = 1; i < points.length; i++) if (x < points[i][0]) { const [x0, y0] = points[i - 1], [x1, y1] = points[i]; return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0); }
  return points[points.length - 1][1];
}
