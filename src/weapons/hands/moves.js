// What the body does with the weapon: weight per weapon, poses, and the shared state behind sway.js, ads.js and recoil.js.
//
//   movesOf(w, ctx)   one shared object per weapons system:
//     .feel           weight of the weapon in hand, from its type and its attachments (see HEFT)
//     .settle         springs { x y z rx ry rz } that any part may kick(); they shake the weapon out and die away
//     .tactical 0..1  tactical sprint: sprint pressed twice within 0.32 s, for at most TACTICAL.time seconds. ctx.player.tactical (boolean) wins when the player system sets it
//     .boost          factor for the running speed that belongs to it (1 .. 1.1); nothing reads it yet, the player would have to
//     .wall 0..1      something solid is right in front of the muzzle       .brace 0..1  aiming with a shoulder or the weapon against cover
//     .tired 0..1     after long sprints
//     .force          for pictures and tests: values here replace the measured ones, e.g. { tactical: 1, phase: 1.2, walk: 1, slide: 1, crouch: 1, prone: 1, wall: 1, mantle: 1, kind: 'vault', air: -4, side: 3, yawRate: 3 }
//
// Hands that leave the weapon (poses and `hold` as arms.js defines them):
//     'flat'   on the edge of a wall while mantling, at the points of ctx.player.mantle
//     'fist'   the left arm swings beside the body in a tactical sprint
//
// Camera space: +X right, +Y up, -Z forward. Rotation x + muzzle up, y + muzzle left, z + rolled to the left. Metres, radians, seconds.
import * as THREE from 'three';
const { clamp, damp, lerp } = THREE.MathUtils;
export const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
/** Grows like x and never gets past max: a fast flick of the mouse must not throw the weapon out of the picture. */
export const soft = (x, max) => max * Math.tanh(x / max);

/** Damped spring, solved exactly: the same motion at 30 and at 240 fps. kick(a) is an impulse whose peak is a. */
export class Spring {
  constructor(speed = 15, damping = 0.6) { this.x = this.v = 0; this.w = speed; this.z = damping; }
  kick(peak) { const z = Math.min(this.z, 0.999), r = Math.sqrt(1 - z * z); this.v += peak * this.w * Math.exp((z / r) * Math.atan2(r, z)); }
  step(goal, dt) {
    const w = this.w, z = Math.min(this.z, 0.999), a = z * w, d = this.x - goal, e = Math.exp(-a * dt), v = this.v, wd = w * Math.sqrt(1 - z * z), c = Math.cos(wd * dt), s = Math.sin(wd * dt);
    this.x = goal + e * (d * c + ((v + a * d) / wd) * s); this.v = e * (v * c - ((a * v + w * w * d) / wd) * s); return this.x;
  }
  clear() { this.x = this.v = 0; }
}
const TABLE = Float32Array.from({ length: 256 }, (_, i) => { const s = Math.sin(i * 91.7 + 47.3) * 43758.5453; return (s - Math.floor(s)) * 2 - 1; });
/** Smooth noise, about -1 to 1. */
export const noise = (t) => { const i = Math.floor(t), f = t - i, a = TABLE[i & 255] * f, b = TABLE[(i + 1) & 255] * (f - 1); return (a + (b - a) * f * f * (3 - 2 * f)) * 2.2; };

