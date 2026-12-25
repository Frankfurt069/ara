// Death camera of health.js. The head is a small heavy ball that drops through the real level: it slides along walls, tumbles down
// stairs and comes to rest on whatever is below. On top of that sit the turn of the head (away from the hit, onto the cheek or the back)
// and, once the body lies still, a slow look towards the one who fired, as far as nothing blocks the view.
// While dead: p.deathView = { active, time, resting, kind, killer } (read only).
import { Vector3, MathUtils } from 'three';
const { clamp, lerp, smoothstep, damp } = MathUtils, STEP = 1 / 120;

export const DEATH = Object.freeze({
  radius: 0.17, // metres; the eye never comes closer to a surface, so the near plane stays outside
  carry: 0.55, // share of the running speed the head keeps
  push: { bullet: 1.3, head: 2, blast: 4.2, fall: 0 }, lift: { bullet: 0.15, head: 0.3, blast: 2.6, fall: 0 },
  buckle: 0.3, gravitySoft: 4, gravity: 13, // the knees give way first, then the body drops
  bounce: 0.2, drag: 7,
  roll: { back: 0.62, side: 1.28 }, pitch: { back: 0.3, side: 0.1 }, // final angles, shot from the front / from the side or behind
  turn: 1.15, turnDelay: 0.45, turnSpeed: 2.4, clear: 2.2, zoom: 7, maxTime: 8,
});

