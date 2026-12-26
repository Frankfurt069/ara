// Throwing: everything that can be worked out without a picture. Used by ../grenade.js; runs in node for tests.
//   Steer        keys -> machine.js: nothing pressed is lost, nothing happens twice
//   launch       start point and speed of a throw, overhand or underhand
//   step         one thrown body: flight, bounce, roll, rest. The arc preview runs through the same code, so it shows the real path
//   exposure     how much of a body the blast reaches past cover;  falloff  how much is left at a distance
//   handAt, weaponAt   movement of the left hand and of the weapon in camera space over the time of 'cook' and 'throw'
import { Vector3, Quaternion, Euler } from 'three';
export const G = 12.5, RADIUS = 0.034; // a little more than real gravity: shorter flights, easier to judge
export const PIN = 0.2, LEVER = 0.27, READY = 0.32, RELEASE = 0.176, THROW = 0.55; // seconds; the last three are the times of machine.js
/** bounce: share of the speed kept across the surface; grip: friction; roll: how soon a rolling body stops (share of gravity) */
export const GROUND = {
  concrete: { bounce: 0.38, grip: 0.42, roll: 0.1 }, metal: { bounce: 0.44, grip: 0.3, roll: 0.075 }, wood: { bounce: 0.33, grip: 0.45, roll: 0.12 }, glass: { bounce: 0.4, grip: 0.25, roll: 0.07 },
  dirt: { bounce: 0.17, grip: 0.75, roll: 0.32 }, salt: { bounce: 0.12, grip: 0.85, roll: 0.42 }, fabric: { bounce: 0.1, grip: 0.8, roll: 0.4 }, flesh: { bounce: 0.12, grip: 0.7, roll: 0.4 }, water: { bounce: 0, grip: 0.95, roll: 1.2 },
};
const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x), ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const V = () => new Vector3(), dir = V(), n = V(), t = V(), probe = V(), axis = V(), up = V(), acc = V(), DOWN = new Vector3(0, -1, 0), q = new Quaternion(), e = new Euler();

// ---------------------------------------------------------------- keys
const KINDS = ['frag', 'smoke'], KEY = { frag: 'grenade', smoke: 'tactical' }, PATIENCE = 1.3;
/** Sits in front of Machine.tick and rewrites the wishes of this frame. pressed(action) -> true in the frame of a key press; blocked() -> hands are needed elsewhere (climbing). */
export class Steer {
  constructor(machine, { pressed, blocked = () => false, none = () => {} }) {
    this.m = machine; this.pressed = pressed; this.blocked = blocked; this.none = none; this.clear();
    const tick = machine.tick; machine.tick = (dt, i, env) => { this.before(dt, i); tick.call(machine, dt, i, env); this.after(); };
  }
  clear() { this.want = null; this.wait = 0; this.go = this.keep = this.held = this.eatFire = this.lob = this.reload = false; this.slot = -1; }
  /** The game was interrupted with a grenade in the hand: it stays there until the key or the fire button is used again. */
  interrupt() { if (this.m.action === 'cook' && this.held) this.keep = true; }
  before(dt, i) {
    const m = this.m, cook = m.action === 'cook', busy = cook || m.action === 'throw';
    // A press counts even when the hands are busy or the key is already up again; it waits for the next free moment.
    for (const k of KINDS) if (this.pressed(KEY[k]) && !(cook && m.kind !== k)) {
      if (cook) { this.keep = false; continue; } const left = m.grenades[k] - (m.action === 'throw' && !m.thrown && m.kind === k ? 1 : 0);
      if (left > 0) { this.want = k; this.wait = PATIENCE; } else this.none(k);
    }
    const frag = i.frag, smoke = i.smoke; i.frag = i.smoke = false;
    if (cook) {
      const k = m.kind, down = k === 'frag' ? frag : smoke; this.held = down || this.keep;
      if (this.pressed('ads')) this.lob = !this.lob;
      if (i.firePressed) { this.go = this.eatFire = true; } if (!this.held) this.go = true;
      i[k] = !this.go || this.blocked(); if (k === 'smoke' && m.t > READY + 0.02) m.t = READY + 0.02; // its lever is held, the fuse waits
    } else if (this.want && !busy) {
      const down = this.want === 'frag' ? frag : smoke, hold = this.blocked(); if (!down && !hold && (this.wait -= dt) < 0) this.want = null;
      if (this.want && !hold) { if (m.action === 'reload') { m.cancelReload(); m.idle(); } i[this.want] = true; }
    }
    if (this.eatFire && !i.fire) this.eatFire = false; if (cook || this.eatFire) i.fire = i.firePressed = false; // the click that threw must not shoot
    // Weapon change and reload pressed during the throw follow right after it.
    if (busy) { if (i.slot >= 0) this.slot = i.slot; if (i.reload) this.reload = true; i.slot = -1; i.cycle = 0; }
    else if (m.action === 'idle') { if (this.slot >= 0) i.slot = this.slot; else if (this.reload) i.reload = true; this.slot = -1; this.reload = false; }
  }
  after() { const m = this.m; if (m.action === 'cook' && this.want) { this.want = null; this.go = this.keep = this.lob = false; this.held = true; } }
}