// Loaded weight in kg, how it is carried, how far the bolt travels with a shot (0: not seen) and whether it stays back on an empty magazine.
export const HEFT = {
  falk7: { kg: 3.5, carry: 'rifle', bolt: 0.082, open: true }, wespe9: { kg: 2.9, carry: 'smg', bolt: 0.045 }, brecher12: { kg: 3.7, carry: 'rifle', bolt: 0 }, lanze338: { kg: 6.9, carry: 'heavy', bolt: 0 }, amboss6: { kg: 8.4, carry: 'heavy', bolt: 0.09 },
  dorn45: { kg: 1.1, carry: 'pistol', bolt: 0.042, open: true }, keiler762: { kg: 4, carry: 'rifle', bolt: 0.09 }, natter57: { kg: 3, carry: 'bullpup', bolt: 0.04 }, marder308: { kg: 5, carry: 'rifle', bolt: 0.092, open: true }, hammer44: { kg: 1.4, carry: 'pistol', bolt: 0 },
};
// Extra weight in kg and what sits far in front and makes the muzzle slow to turn.
const LOAD = { prisma3: [0.4, 0], stufe6: [0.6, 0], fern8: [0.8, 0], punkt: [0.1, 0], ring: [0.25, 0], schraeg: [0.12, 0], daempfer: [0.5, 0.16], bremse: [0.1, 0.03], kompensator: [0.1, 0.03], kurz: [-0.3, -0.12], lang: [0.35, 0.12], griff_senkrecht: [0.12, 0.02], griff_schraeg: [0.08, 0.01], zweibein: [0.45, 0.07], laser: [0.12, 0.03], lampe: [0.15, 0.03], gross: [0.5, 0], leicht: [-0.35, 0], schwer: [0.5, -0.05] };

// Offsets from the hip pose: [x, y, z, pitch, yaw, roll].
//   sprint    across the chest, muzzle low and to the left       tactical  upright beside the head, one hand, muzzle to the sky
//   raise     where a drawn weapon comes from                    lower     where it goes       wall      drawn in and pointed up, muzzle clear of the wall
export const POSES = {
  rifle: { sprint: [-0.012, -0.026, 0.02, -0.1, 0.78, 0.42], tactical: [0.06, -0.045, 0.02, 1.05, 0.08, -0.06], raise: [0.03, -0.27, 0.07, -0.62, 0.3, 0.42], lower: [0.05, -0.29, 0.06, 0.42, -0.12, -0.42], wall: [-0.012, -0.022, 0.085, 0.38, 0.16, 0.16] },
  smg: { sprint: [-0.008, -0.02, 0.015, -0.06, 0.7, 0.38], tactical: [0.055, -0.03, 0.01, 1.1, 0.06, -0.06], raise: [0.03, -0.24, 0.05, -0.55, 0.26, 0.38], lower: [0.05, -0.26, 0.05, 0.42, -0.1, -0.36], wall: [-0.01, -0.018, 0.055, 0.34, 0.14, 0.14] },
  bullpup: { sprint: [-0.01, -0.02, 0.02, -0.08, 0.72, 0.34], tactical: [0.05, -0.03, 0.01, 1.0, 0.06, -0.06], raise: [0.03, -0.25, 0.05, -0.55, 0.26, 0.38], lower: [0.05, -0.27, 0.05, 0.42, -0.1, -0.36], wall: [-0.01, -0.018, 0.045, 0.34, 0.14, 0.14] },
  heavy: { sprint: [-0.02, -0.036, 0.03, -0.18, 0.72, 0.24], tactical: [0.02, -0.07, 0.05, 0.62, 0.42, 0.16], raise: [0.03, -0.3, 0.08, -0.5, 0.34, 0.4], lower: [0.05, -0.32, 0.07, 0.34, -0.1, -0.4], wall: [-0.015, -0.03, 0.1, 0.4, 0.18, 0.14] },
  pistol: { sprint: [0.02, -0.035, 0.045, 0.5, 0.28, 0.12], tactical: [0.05, -0.015, 0.06, 0.95, 0.16, 0.02], raise: [0.03, -0.2, 0.08, -0.7, 0.1, 0.16], lower: [0.05, -0.22, 0.08, -0.75, -0.1, -0.12], wall: [-0.015, -0.03, 0.07, 0.3, 0.1, 0.08] },
};
// The same for every weapon. vault: the weapon stays in the right hand while the left one takes the edge; climb: both hands are needed.
export const BODY = {
  slide: [-0.03, 0.004, 0.022, 0.05, 0.1, 0.4], crouch: [-0.006, 0.005, 0.01, 0.008, 0.012, 0.05], prone: [-0.012, 0.012, 0.016, 0.015, 0.02, 0.09],
  vault: [0.055, 0.0, 0.05, 0.42, 0.1, -0.34], climb: [0.1, -0.34, 0.12, 0.55, 0.3, -0.5], hop: [0.01, -0.03, 0.02, 0.16, 0.05, -0.08], calm: [-0.004, -0.011, 0.004, -0.028, 0.03, 0.055],
};
export const TACTICAL = { time: 2.6, rest: 1.6, tap: 0.32, boost: 0.1 };
/** out = out + (pose - out) * k, all six numbers */
export const blend = (out, pose, k) => { if (k > 0) for (let i = 0; i < 6; i++) out[i] += (pose[i] - out[i]) * k; };
/** out = out + pose * k */
export const add = (out, pose, k) => { if (k) for (let i = 0; i < 6; i++) out[i] += pose[i] * k; };
const QS = new THREE.Quaternion(), ES = new THREE.Euler(), VS = new THREE.Vector3();
/** Small motion about a point instead of the grip: writes position and rotation on top of what the layer already has. */
export function turnAbout(layer, pivot, x, y, z, rx, ry, rz) {
  QS.setFromEuler(ES.set(rx, ry, rz)); VS.copy(pivot).applyQuaternion(QS).negate().add(pivot); VS.x += x; VS.y += y; VS.z += z;
  layer.position.add(VS.applyQuaternion(layer.quaternion)); layer.quaternion.multiply(QS);
}