// Spring in fixed small steps: goal, position, velocity.
class Turn {
  constructor(speed, damping) { this.w = speed; this.z = damping; this.x = this.v = 0; }
  step(goal, h) { this.v += ((goal - this.x) * this.w * this.w - 2 * this.z * this.w * this.v) * h; return (this.x += this.v * h); }
  set() { this.x = this.v = 0; }
}
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export function createDeathView(p, ctx, { tune, world }) {
  const c = (tune.death = { ...DEATH, ...tune.death }), view = (p.deathView = { active: false, time: 0, resting: false, kind: '', killer: null });
  const feet = new Vector3(), vel = new Vector3(), last = new Vector3(), dir = new Vector3(), at = new Vector3(), source = new Vector3(), body = { radius: c.radius, height: c.radius * 2 };
  const roll = new Turn(7.5, 0.62), pitch = new Turn(7, 0.7), yaw = new Turn(c.turnSpeed, 1);
  let height = 1.66, top = 0, fallen = 0, lower = 1, rollGoal = 0, pitchGoal = 0, yawGoal = 0, landedAt = -1, still = 0, rest = 0, feeler = 0, zoom = 0, hasSource = false;

  // Free distance along a view direction from where the head lies.
  function clearance(angle, tilt) {
    dir.set(-Math.sin(angle) * Math.cos(tilt), Math.sin(tilt), -Math.cos(angle) * Math.cos(tilt)); at.copy(feet); at.y += c.radius;
    return world.raycast(at, dir, 12)?.distance ?? 12;
  }
  // Where the dead eyes wander: to the shooter if that is open, otherwise to the nearest direction that shows more than a wall.
  function chooseLook() {
    let wish = 0; const tilt = p.pitch + pitchGoal;
    if (hasSource) { const from = view.killer?.pos ?? source; wish = clamp(wrap(Math.atan2(feet.x - from.x, feet.z - from.z) - p.yaw), -c.turn, c.turn); }
    let best = wish, room = -1;
    for (let i = 0; i < 9; i++) { // wish, then further and further to both sides of it
      const a = wish + (i & 1 ? 1 : -1) * Math.ceil(i / 2) * 0.4, free = clearance(p.yaw + a, tilt);
      if (free >= c.clear) { best = a; break; } if (free > room) { room = free; best = a; }
    }
    yawGoal = best;
  }
  // Rails, pipes and wires stop bullets but not bodies. One ray per step, all around in turn, eases the head away from them.
  function keepOff(h) {
    const a = (feeler++ % 16) * 2.4, y = 0.3 * ((feeler % 3) - 1); dir.set(Math.sin(a), y, Math.cos(a)).normalize(); at.copy(feet); at.y += c.radius;
    const d = world.raycast(at, dir, c.radius)?.distance; if (d !== undefined) { const k = Math.min(0.25, (c.radius - d) * 420 * h); vel.x -= dir.x * k; vel.z -= dir.z * k; still = 0; }
  }
  function impact(speed, surface) {
    if (landedAt < 0) { landedAt = view.time; chooseLook(); ctx.events.emit('player:body', { speed, surface: surface ?? p.surface, pos: feet.clone() }); }
    p.shake(Math.min(0.5, speed * 0.075)); roll.v += Math.sign(rollGoal || 1) * speed * 0.16; pitch.v -= speed * 0.12;
  }
  function step(h) {
    view.time += h; const t = view.time;
    if (!view.resting) {
      const g = view.kind === 'blast' ? c.gravity : lerp(c.gravitySoft, c.gravity, smoothstep(t, 0, c.buckle)); vel.y -= g * h; last.copy(feet); const down = -vel.y;
      const r = world.capsuleMove(feet, vel, h, body);
      if (feet.distanceToSquared(last) > 1) { feet.copy(last); view.resting = true; return; } // out of the level: stay where it was
      if (r.grounded) {
        if (down > 0.9) { impact(down, r.surface); vel.y = down * c.bounce; } else if (landedAt < 0) impact(0.4, r.surface);
        const k = Math.exp(-c.drag * h); vel.x *= k; vel.z *= k;
      } else { const k = Math.exp(-0.6 * h); vel.x *= k; vel.z *= k; }
      still = r.grounded && vel.x * vel.x + vel.z * vel.z < 0.004 && down < 0.9 ? still + h : 0;
      if (landedAt >= 0 && t < landedAt + 2.5) keepOff(h);
      if (still > 0.3 || t > c.maxTime) { view.resting = true; chooseLook(); }
    }
    fallen = landedAt >= 0 ? 1 : Math.max(fallen, clamp((top - feet.y) / Math.max(0.2, height - c.radius * 2), 0, 1));
    const f = 0.12 * smoothstep(t, 0, 0.12) + 0.88 * fallen; roll.step(rollGoal * f, h); pitch.step(pitchGoal * f - (landedAt < 0 ? 0 : 0.03 * (1 - Math.exp(-0.5 * (t - landedAt)))), h);
    yaw.step(landedAt >= 0 && t > landedAt + c.turnDelay ? yawGoal : 0, h);
  }

  return {
    /** kind: bullet | head | blast | fall. from: position of the shooter or the blast, or null. */
    start(kind, from, killer) {
      this.stop(); Object.assign(view, { active: true, time: 0, resting: false, kind, killer: killer ?? null });
      height = tune.eyes[p.stance] ?? tune.eyes.stand; feet.copy(p.pos); feet.y += height - c.radius; top = feet.y; lower = clamp(height / tune.eyes.crouch, 0.45, 1);
      const sn = Math.sin(p.yaw), cs = Math.cos(p.yaw); hasSource = !!from; if (from) source.copy(from);
      dir.set(sn, 0, cs); if (from) { dir.set(p.pos.x - from.x, 0, p.pos.z - from.z); if (dir.lengthSq() < 0.01) dir.set(sn, 0, cs); } dir.normalize(); // pushed away from the hit; without one, backwards
      const back = clamp(dir.x * sn + dir.z * cs, 0, 1), right = dir.x * cs - dir.z * sn, push = c.push[kind] ?? c.push.bullet;
      vel.set(p.vel.x * c.carry, p.grounded ? 0 : p.vel.y, p.vel.z * c.carry).addScaledVector(dir, push * lower); vel.y += (c.lift[kind] ?? 0) * lower;
      const side = right > 0.05 ? -1 : right < -0.05 ? 1 : Math.random() < 0.5 ? -1 : 1, b = back * back; // falls towards the side it was pushed to
      rollGoal = side * lerp(c.roll.side, c.roll.back, b) * lower; pitchGoal = lerp(c.pitch.side, c.pitch.back, b) - p.pitch; yawGoal = 0;
      const snap = kind === 'head' ? 2.2 : kind === 'blast' ? 1.8 : kind === 'fall' ? 0 : 1; roll.v = side * 0.9 * snap; pitch.v = (back > 0.3 ? 1 : -0.7) * 0.9 * snap;
    },
    stop() { view.active = view.resting = false; view.time = fallen = still = rest = zoom = 0; view.killer = null; landedAt = -1; roll.set(); pitch.set(); yaw.set(); vel.set(0, 0, 0); },
    /** Replaces the eye position: rig.eye stays at the height of death and the offsets carry it to the head. */
    camera(rig, dt) {
      if (!view.active) return;
      rest += dt; while (rest >= STEP) { rest -= STEP; step(STEP); } // the remainder is carried over, so every frame rate sees the same fall
      rig.eye = height; const out = view.resting ? 0 : rest;
      rig.x += feet.x + vel.x * out - p.pos.x; rig.z += feet.z + vel.z * out - p.pos.z; rig.y = feet.y + (landedAt < 0 ? vel.y * out : 0) + c.radius - p.pos.y - height;
      rig.roll += roll.x + roll.v * out; rig.pitch += pitch.x + pitch.v * out; rig.yaw += yaw.x + yaw.v * out;
      zoom = damp(zoom, landedAt >= 0 ? c.zoom : 0, 0.7, dt); rig.fov -= zoom;
    },
  };
}