// ---------------------------------------------------------------- flight
export const body = () => ({ pos: V(), vel: V(), spin: V(), rot: new Quaternion(), long: 0, live: false, ground: false, rest: false, hits: 0, surface: 'concrete', normal: new Vector3(0, 1, 0), tick: 0, r: RADIUS, rnd: Math.random });
/** Fills b with a fresh throw. view = { pos, quat } of the eye, speed in m/s, vel = speed of the player. */
export function launch(b, view, speed, { lob = false, vel = null, cast = null } = {}) {
  dir.set(0, 0, -1).applyQuaternion(view.quat); const level = Math.sqrt(Math.max(0, 1 - dir.y * dir.y));
  // The hand lets go left of the eye; the path comes back to the crosshair line. Nothing starts behind a wall the player stands at.
  t.set(lob ? -0.13 : -0.1, lob ? -0.3 : 0.03, lob ? -0.42 : -0.5).applyQuaternion(view.quat); const reach = t.length(); n.copy(t).divideScalar(reach);
  const wall = cast?.(view.pos, n, reach + RADIUS * 2), free = wall ? Math.max(0, wall.distance - RADIUS * 2) : reach; b.pos.copy(view.pos).addScaledVector(n, free);
  probe.copy(view.pos).addScaledVector(dir, 14).sub(b.pos).normalize(); axis.set(1, 0, 0).applyQuaternion(view.quat); probe.applyAxisAngle(axis, (lob ? 0.2 : 0.13) * level);
  b.vel.copy(probe).multiplyScalar(speed * (lob ? 0.55 : 1.12)); if (vel) { b.vel.x += vel.x * 0.6; b.vel.z += vel.z * 0.6; b.vel.y += Math.max(0, vel.y) * 0.3; }
  b.spin.copy(axis).multiplyScalar(lob ? 9 : -13); b.live = true; b.ground = b.rest = false; b.hits = 0; b.tick = 0; return b;
}
const turn = (b, dt) => { const w = b.spin.length(); if (w > 1e-3) b.rot.premultiply(q.setFromAxisAngle(axis.copy(b.spin).divideScalar(w), w * dt)).normalize(); };
/** Moves the centre away from a surface, but never through another one right in front of it. */
function settle(b, h, cast) { probe.copy(h.point).addScaledVector(h.normal, 0.002); const other = cast(probe, h.normal, b.r * 2), d = other ? Math.min(b.r, other.distance * 0.5) : b.r; b.pos.copy(h.point).addScaledVector(h.normal, d); }
function strike(b, h, on) {
  const g = GROUND[h.surface] ?? GROUND.concrete; n.copy(h.normal); b.normal.copy(h.normal);
  if (b.rnd) { n.x += (b.rnd() - 0.5) * 0.12; n.y += (b.rnd() - 0.5) * 0.08; n.z += (b.rnd() - 0.5) * 0.12; n.normalize(); if (n.dot(b.vel) >= 0) n.copy(h.normal); } // not a ball: lever and edges send it a little aside
  const into = -b.vel.dot(n); if (into <= 0) return; b.hits++; b.surface = h.surface ?? 'concrete'; t.copy(b.vel).addScaledVector(n, into); const slide = t.length();
  const back = into * g.bounce * clamp(0.35 + into / 6), lose = Math.min(g.grip * (into + back), slide * (g.bounce < 0.2 ? 0.75 : 0.36)); if (slide > 1e-4) t.multiplyScalar((slide - lose) / slide);
  b.vel.copy(t).addScaledVector(n, back); acc.crossVectors(h.normal, t).divideScalar(b.r); b.spin.lerp(acc, 0.55); const w = b.spin.length(); if (w > 45) b.spin.multiplyScalar(45 / w);
  if (h.normal.y > 0.6 && back < 0.6) { b.ground = true; b.vel.addScaledVector(h.normal, -b.vel.dot(h.normal)); }
  on?.(b, into, b.surface);
}
/** dt in seconds, any size. cast(origin, dir, max) -> { point, normal, distance, surface } | null. on(body, speed, surface) for every contact that can be heard. */
export function step(b, dt, cast, on, rate = 90) { const k = Math.max(1, Math.ceil(dt * rate - 1e-6)); for (let i = 0; i < k && b.live && !b.rest; i++) part(b, dt / k, cast, on); }
function part(b, h, cast, on) {
  if (b.pos.y < -14) { b.live = false; return; }
  if (!b.ground) {
    dir.copy(b.vel).multiplyScalar(h); dir.y -= 0.5 * G * h * h; b.vel.y -= G * h; const len = dir.length(); turn(b, h); if (len < 1e-6) return; dir.divideScalar(len); const hit = cast(b.pos, dir, len + b.r);
    if (hit) { settle(b, hit, cast); strike(b, hit, on); } else b.pos.addScaledVector(dir, len); return;
  }
  const g = GROUND[b.surface] ?? GROUND.concrete, up1 = b.normal; acc.set(0, -G, 0).addScaledVector(up1, G * up1.y); const pull = acc.length(), drag = g.roll * G * up1.y; b.vel.addScaledVector(acc, h);
  const speed = b.vel.length(); if (speed < drag * h * 1.5 && pull < drag) { b.vel.set(0, 0, 0); b.spin.set(0, 0, 0); b.rest = true; return; }
  // It wobbles over its own edges: the slower, the more every turn costs.
  const slow = drag * h * (1 + 0.4 * speed) * (0.75 + 0.5 * Math.abs(Math.sin(b.tick * 7))); b.vel.multiplyScalar(Math.max(0, speed - slow) / Math.max(speed, 1e-6)); const v = b.vel.length(); if (v < 1e-5) return; dir.copy(b.vel).divideScalar(v);
  const wall = cast(b.pos, dir, v * h + b.r);
  if (wall && wall.normal.dot(up1) < 0.8) { settle(b, wall, cast); const into = -b.vel.dot(wall.normal); if (into > 0) { b.vel.addScaledVector(wall.normal, into * (1 + g.bounce)); if (into > 0.35) on?.(b, into, wall.surface); } } else b.pos.addScaledVector(dir, v * h);
  up.copy(up1).negate(); const floor = cast(b.pos, up, b.r + 0.05) ?? cast(b.pos, DOWN, b.r + 0.05);
  if (!floor || floor.normal.y < 0.5) { b.ground = false; return; } b.normal.copy(floor.normal); b.surface = floor.surface ?? b.surface; b.pos.copy(floor.point).addScaledVector(floor.normal, b.r); b.vel.addScaledVector(floor.normal, -b.vel.dot(floor.normal));
  // Lies down on its side and rolls about its long axis (local Y).
  b.spin.crossVectors(b.normal, b.vel).divideScalar(b.r); turn(b, h); axis.set(0, 1, 0).applyQuaternion(b.rot); acc.crossVectors(b.normal, dir).normalize(); if (acc.dot(axis) < 0) acc.negate(); q.setFromUnitVectors(axis, acc); b.rot.premultiply(IDENTITY.identity().slerp(q, 1 - Math.exp(-14 * h))).normalize();
  const before = b.tick; b.tick += h * (2.2 + v * 1.1); if (Math.floor(b.tick) !== Math.floor(before) && v > 0.35) on?.(b, Math.min(1, 0.25 + v * 0.15), b.surface, true); // rattle, denser when fast
}
const IDENTITY = new Quaternion();
/** Runs a body ahead and writes its path into points (Float32Array, xyz). Stops at the second contact. Returns { count, hit, normal }. */
export function foresee(b, seconds, cast, points, out, h = 1 / 30) {
  const max = points.length / 3; out.count = 0; out.hit = -1; b.rnd = null; const put = () => { const o = out.count++ * 3; points[o] = b.pos.x; points[o + 1] = b.pos.y; points[o + 2] = b.pos.z; }; put();
  for (let s = h; s <= seconds && out.count < max && b.live; s += h) { const hits = b.hits; part(b, h, cast, null); put(); if (b.hits > hits) { if (out.hit < 0) { out.hit = out.count - 1; out.normal.copy(b.normal); out.at.copy(b.pos); } else break; } if (b.ground || b.rest) break; }
  return out;
}

