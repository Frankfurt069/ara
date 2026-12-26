// Where the two feet are. On the ground a foot that carries weight is nailed to its place in the world, so it can never slide; the other one flies to
// where the body will be. In a slide, in the air, on a ledge and lying down the feet follow the body instead (free poses).
import { Vector3, MathUtils } from 'three';
const { clamp, lerp, smoothstep, damp } = MathUtils, DOWN = new Vector3(0, -1, 0), TAU = Math.PI * 2;
export const wrap = (a) => a - TAU * Math.round(a / TAU);

export function createFeet(p, world) {
  const probe = new Vector3(), goal = new Vector3();
  const foot = (k, side, off) => ({ k, side, off, pos: new Vector3(), from: new Vector3(), local: new Vector3(), y0: 0, groundY: 0, yaw: 0, yaw0: 0, u: -1, f0: 0, lift: 0, pitch: 0, pitch0: 0, looked: false, t: 0 });
  const feet = [foot('l', -1, 0), foot('r', 1, 0.5)], s = { feet, phase: 0, moving: 0, walking: false, free: 0, run: 0, slow: false, crawl: 0 };
  // Height of the ground under a point, close to the height of the body.
  function ground(x, z) { const hit = world.raycast(probe.set(x, p.pos.y + 0.55, z), DOWN, 1.05); return hit && hit.normal.y > 0.5 ? hit.point.y : p.pos.y; }
  /** Place of a foot when the body stands: `home` holds side distance, forward offset and centre in body axes (+z is back). */
  function rest(f, b, out) { const x = f.side * b.width, z = b.centre - f.side * b.split; return out.set(p.pos.x + b.cs * x + b.sn * z, 0, p.pos.z - b.sn * x + b.cs * z); }
  function lift(f) { f.u = 0; f.from.copy(f.pos); f.yaw0 = f.yaw; f.pitch0 = f.pitch; f.y0 = f.groundY + f.lift; f.looked = false; }
  function plant(f) { f.u = -1; f.lift = 0; f.t = 0; }

  s.reset = (b) => { for (const f of feet) { rest(f, b, f.pos); f.groundY = ground(f.pos.x, f.pos.z); f.yaw = b.yaw; f.pitch = 0; plant(f); } s.free = 0; s.moving = 0; s.walking = false; };
  /** A step that is heard lands with a foot on the ground. */
  s.onStep = () => { const step = s.slow ? 0.5 : 1, x = s.phase * 2 * step, d = x - Math.round(x); if (!s.slow) s.phase -= (d * 0.35) / 2; };

  /** b: { yaw, cs, sn, width, split, centre, free: null | 'slide' | 'air' | 'mantle' | 'prone', pose(f, out) } body axes: x right, z back, y above the feet */
  s.update = (dt, b) => {
    const speed = Math.hypot(p.vel.x, p.vel.z);
    if (b.free) {
      const k = s.free === 0 ? 0 : 1; s.free = 1; s.walking = false; s.crawl += speed * dt * 2.2;
      for (const f of feet) {
        if (!k) { const dx = f.pos.x - p.pos.x, dz = f.pos.z - p.pos.z; f.local.set(b.cs * dx - b.sn * dz, f.groundY + f.lift - p.pos.y, b.sn * dx + b.cs * dz); }
        const pitch = b.pose(f, goal, s), r = b.rate ?? 14; f.local.set(damp(f.local.x, goal.x, r, dt), damp(f.local.y, goal.y, r, dt), damp(f.local.z, goal.z, r, dt)); f.pitch = damp(f.pitch, pitch, r, dt); f.yaw = b.yaw - f.side * 0.08;
        f.pos.set(p.pos.x + b.cs * f.local.x + b.sn * f.local.z, 0, p.pos.z - b.sn * f.local.x + b.cs * f.local.z); f.groundY = p.pos.y + f.local.y; f.lift = 0;
      } return;
    }
    if (s.free) { s.free = 0; for (const f of feet) lift(f); s.phase = Math.round(s.phase * 2) / 2; }
    const walking = s.walking ? speed > 0.35 : speed > 0.6; s.moving = damp(s.moving, walking ? 1 : 0, 10, dt); s.run = damp(s.run, smoothstep(speed, 4.9, 6.6), 8, dt);
    s.slow = s.slow ? speed < 3.5 : speed < 3; const step = s.slow ? lerp(0.62, 0.95, clamp(speed / 3, 0, 1)) : lerp(1.6, 2.35, clamp((speed - 3.5) / 3.5, 0, 1)), cycle = step * 2, duty = Math.min(0.6, lerp(0.86, 1.05, s.run) / cycle); // a leg reaches so far and no further, in between the body flies
    if (walking) {
      if (!s.walking) { // the rear foot of the direction of travel starts
        const [l, r] = feet, back = (f) => (f.pos.x - p.pos.x) * p.vel.x + (f.pos.z - p.pos.z) * p.vel.z; s.phase = back(l) < back(r) ? duty : 0.5 + duty; s.fresh = 1;
      }
      s.phase = (s.phase + (speed * dt) / cycle) % 1;
      for (const f of feet) {
        const at = (s.phase + f.off) % 1;
        if (at < duty) {
          if (f.u >= 0) { f.u += dt / 0.07; if (f.u >= 1) plant(f); else fly(f, b, speed, (duty * cycle) / speed / 2, dt); continue; } // still in the air: come down quickly
          const t = at / duty; f.lift = 0; f.pitch = lerp(f.pitch, -smoothstep(t, 0.5, 1) * lerp(0.55, 0.85, s.run) * b.heel, 1 - Math.exp(-30 * dt));
        } else {
          const u = (at - duty) / (1 - duty); if (f.u < 0) { lift(f); f.f0 = Math.min(u, 0.6); } f.u = clamp((u - f.f0) / (1 - f.f0), 0, 0.999);
          fly(f, b, speed, ((1 - at) * cycle + duty * cycle * 0.5) / speed, dt);
        }
      }
    } else {
      const busy = feet[0].u >= 0 || feet[1].u >= 0;
      for (const f of feet) {
        if (f.u >= 0) { f.u += dt / 0.24; if (f.u >= 1) { f.u = 1; fly(f, b, 0, 0, dt); plant(f); } else fly(f, b, 0, 0, dt); continue; }
        f.pitch = damp(f.pitch, b.toe && f.side > 0 ? b.toe : 0, 14, dt); rest(f, b, goal); const off = Math.hypot(goal.x - f.pos.x, goal.z - f.pos.z), turn = Math.abs(wrap(b.yaw - f.yaw));
        if ((off > 0.13 || turn > 0.5) && !busy && !feet.some((o) => o !== f && o.u >= 0)) { lift(f); f.f0 = 0; }
      }
    }
    s.walking = walking;
  };
  // Flight of a foot: from where it left the ground to the place it will have to carry the body, `ahead` seconds from now.
  function fly(f, b, speed, ahead, dt) {
    rest(f, b, goal); const narrow = s.moving * 0.45; goal.x += p.vel.x * ahead - b.cs * f.side * b.width * narrow; goal.z += p.vel.z * ahead + b.sn * f.side * b.width * narrow;
    const u = f.u, e = u * u * (3 - 2 * u), h = speed > 0.3 ? lerp(0.09, 0.3, s.run) + 0.05 * clamp(speed / 4, 0, 1) : 0.07;
    f.pos.x = lerp(f.from.x, goal.x, e); f.pos.z = lerp(f.from.z, goal.z, e);
    if (!f.looked || (u > 0.55 && f.looked < 2)) { f.looked = u > 0.55 ? 2 : 1; f.goalY = ground(goal.x, goal.z); }
    f.groundY = lerp(f.y0, f.goalY, e); f.lift = Math.sin(Math.PI * Math.min(1, u * 1.06) ** 0.8) * h; if (!(f.lift > 0)) f.lift = 0;
    f.yaw = f.yaw0 + wrap(b.yaw - f.side * 0.13 - f.yaw0) * e; const swing = speed > 0.3 ? lerp(-0.5 - 0.65 * s.run, 0.24, smoothstep(u, 0.1, 0.95)) : -0.25 * Math.sin(Math.PI * u); f.pitch = lerp(f.pitch0, swing, smoothstep(u, 0, 0.25)) * (1 - smoothstep(u, 0.9, 1) * 0.6);
  }
  return s;
}