const made = new WeakMap();
export const movesOf = (w, ctx) => { let m = made.get(w); if (!m) made.set(w, (m = createMoves(w, ctx))); return m; };
function createMoves(w, ctx) {
  const eye = new THREE.Vector3(), dir = new THREE.Vector3(), v = new THREE.Vector3(), goal = new THREE.Vector3(), side = new THREE.Vector3(), up = new THREE.Vector3(), back = new THREE.Vector3(), basis = new THREE.Matrix4(), q = new THREE.Quaternion(), qm = new THREE.Quaternion(), hold = { r: 0, l: 0 }, wq = new THREE.Quaternion(), wp = new THREE.Vector3(), PALM = new THREE.Vector3(0.002, -0.017, -0.06); // middle of the palm seen from the wrist
  let statsSeen = null, tapped = 9, left = 0, cool = 0, ran = false, rayIn = 0, turn = 0, wallGoal = 0, leftWall = false, rightWall = false, rest = false;
  const settle = { x: new Spring(), y: new Spring(), z: new Spring(), rx: new Spring(), ry: new Spring(), rz: new Spring() };
  const feel = { kg: 3.5, heavy: 1, front: 1, carry: 'rifle', pose: POSES.rifle, bolt: 0, open: false, length: 0.6 };
  const s = {
    feel, settle, force: {}, tactical: 0, wall: 0, brace: 0, tired: 0, slide: 0, mantle: 0, kind: '', crouch: 0, prone: 0, calm: 0, idle: 0,
    get boost() { return 1 + TACTICAL.boost * (ran ? 1 : 0); },
    clear() { for (const k in settle) settle[k].clear(); s.tactical = s.wall = s.brace = s.tired = s.slide = s.mantle = s.calm = s.idle = wallGoal = left = cool = 0; ran = false; hold.r = hold.l = 0; },
    /** A change of attachments makes new stats, so the weight is only worked out then. */
    weigh() {
      const st = w.current.stats; if (st === statsSeen) return; statsSeen = st; const h = HEFT[st.id] ?? HEFT.falk7; let kg = h.kg, far = Math.max(0.15, -w.rig.model.local.muzzle.pos.z);
      for (const a of st.equipped) if (LOAD[a]) { kg += LOAD[a][0]; far += LOAD[a][1]; } feel.kg = kg; feel.heavy = clamp(Math.sqrt(kg / 3.6), 0.55, 1.6); feel.front = clamp(Math.sqrt((kg * (0.25 + far)) / 3.1), 0.5, 1.75);
      feel.length = far; feel.carry = h.carry; feel.pose = POSES[h.carry]; feel.bolt = h.bolt; feel.open = !!h.open; const soften = 1 / Math.sqrt(feel.heavy);
      for (const k of ['x', 'y', 'z']) { settle[k].w = 17 * soften; settle[k].z = 0.52; } for (const k of ['rx', 'ry', 'rz']) { settle[k].w = 14 * soften; settle[k].z = 0.46; }
    },
    update(dt) {
      s.weigh(); const p = ctx.player, m = w.machine, f = s.force, near = (a, b, r) => { const x = damp(a, b, r, dt); return Math.abs(x - b) < 1e-4 ? b : x; };
      // Tactical sprint: a second press of sprint while running, or a double press from a stand.
      tapped += dt; cool -= dt; const again = ctx.input?.pressed?.('sprint'); if (again) { if (tapped < TACTICAL.tap && cool <= 0) { left = TACTICAL.time; cool = TACTICAL.time + TACTICAL.rest; } tapped = 0; }
      left = p?.sprinting || tapped < TACTICAL.tap ? Math.max(0, left - dt) : 0; ran = (typeof p?.tactical === 'boolean' ? p.tactical : left > 0) && !!p?.sprinting && m.action === 'idle';
      s.tactical = f.tactical ?? near(s.tactical, ran ? 1 : 0, ran ? 9 : 8);
      s.tired = f.tired ?? clamp(s.tired + (p?.sprinting ? dt / (ran ? 4 : 7) : -dt / 5), 0, 1);
      const stance = p?.stance; s.slide = f.slide ?? near(s.slide, stance === 'slide' ? 1 : 0, stance === 'slide' ? 15 : 11); s.crouch = f.crouch ?? near(s.crouch, stance === 'crouch' ? 1 : 0, 11); s.prone = f.prone ?? near(s.prone, stance === 'prone' ? 1 : 0, 9);
      const c = p?.mantle; if (c?.active) s.kind = c.kind; if (f.kind) s.kind = f.kind; s.mantle = f.mantle ?? (c ? clamp(c.weight / (s.kind === 'vault' ? 0.65 : s.kind === 'hop' ? 0.25 : 1), 0, 1) : near(s.mantle, p?.mantling ? 1 : 0, 14));
      // Nothing to do for a while: the arms relax and the muzzle sinks a little.
      const busy = m.action !== 'idle' || m.ads > 0.02 || m.sinceShot < 3 || (p?.moveAmount ?? 0) > 0.1 || Math.abs(w.motion.yawRate) > 0.9; s.idle = busy ? 0 : s.idle + dt; s.calm = f.calm ?? near(s.calm, s.idle > 3.5 ? 1 : 0, s.idle > 3.5 ? 1.6 : 13);
      if ((rayIn -= dt) <= 0) { rayIn = 0.045; look(p, m); }
      s.wall = f.wall ?? near(s.wall, wallGoal * (m.sinceShot < 0.45 ? 0.2 : 1), wallGoal > s.wall ? 9 : 12); s.brace = f.brace ?? near(s.brace, m.ads > 0.7 && rest ? 1 : 0, 6);
    },
    /** Last of the three hooks: hands that leave the weapon. While something else is done with the hands (reload, throw) they are left alone. */
    hands(dt) {
      const rig = w.rig, m = w.machine, c = ctx.player?.mantle, f = s.force, own = m.action === 'idle' || m.action === 'raise' || m.action === 'lower', cam = ctx.camera; let any = false;
      for (const k of ['l', 'r']) {
        const e = c?.[k === 'l' ? 'left' : 'right'], plant = own && c?.active ? e.weight : 0, swing = k === 'l' && own ? Math.max(s.tactical * (1 - m.ads), 0) * ease(m.sprint) : 0, want = Math.max(plant, swing);
        hold[k] = f.tactical !== undefined ? want : Math.abs(want - hold[k]) < 1e-3 ? want : damp(hold[k], want, 26, dt); const h = rig.hands[k]; if (hold[k] <= 0.001) continue;
        if (!any) { any = true; rig.mount.updateWorldMatrix(true, false); rig.mount.getWorldQuaternion(qm).invert(); }
        if (plant >= swing && c && plant > 0) {
          // The same point on the screen, although world and weapon are drawn with different fields of view.
          v.copy(e.pos).sub(cam.position).applyQuaternion(q.copy(cam.quaternion).invert()); const z = Math.tan((rig.fov * Math.PI) / 360) / Math.tan((cam.fov * Math.PI) / 360); v.x *= z; v.y *= z;
          // Kept in sight: the edge lies below the picture for most of the way, the hand on it belongs into it.
          const low = v.z * Math.tan((rig.fov * Math.PI) / 360) * 0.78; if (v.z < 0 && v.y < low) v.y = Math.min(low, v.y + 0.3); goal.copy(v).applyQuaternion(rig.view.quaternion);
          back.copy(c.normal); up.set(0, 1, 0); side.crossVectors(up, back).normalize(); q.setFromRotationMatrix(basis.makeBasis(side, up, back)); h.userData.pose = 'flat';
        } else {
          const t = (ctx.player?.bob ?? 0) * 1.6, a = Math.sin(f.phase ?? t); goal.set(-0.215 + 0.015 * a, -0.2 + 0.05 * a, -0.3 - 0.1 * a).applyQuaternion(rig.view.quaternion); // the arm that is free swings with the steps
          q.setFromEuler(ES.set(0.75 + 0.35 * a, -0.35, 1.15)).premultiply(rig.view.quaternion); h.userData.pose = 'fist';
        }
        const t = ease(hold[k]); rig.mount.worldToLocal(goal); q.premultiply(qm); h.userData.mix = t; h.userData.hold = 1 - t;
        // grips.js carries the solved hold along with this target, so the target is worked back from where the wrist shall be.
        const g = w.hooks?.arms?.grips?.set?.[k]?.wrist, rest = rig.model.local['hand_' + k];
        if (g) { wq.copy(g.quat).slerp(q, t); goal.sub(v.set(k === 'r' ? PALM.x : -PALM.x, PALM.y, PALM.z).applyQuaternion(q)); wp.copy(g.pos).lerp(goal, t); q.copy(g.quat).invert().premultiply(wq); h.quaternion.copy(q).multiply(rest.quat); h.position.copy(wp).sub(v.copy(g.pos).sub(rest.pos).applyQuaternion(q)); }
        else { h.position.lerp(goal, t); h.quaternion.slerp(q, t); }
      }
    },
  };
  // One ray per turn: ahead, then left and right only while aiming.
  function look(p, m) {
    const ray = ctx.world?.raycast, cam = ctx.camera; if (!ray || !p || p.mantling) { wallGoal = 0; return; } cam.getWorldDirection(dir); eye.copy(cam.position); const aiming = m.ads > 0.5; turn = aiming ? (turn + 1) % 3 : 0;
    if (turn === 0) { const reach = Math.min(1.25, feel.length + 0.42), hit = ray.call(ctx.world, eye, dir, reach); wallGoal = hit ? clamp((reach - hit.distance) / 0.42, 0, 1) : 0; }
    else { side.set(dir.z, 0, -dir.x).normalize().multiplyScalar(turn === 1 ? 1 : -1); eye.y -= 0.12; const hit = !!ray.call(ctx.world, eye, side, 0.62); if (turn === 1) leftWall = hit; else rightWall = hit; }
    const still = p.grounded && (p.moveAmount ?? 0) < 0.2; rest = still && (leftWall || rightWall || (w.current.stats.bipod && p.stance !== 'stand') || p.stance === 'prone');
  }
  return s;
}