// ---------------------------------------------------------------- blast
/** Share of the damage at distance d: deadly core, then falling to nothing at the radius. */
export const falloff = (d, radius, core = 1.5) => (d <= core ? 1 : d >= radius ? 0 : (1 - (d - core) / (radius - core)) ** 1.25);
const SOFT = { glass: 0.9, fabric: 0.8, wood: 0.4 }, PARTS = [[0.1, 0.12], [0.45, 0.26], [0.72, 0.4], [0.95, 0.22]]; // height on the body, weight
/** 0..1: how much of a standing body (feet at pos) is reached from a point. Every part is looked at on its own, so a low wall saves the legs only. */
export function exposure(cast, from, pos, height) {
  let sum = 0;
  for (const [k, w] of PARTS) {
    probe.set(pos.x, pos.y + height * k, pos.z); n.subVectors(probe, from); let left = n.length() - 0.12, power = 1; if (left <= 0.05) { sum += w; continue; } n.normalize(); probe.copy(from);
    for (let layer = 0; layer < 3 && power > 0; layer++) { const h = left > 0.02 ? cast(probe, n, left) : null; if (!h) break; power = layer === 2 ? 0 : power * (SOFT[h.surface] ?? 0); probe.copy(h.point).addScaledVector(n, 0.03); left -= h.distance + 0.03; }
    sum += w * power;
  }
  return sum;
}

