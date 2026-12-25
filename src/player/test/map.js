// Browser check on the real map: node tools/test/shot.mjs <outDir> --js "import('/src/player/test/map.js').then((m) => m.run())"
import { attach } from './harness.js';
import { TUNING } from '../base/tuning.js';
const r2 = (v) => +v.toFixed(2);
export function run() {
  const g = attach(window.__ARA), { p, ctx } = g, out = {}, E = -Math.PI / 2, W = Math.PI / 2, S = Math.PI;
  const at = () => [r2(p.pos.x), r2(p.pos.y), r2(p.pos.z)];
  const go = (name, [x, y, z, yaw], seconds, keys, opt = {}) => {
    let air = 0, n = 0, jerk = 0, lastEye = null, minSpeed = 99, top = -99; g.place(x, y, z, yaw); g.run(0.4);
    g.run(seconds, keys, { ...opt, each: (q, t) => { n++; if (!q.grounded) air++; if (lastEye !== null) jerk = Math.max(jerk, Math.abs(q.eye.y - lastEye)); lastEye = q.eye.y; if (t > 0.3) minSpeed = Math.min(minSpeed, g.speed()); top = Math.max(top, q.pos.y); } });
    out[name] = { end: at(), top: r2(top), airShare: r2(air / n), minSpeed: r2(minSpeed), eyeJumpPerFrame: r2(jerk), jumps: g.count('jump'), stance: p.stance };
  };
  go('bridge stairs up', [-23.5, 0.05, -2, E], 2, ['forward', 'sprint']); go('bridge stairs down', [-12, 5.05, -2, W], 2, ['forward', 'sprint']);
  const sprint = TUNING.sprint; TUNING.sprint = 10; go('stairs down at 10 m/s', [-12, 5.05, -2, W], 1.6, ['forward', 'sprint']); TUNING.sprint = sprint;
  go('hall stairs up', [-14.5, 0.05, -22.5, 0], 1.6, ['forward']); go('kerb', [6, 0.05, 14, 0], 1.2, ['forward']);
  go('pump base 0.4 m step', [-36, 0.05, 23, 0], 0.7, ['forward']); go('into wall', [0, 0.05, 31, S], 1.5, ['forward', 'sprint']);
  g.place(-18, 1.6, -2, E); g.run(0.5); const a = at(); g.run(3); out['standing still on stairs'] = { from: a, to: at() };
  // Mantle: search the map for ledges from the player spawns, then climb them.
  const spots = []; for (let x = -40; x <= 42 && spots.length < 6; x += 1.5) for (let z = -30; z <= 32 && spots.length < 6; z += 1.5) { g.place(x, 0.05, z, (spots.length % 4) * W); g.run(0.1); if (Math.abs(p.pos.y) > 0.1) continue; g.run(0.03, ['forward'], { press: ['jump'] }); if (p.mantling) { const from = at(); g.run(0.8, ['forward']); spots.push([...from, '->', ...at()]); x += 6; } }
  out.mantle = spots;
  // Random walk: must stay inside the map, never below the floor, never NaN.
  let seed = 5, low = 99, far = 0, bad = 0; const exits = []; let inside = null; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, keys = ['forward', 'left', 'right', 'sprint', 'back'];
  for (const s of ctx.world.spawns.player) { g.place(s.pos.x, s.pos.y, s.pos.z, s.yaw); for (let i = 0; i < 60; i++) { p.yaw = rnd() * 6.28; g.run(0.5, keys.filter((_, k) => rnd() < [0.9, 0.2, 0.2, 0.7, 0.05][k]), { fps: 30 + Math.round(rnd() * 100), press: ['jump', 'crouch'].filter(() => rnd() < 0.3), each: () => { low = Math.min(low, p.pos.y); far = Math.max(far, Math.abs(p.pos.x), Math.abs(p.pos.z)); if (!Number.isFinite(p.pos.x + p.eye.y)) bad++; if (p.pos.y > -0.6 && Math.abs(p.pos.x) < 43.6 && Math.abs(p.pos.z) < 33.8) inside = [...at(), p.mantling]; else if (inside) { exits.push([...inside, '->', ...at()]); inside = null; } } }); } }
  out.randomWalk = { lowest: r2(low), farthest: r2(far), bad, exits: exits.slice(0, 8) }; const t0 = performance.now(); g.place(-6, 0.05, 28); g.run(4, ['forward', 'sprint']); out.msPerUpdate = +((performance.now() - t0) / 480).toFixed(3);
  out.errors = ctx.errors; const sp = ctx.world.spawns.player[0]; p.respawn(sp); return out;
}
// Puts the player into a pose and freezes the update there, so that a picture can be taken.
export function pose(name) {
  const g = attach(window.__ARA), { p, ctx } = g; ctx.debug.pinned = false; const update = (p.realUpdate ??= p.update); p.update = update;
  if (name === 'stand') { g.place(-6, 0.05, 28, 0.6); g.run(0.5); }
  if (name === 'slide') { g.place(-6, 0.05, 28, 0.6); g.run(0.6, ['forward', 'sprint']); g.run(0.25, ['forward', 'sprint'], { press: ['crouch'] }); }
  if (name === 'stairs') { g.place(-23.5, 0.05, -2, -Math.PI / 2); g.run(1.2, ['forward']); }
  if (name === 'dead') { g.place(-6, 0.05, 28, 0.6); p.damage(999, null); g.run(1); }
  p.update = () => {};
}
