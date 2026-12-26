import test from 'node:test'; import assert from 'node:assert/strict'; import { SmokeField, TIMES, NX, NY } from './field.js';
const SUN = { x: 0.62, y: 0.52, z: 0.42 }, FLOOR = [[-50, -1, -50], [50, 0, 50]];
const world = (boxes) => (o, d, max) => {
  let best = null;
  for (const [a, b] of boxes) {
    let t0 = -1e9, t1 = 1e9; ['x', 'y', 'z'].forEach((k, i) => { if (Math.abs(d[k]) < 1e-9) { if (o[k] < a[i] || o[k] > b[i]) t0 = 1e10; return; } const s = (a[i] - o[k]) / d[k], e = (b[i] - o[k]) / d[k]; t0 = Math.max(t0, Math.min(s, e)); t1 = Math.min(t1, Math.max(s, e)); });
    if (t1 < t0) continue; const t = t0 > 1e-9 ? t0 : t1; if (t > 1e-9 && t <= max && (!best || t < best.distance)) best = { distance: t, back: t0 <= 1e-9 };
  } return best;
};
const cloud = (boxes, seconds) => { const f = new SmokeField(); f.start({ x: 0, y: 0.04, z: 0 }, 6, 0, SUN, world([FLOOR, ...boxes])); for (let t = 0; t < seconds; t += 1 / 60) f.advance(1 / 60, -0.9, 0.35); return f; };
const at = (f, x, y, z) => { const c = f.cell, m = f.min; return f.data[(Math.floor((x - m[0]) / c) + NX * (Math.floor((y - m[1]) / c) + NY * Math.floor((z - m[2]) / c))) * 4]; };

test('swells in two seconds and hides what is behind it', () => { const f = cloud([], 2.2); assert.ok(at(f, 4, 1.5, 0) > 120); assert.ok(f.between({ x: -9, y: 1.6, z: 0 }, { x: 9, y: 1.6, z: 0 }) > 6); assert.ok(at(cloud([], 0.3), 3, 1, 0) === 0); });
test('a wall without a door stays tight', () => { const f = cloud([[[1.5, 0, -50], [1.7, 40, 50]]], 6); assert.ok(at(f, 1.2, 1, 0) > 200); for (let y = 0.2; y < 5; y += 0.3) for (let z = -6; z < 6; z += 0.4) assert.equal(at(f, 2.1, y, z), 0); });
test('flows through a door and around the corner', () => { const f = cloud([[[1.5, 0, -50], [1.7, 40, -0.6]], [[1.5, 0, 0.6], [1.7, 40, 50]]], 6); assert.ok(at(f, 2.6, 1, 0) > 200); assert.ok(at(f, 2.6, 1, 2) > 120); });
test('a small room is filled to the ceiling and nothing leaves it', () => { const f = cloud([[[-2, 0, -2.2], [2, 3, -2]], [[-2, 0, 2], [2, 3, 2.2]], [[-2.2, 0, -2.2], [-2, 3, 2.2]], [[2, 0, -2.2], [2.2, 3, 2.2]], [[-2.2, 3, -2.2], [2.2, 3.2, 2.2]]], 5); assert.ok(at(f, 1.6, 2.7, 1.6) > 200); assert.equal(at(f, 3, 1, 0), 0); assert.equal(at(f, 0, 3.7, 0), 0); });
test('bullets and explosions open it, then it closes', () => {
  const f = cloud([], 5), a = { x: -9, y: 1.6, z: 0 }, b = { x: 9, y: 1.6, z: 0 }, step = (s) => { for (let t = 0; t < s; t += 1 / 60) f.advance(1 / 60); };
  f.tunnel(a, { x: 1, y: 0, z: 0 }, 90, 0.36, 1.25); step(0.15); assert.ok(f.between(a, b) < 1.3, `tunnel ${f.between(a, b)}`); assert.ok(f.between({ x: -9, y: 1.6, z: 2 }, { x: 9, y: 1.6, z: 2 }) > 5); step(3); assert.ok(f.between(a, b) > 6);
  f.blast({ x: 0, y: 0.3, z: 0 }, 4.3); step(0.2); assert.ok(at(f, 0, 1.6, 0) < 10 && at(f, 1.5, 1, 0) < 60); step(5); assert.ok(at(f, 0, 1.6, 0) > 200);
});
test('the underside is darker than the top, and the cloud ends', () => { const f = cloud([], 4), c = f.cell, i = (y) => (Math.floor(NX / 2) + NX * (Math.floor((y - f.min[1]) / c) + NY * 20)) * 4; assert.ok(f.data[i(3.6) + 1] > f.data[i(0.3) + 1] * 1.8); for (let t = 0; t < TIMES.thin + TIMES.fade; t += 1 / 30) f.advance(1 / 30); assert.equal(f.alive, false); });