// ---------------------------------------------------------------- movement in the hand
// [seconds, x, y, z, rotX, rotY, rotZ] of the grenade in camera space, its top along +Y. Both lists of a phase have the same length, so they can be mixed.
const TAKE = [[0, -0.2, -0.36, -0.3, 0.9, 0, 0.5], [0.15, -0.062, -0.118, -0.34, 0.3, 0.15, 0.1], [PIN, -0.058, -0.112, -0.34, 0.28, 0.12, 0.06], [LEVER, -0.098, -0.092, -0.345, 0.3, 0.2, 0.14], [0.42, -0.128, -0.084, -0.355, 0.42, 0.42, 0.2]];
const OVER = [[0, -0.128, -0.084, -0.355, 0.42, 0.42, 0.2], [0.095, -0.25, 0.045, -0.2, 1.0, 0.35, 0.35], [RELEASE, -0.09, 0.075, -0.5, -0.35, 0.1, 0.1], [0.27, 0.03, -0.1, -0.5, -1.3, 0, -0.2], [0.4, -0.02, -0.36, -0.36, -1.5, 0, -0.2]];
const UNDER = [[0, -0.12, -0.14, -0.35, -0.2, 0.3, 0.25], [0.095, -0.21, -0.27, -0.17, -0.9, 0.2, 0.3], [RELEASE, -0.12, -0.12, -0.5, 0.35, 0.1, 0.1], [0.27, -0.09, 0.0, -0.52, 0.9, 0, 0], [0.4, -0.14, -0.34, -0.36, 0.6, 0, 0.1]];
const row = new Float32Array(6), other = new Float32Array(6), sample = (keys, s, out) => {
  let i = 0; while (i < keys.length - 2 && s > keys[i + 1][0]) i++; const a = keys[i], b = keys[i + 1], p = keys[i - 1] ?? a, c = keys[i + 2] ?? b, w = b[0] - a[0], k = clamp((s - a[0]) / w), k2 = k * k, k3 = k2 * k;
  for (let j = 1; j < 7; j++) { const va = i ? ((b[j] - p[j]) / (b[0] - p[0])) * w : 0, vb = c !== b ? ((c[j] - a[j]) / (c[0] - a[0])) * w : 0; out[j - 1] = (2 * k3 - 3 * k2 + 1) * a[j] + (k3 - 2 * k2 + k) * va + (3 * k2 - 2 * k3) * b[j] + (k3 - k2) * vb; } return out; // smooth curve through the marks
};
/** action 'cook' | 'throw', s = seconds in it, lob 0..1. Writes pos and quat of the grenade; time is a free running clock for the breath in the held pose. */
export function handAt(action, s, lob, time, pos, quat) {
  if (action === 'cook') { sample(TAKE, s, row); const k = ease((s - LEVER) / 0.16) * lob, u = UNDER[0]; for (let j = 0; j < 6; j++) row[j] += (u[j + 1] - TAKE[4][j + 1]) * k; const a = ease((s - 0.4) / 0.3); row[0] += Math.sin(time * 1.7) * 0.0016 * a; row[1] += Math.sin(time * 2.3) * 0.0022 * a; row[5] += Math.sin(time * 1.3) * 0.02 * a; }
  else { sample(OVER, s, row); sample(UNDER, s, other); for (let j = 0; j < 6; j++) row[j] += (other[j] - row[j]) * lob; }
  pos.set(row[0], row[1], row[2]); quat.setFromEuler(e.set(row[3], row[4], row[5]));
}
/** Offset of the weapon while only the right hand holds it: it comes to the middle for the pin, then sinks aside. */
export function weaponAt(action, s, pos, rot) {
  const cook = action === 'cook', down = cook ? ease(s / 0.16) : 1 - ease((s - 0.3) / 0.25), pin = cook ? ease(s / 0.14) * (1 - ease((s - LEVER) / 0.14)) : 0, push = cook ? 0 : Math.sin(Math.PI * clamp(s / 0.36));
  const tug = cook ? Math.sin(Math.PI * clamp((s - PIN) / 0.12)) : 0;
  pos.set(0.035 * down - 0.05 * pin + 0.02 * tug, -0.055 * down + 0.012 * pin - 0.03 * push, 0.05 * down + 0.03 * push); rot.set(0.2 * down + 0.05 * pin - 0.12 * push, -0.1 * down + 0.42 * pin, -0.32 * down - 0.25 * pin - 0.05 * tug);
}
/** 1 = the left hand belongs to the grenade, 0 = it is back on the weapon. */
export const handShare = (action, s) => (action === 'cook' ? ease(s / 0.08) : 1 - ease((s - 0.4) / 0.15));
