// Measures how the player moves, through the same input path as a person. g comes from harness.js, so this runs in Node and on the real map.
// Needs flat, free ground around `at`: 18 m ahead (10 without the step rhythm), 6 m to the right, 6 m back and 3 m to the left. Times in seconds, lengths in metres.
const SPRINT = ['forward', 'sprint'];
export function measure(g, { fps = 240, at = [0, 0, 0], yaw = 0 } = {}) {
  const { p, ctx } = g, tune = ctx.tuneForTest, dt = 1 / fps, m = {}, o = { fps };
  const start = (ads = 0) => { g.place(...at, yaw); g.run(0.25, [], o); g.p.adsAmount = ads; g.log.length = 0; };
  const from = () => { const x = p.pos.x, z = p.pos.z; return () => Math.hypot(p.pos.x - x, p.pos.z - z); };
  const ahead = () => -Math.sin(yaw) * p.vel.x - Math.cos(yaw) * p.vel.z, toRight = () => Math.cos(yaw) * p.vel.x - Math.sin(yaw) * p.vel.z;
  // Holds keys until done() is true. Returns the time, or Infinity after `limit`.
  const until = (keys, done, limit = 2) => { for (let t = dt; t <= limit; t += dt) { g.run(dt, keys, o); if (done()) return t; } return Infinity; };
  const top = (keys, ads = 0, press = []) => { start(ads); if (press.length) g.run(dt, [], { ...o, press }); g.run(1.2, keys, o); const v = g.speed(); p.adsAmount = 0; return v; };

  m.walkSpeed = top(['forward']); m.sprintSpeed = top(SPRINT); m.backSpeed = top(['back']); m.strafeSpeed = top(['right']); m.diagonalSpeed = top(['forward', 'right']);
  m.adsSpeed = top(['forward'], 1); m.crouchSpeed = top(['forward'], 0, ['crouch']); m.proneSpeed = top(['forward'], 0, ['prone']);
  start(); m.walkTime = until(['forward'], () => g.speed() >= m.walkSpeed * 0.95);
  start(); m.sprintTime = until(SPRINT, () => g.speed() >= m.sprintSpeed * 0.95);
  start(); g.run(1, ['forward'], o); m.walkToSprint = until(SPRINT, () => g.speed() >= m.sprintSpeed * 0.95);
  start(); g.run(1, ['forward'], o); let way = from(); m.walkStop = until([], () => g.speed() < 0.05); m.walkStopWay = way();
  start(); g.run(1, SPRINT, o); way = from(); m.sprintStop = until([], () => g.speed() < 0.05); m.sprintStopWay = way();
  start(); g.run(0.6, ['left'], o); m.strafeFlip = until(['right'], () => toRight() >= m.strafeSpeed * 0.95);
  start(); way = from(); m.peek = until(['right'], () => way() >= 0.7);
  start(1); way = from(); m.peekAds = until(['right'], () => way() >= 0.7); p.adsAmount = 0;

  start(); let y0 = p.pos.y, peak = 0; g.run(dt, [], { ...o, press: ['jump'] }); let air = dt; for (; !p.grounded && air < 3; air += dt) { peak = Math.max(peak, p.pos.y - y0); g.run(dt, [], o); } m.jumpHeight = peak; m.jumpTime = air; m.landSpeed = g.log.find((e) => e.e === 'land')?.speed ?? 0;
  start(); g.run(0.8, SPRINT, o); way = from(); g.run(dt, SPRINT, { ...o, press: ['jump'] }); until(SPRINT, () => p.grounded); m.sprintJumpWay = way();
  start(); g.run(1, ['forward'], o); g.run(dt, ['forward'], { ...o, press: ['jump'] }); g.run(0.02, ['forward'], o); const v = ahead(); until(['back'], () => p.grounded); m.airChange = v - ahead();

  start(); g.run(0.8, SPRINT, o); way = from(); g.run(dt, SPRINT, { ...o, press: ['crouch'] }); m.slidePeak = 0; m.slideTime = dt + until(SPRINT, () => { m.slidePeak = Math.max(m.slidePeak, g.speed()); return p.stance !== 'slide'; }); m.slideWay = way(); m.slideExit = g.speed();
  start(); m.sprintToSlide = until(SPRINT, () => g.speed() >= tune.slideMin);

  const rhythm = (keys) => { start(); g.run(0.5, keys, o); g.log.length = 0; g.run(2, keys, o); return g.count('step') / 2; };
  m.walkSteps = rhythm(['forward']); m.sprintSteps = rhythm(SPRINT); start(); return m;
}
// The fastest a perfect player gets by jumping without pause and steering each jump sideways. Needs endless ground.
export function hopSpeed(g, { fps = 120, jumps = 8, sprint = 7, airAccel = 8 } = {}) {
  g.place(0, 0, 0); g.run(0.6, SPRINT, { fps }); let best = 0;
  for (let n = 0; n < jumps * fps && g.count('jump') <= jumps; n++) {
    const v = g.speed(), off = Math.acos(Math.min(1, Math.max(0, (sprint * 1.02 - airAccel / fps) / v))); g.p.yaw = Math.atan2(-g.p.vel.x, -g.p.vel.z) + (g.count('jump') & 1 ? off : -off);
    g.run(1 / fps, SPRINT, { fps, press: ['jump'] }); best = Math.max(best, g.speed());
  }
  return best;
}
