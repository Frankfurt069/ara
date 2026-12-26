// Where a falling soldier ends up: picks a fall that has room between the walls, carries on his momentum and lays the body on slopes and stairs.
import * as THREE from 'three';
const V = THREE.Vector3, Q = THREE.Quaternion, { clamp, smoothstep } = THREE.MathUtils;
const DOWN = new V(0, -1, 0), from = new V(), to = new V(), dir = new V(), axis = new V(), n = new V(), tilt = new Q(), shift = new V(), I = new Q();
const REACH = 0.24;                                                                        // seconds of the speed he had that he still travels

/** rest(clip): head, pelvis, foot_l, foot_r of its last frame in model space. */
export function createFall(rest, world) {
  /** Free length from the middle of the soldier to a place of the lying body, minus the length needed. Negative: a wall is in the way. */
  function room(c, p) {
    c.root.localToWorld(from.set(0, 0.42, 0)); c.root.localToWorld(to.copy(p).add(shift).setY(0.42)); dir.subVectors(to, from); const l = dir.length(); if (l < 0.05) return 9; dir.divideScalar(l);
    const hit = world().raycast(from, dir, l + 0.16); return hit ? hit.distance - l - 0.16 : 9;
  }
  /** Height of the ground under a place of the lying body, relative to the soldier's feet. null = a drop. */
  function ground(c, p) { c.root.localToWorld(from.copy(p).add(shift)); from.y = c.root.position.y + 0.75; const hit = world().raycast(from, DOWN, 1.5); return hit ? 0.75 - hit.distance : null; }

  function choose(c, list) {
    const f = (c.anim.fall ??= { slide: new V(), height: 0, tilt: new Q() }), m = c.motion; f.slide.set(m.strafe, 0, -m.speed).multiplyScalar(REACH).clampLength(0, 1.1); f.height = 0; f.tilt.identity();
    const start = Math.floor(Math.random() * list.length); if (!world()?.raycast) return list[start];
    let best = list[start], most = -Infinity; shift.copy(f.slide);
    for (let i = 0; i < list.length && most < 0; i++) { const k = list[(start + i) % list.length], r = rest(c, k), free = Math.min(room(c, r.head), room(c, r.foot_l), room(c, r.foot_r)); if (free > most) { most = free; best = k; } }
    // No fall fits: the one with the most room, moved away from the wall.
    const r = rest(c, best); if (most < 0) { let x = 0, z = 0; for (const p of [r.head, r.foot_l, r.foot_r]) { const d = room(c, p); if (d < 0) { to.copy(p).add(shift).setY(0).normalize(); x += to.x * d; z += to.z * d; } } f.slide.x += clamp(x, -0.8, 0.8); f.slide.z += clamp(z, -0.8, 0.8); shift.copy(f.slide); }
    const feet = n.addVectors(r.foot_l, r.foot_r).multiplyScalar(0.5).clone(), mid = ground(c, r.pelvis) ?? 0, a = ground(c, r.head) ?? mid, b = ground(c, feet) ?? mid;
    axis.subVectors(r.head, feet).setY(0); const l = axis.length(); if (l > 0.4) {
      axis.divideScalar(l); const slope = clamp((a - b) / l, -0.75, 0.75), k = clamp(axis.dot(dir.subVectors(r.pelvis, feet)), 0, l); n.set(-axis.x * slope, 1, -axis.z * slope).normalize(); f.tilt.setFromUnitVectors(dir.set(0, 1, 0), n);
      // The line from the feet to the head, lifted where the ground under the hips is higher.
      const at = b + slope * k; f.pivot = r.pelvis; f.height = at + Math.max(0, mid - at) * 0.8; if (Math.abs(f.height) < 0.015 && Math.abs(slope) < 0.02) { f.height = 0; f.tilt.identity(); }
    }
    return best;
  }
  /** Moves c.model. t: seconds since the shot, x: 0..1 of the fall. */
  function apply(c, t, x) {
    const f = c.anim.fall; if (!f) return; const k = 1 - Math.exp(-t / 0.2), w = smoothstep(x, 0.3, 0.92), p = c.model.position.copy(f.slide).multiplyScalar(k);
    c.model.quaternion.copy(tilt.copy(I).slerp(f.tilt, w)); if (f.pivot) { to.copy(f.pivot).setY(0); from.copy(to).applyQuaternion(tilt); p.add(to).sub(from); } p.y += f.height * w;
  }
  return { choose, apply };
}
