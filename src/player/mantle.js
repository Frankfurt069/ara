// Mantle: finds ledges, vaults over narrow cover and climbs on top of everything else.
//   hop    a low edge, no hands            vault  over cover, left hand on the edge, the speed carries through
//   climb  up to chest height              pull   above the chest, both hands; pulling back lets go
//   over   a high but thin wall: pulled up and dropped on the far side
// The jump key starts it on the ground, also when it is tapped a little early; holding the key in the air grabs a ledge as soon as it is in reach. Looking up climbs on top instead of vaulting.
// Detection moves small probes through world.capsuleMove, so railings and invisible walls count, which rays would miss. Nothing starts without
// room for the whole way and firm ground at its end, and never out of the map or into water.
//
// p.mantle is a read-only view for weapons, audio and UI:
//   { active, kind, progress 0..1, height, duration, surface,
//     weight 0..1  how far the weapon should be out of the way,  ready '' or the kind that jump would start now (updated 10 times a second),
//     left, right  { pos, weight }  world positions of the hands on the edge, normal  horizontal, away from the wall }
// Events: player:mantle { kind, height, duration, surface } at the start (after player:jump { mantle: true }), player:mantle:hand { surface, kind } when a hand
// takes the edge, player:mantle:end { reason, kind, speed }. player:land is sent when the feet touch down. All payload objects are reused.
import { Vector3, MathUtils } from 'three';
const { clamp, lerp } = MathUtils, UP = new Vector3(0, 1, 0), DOWN = new Vector3(0, -1, 0);

// TUNING.mantle holds the live copy; a TUNING.mantle in tuning.js overrides single values. Metres, seconds, m/s, radians.
export const MANTLE = Object.freeze({
  // reach: free space in front of the body, plus some for every m/s; heights of the edge above the feet
  gap: 0.42, gapSpeed: 0.1, minGround: 0.46, minAir: 0.12, maxHeight: 2.08, maxAngle: 1.2, inward: 0.6,
  // what counts as what
  hopHeight: 0.72, chest: 1.38, vaultDepth: 0.8, vaultDepthSpeed: 0.05, standDepth: 0.38, maxDrop: 6.5, landDrop: 1.75, lookUp: 0.42, tucked: 1,
  assist: 0.4, // seconds after a tapped jump during which low cover in the way is still vaulted
  // time: base + height * perMetre
  hopTime: 0.2, hopPer: 0.14, vaultTime: 0.3, vaultPer: 0.12, climbTime: 0.3, climbPer: 0.22, overTime: 0.42, overPer: 0.22, runFactor: 0.9,
  // speed over the ground when it ends
  vaultKeep: 0.92, vaultMin: 3.8, climbExit: 2.4,
  // camera: eye above the edge while passing it, sink on landing, tilt
  passEye: 0.92, climbEye: 0.74, sink: 0.17, roll: 0.09, pitch: 0.085, fov: 3,
});

// Smooth curve through up to six points. Inner slopes are chosen so that it never overshoots.
function curve() {
  const T = new Float64Array(6), V = new Float64Array(6), S = new Float64Array(6); let n = 0;
  return {
    value: 0, rate: 0,
    begin(v, slope = 0) { n = 1; T[0] = 0; V[0] = v; S[0] = slope; return this; },
    to(t, v, slope = NaN) { T[n] = Math.max(t, T[n - 1] + 1e-3); V[n] = v; S[n++] = slope; return this; },
    end() {
      for (let i = 1; i < n; i++) if (Number.isNaN(S[i])) {
        const a = (V[i] - V[i - 1]) / (T[i] - T[i - 1]), b = i + 1 < n ? (V[i + 1] - V[i]) / (T[i + 1] - T[i]) : a; S[i] = a * b > 0 ? 2 * a * b / (a + b) : 0;
      }
      return this;
    },
    at(t) {
      let i = 1; while (i < n - 1 && t > T[i]) i++;
      const h = T[i] - T[i - 1], u = clamp((t - T[i - 1]) / h, 0, 1), a = V[i - 1], b = V[i], p = S[i - 1] * h, q = S[i] * h, u2 = u * u, u3 = u2 * u;
      this.rate = ((6 * u2 - 6 * u) * (a - b) + (3 * u2 - 4 * u + 1) * p + (3 * u2 - 2 * u) * q) / h;
      return (this.value = (2 * u3 - 3 * u2 + 1) * a + (u3 - 2 * u2 + u) * p + (3 * u2 - 2 * u3) * b + (u3 - u2) * q);
    },
    // First time at which a rising curve reaches v.
    when(v, end) { let lo = 0, hi = end; for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2; if (this.at(m) < v) lo = m; else hi = m; } return hi; },
  };
}
const spring = () => ({ x: 0, v: 0, step(k, c, dt) { const n = Math.max(1, Math.ceil(dt * 240 - 1e-6)), h = dt / n; for (let i = 0; i < n; i++) { this.v -= (this.x * k + this.v * c) * h; this.x += this.v * h; } return this.x; }, clear() { this.x = this.v = 0; } });
const bell = (t, a, b, c, d) => MathUtils.smoothstep(t, a, b) * (1 - MathUtils.smoothstep(t, c, d));

export function create(p, ctx, { tune, world, intent }) {
  const s = (tune.mantle = { ...MANTLE, ...tune.mantle }), { settings, events, input } = ctx, STAND = tune.eyes.stand;
  const view = (p.mantle = { active: false, kind: '', progress: 0, height: 0, duration: 0, surface: 'concrete', weight: 0, ready: '', normal: new Vector3(0, 0, 1), left: { pos: new Vector3(), weight: 0 }, right: { pos: new Vector3(), weight: 0 } });
  const plan = { kind: '', h: 0, face: 0, far: 0, dist: 0, end: 0, land: false, crouch: false, room: 9, surface: 'concrete', dir: new Vector3(), normal: new Vector3() };
  const started = { mantle: true }, info = { kind: '', height: 0, duration: 0, surface: '' }, hand = { surface: '', kind: '' }, ended = { reason: '', kind: '', speed: 0 }, landed = { speed: 0, surface: '' };

  // ---- probes ----
  const q = new Vector3(), still = new Vector3(), push = new Vector3(), o = new Vector3(), body = { radius: 0, height: 0 }, dir = new Vector3();
  // Does a capsule touch anything? `push` is the way out. Only surfaces count, so a probe must never start inside something: always walk in from free space.
  function touches(x, y, z, radius, height) {
    body.radius = radius; body.height = Math.max(height, radius * 2); q.set(x, y, z); still.set(0, 0, 0); world.capsuleMove(q, still, 1 / 120, body);
    push.set(q.x - x, q.y - y, q.z - z); return push.lengthSq() > 1e-7;
  }
  // Free way of a capsule from distance a to b along d, at height y above the feet; returns the distance of the first contact, or Infinity.
  function sweep(d, a, b, y, radius, height) {
    const n = Math.max(1, Math.ceil((b - a) / (radius * 0.8)));
    for (let i = 0; i <= n; i++) { const at = lerp(a, b, i / n); if (touches(p.pos.x + d.x * at, p.pos.y + y, p.pos.z + d.z * at, radius, height)) return at; }
    return Infinity;
  }
  function column(at, a, b, radius, height) {
    const n = Math.max(1, Math.ceil(Math.abs(b - a) / Math.min(height * 0.8, 0.5)));
    for (let i = 0; i <= n; i++) if (touches(p.pos.x + plan.dir.x * at, p.pos.y + lerp(a, b, i / n), p.pos.z + plan.dir.z * at, radius, height)) return false;
    return true;
  }
  const ray = (at, y, d, max) => world.raycast(o.set(p.pos.x + plan.dir.x * at, p.pos.y + y, p.pos.z + plan.dir.z * at), d, max);
  // Exact height of the edge, `at` metres ahead, coming down from the free height y; NaN when there is none within `down`.
  function topAt(at, y, down) {
    const r = 0.08, step = 0.06, x = p.pos.x + plan.dir.x * at, z = p.pos.z + plan.dir.z * at;
    for (let d = 0; d <= down; d += step) if (touches(x, p.pos.y + y - d, z, r, 0)) {
      if (push.y <= 0) return NaN; let lo = d - step, hi = d; for (let i = 0; i < 5; i++) { const m = (lo + hi) / 2; if (touches(x, p.pos.y + y - m, z, r, 0)) hi = m; else lo = m; }
      return y - hi;
    }
    return NaN;
  }

  // ---- ledge detection: fills `plan` ----
  function find() {
    dir.copy(intent.wish); if (dir.lengthSq() < 0.01) dir.set(-Math.sin(p.yaw), 0, -Math.cos(p.yaw)); dir.normalize();
    const speed = Math.max(0, p.vel.x * dir.x + p.vel.z * dir.z), air = !p.grounded, low = air ? s.minAir : s.minGround, r = 0.13;
    // 1. Something in the way? A slim capsule from knee to head goes ahead.
    const reach = tune.radius + s.gap + Math.min(speed, 9) * s.gapSpeed - r, bottom = low + 0.03; let at = sweep(dir, 0, reach, bottom, r, 1.72 - bottom); if (at === Infinity) return false;
    let lo = Math.max(0, at - r), hi = at; for (let i = 0; i < 5; i++) { const m = (lo + hi) / 2; if (sweep(dir, m, m, bottom, r, 1.72 - bottom) === Infinity) lo = m; else hi = m; } sweep(dir, hi, hi, bottom, r, 1.72 - bottom);
    const n = plan.normal.set(push.x, 0, push.z); if (n.lengthSq() < 1e-8) n.copy(dir).negate(); n.normalize();
    const facing = -n.dot(dir); if (facing < Math.cos(s.maxAngle)) return false;
    // 2. The way over it: mostly straight at the wall, a little of where the person is heading.
    const m = plan.dir.copy(n).multiplyScalar(-s.inward).addScaledVector(dir, 1 - s.inward).normalize(), face = (plan.face = (hi * facing + r) / -n.dot(m));
    // 3. From the lowest height upwards, look for openings above an edge until one of them has room for the body.
    const probe = 0.1; let wasOpen = false, reachable = 0;
    for (let y = low + 0.02; y <= s.maxHeight + 0.14; y += 0.12) {
      const open = sweep(m, Math.max(0, face - 0.25), face + 0.1, y, probe, 0) === Infinity; if (!open) { wasOpen = false; continue; } if (wasOpen) continue; wasOpen = true;
      const h = topAt(face + 0.09, y, 0.3); if (!(h >= low && h <= s.maxHeight)) continue;
      // The body must be able to rise to that height in the first place.
      if (h > reachable) { if (!column(0, reachable, h + 0.05, tune.radius - 0.07, s.tucked)) return false; reachable = h; }
      // A slope is walked up, not climbed: there has to be a real step within a hand's width.
      const before = ray(Math.max(0, face - 0.2), h + 0.05, DOWN, 0.45); if (before && h - (before.point.y - p.pos.y) < 0.38 && h > 0.38) continue;
      if (judge(h, speed)) return true;
    }
    return false;
  }

  // Vault it, climb on it, or leave it?
  function judge(h, speed) {
    const { face } = plan, rad = tune.radius - 0.05, y = h + 0.06; if (sweep(plan.dir, 0, face + 0.1, y, rad, s.tucked) !== Infinity) return false;
    const over = ray(face + 0.08, h + 0.1, UP, 3), on = ray(face + 0.08, h + 0.1, DOWN, 0.4); plan.h = h; plan.room = over ? over.distance + 0.1 : 9; plan.surface = on?.surface ?? 'metal';
    // How deep is the top?
    let depth = 0.04; for (let d = 0.1; d <= 1.6; d += 0.1) { const g = ray(face + d, h + 0.3, DOWN, 0.6); if (!g) break; depth = d + 0.04; }
    const deepest = s.vaultDepth + Math.min(speed, 8) * s.vaultDepthSpeed, thin = depth <= deepest, canStand = depth >= s.standDepth && (!on || on.normal.y > 0.7), wantsTop = canStand && p.pitch > s.lookUp;
    const top = () => canStand && climb(h, depth, rad), beyond = () => thin && vault(h, depth, rad, speed);
    // High things are climbed, unless there is nothing to stand on up there.
    return wantsTop || h > s.chest ? top() || beyond() : beyond() || top();
  }
  function vault(h, depth, rad, speed) {
    plan.far = plan.face + depth; const y = h + 0.06, dist = (plan.dist = plan.far + tune.radius + 0.08 + Math.min(speed, 8) * 0.035); if (sweep(plan.dir, plan.face + 0.1, dist, y, rad, s.tucked) !== Infinity) return false;
    const g = ray(dist, h + 0.3, DOWN, s.maxDrop + 0.3), b = world.layout?.bounds; if (!g || g.normal.y < 0.7 || g.surface === 'water') return false;
    if (b && (g.point.x < b.x0 + 0.4 || g.point.x > b.x1 - 0.7 || g.point.z < b.z0 + 0.4 || g.point.z > b.z1 - 0.4)) return false;
    const drop = h - (g.point.y - p.pos.y); if (drop < 0.3) return false;
    plan.land = drop <= s.landDrop; if (plan.land && !column(dist, y, h - drop + 0.12, rad, s.tucked)) return false;
    plan.end = plan.land ? h - drop + 0.01 : h - 0.35; plan.crouch = plan.land && touches(p.pos.x + plan.dir.x * dist, p.pos.y + plan.end + 0.06, p.pos.z + plan.dir.z * dist, rad, tune.heights.stand - 0.08);
    plan.kind = h > s.chest ? 'over' : 'vault'; return true;
  }
  function climb(h, depth, rad) {
    const dist = (plan.dist = plan.face + Math.min(tune.radius + 0.1, Math.max(depth - 0.12, depth * 0.6))), y = h + 0.06; if (sweep(plan.dir, plan.face, dist, y, rad, s.tucked) !== Infinity) return false;
    const g = ray(dist, h + 0.3, DOWN, 0.6); if (g && g.normal.y < 0.7) return false; plan.end = g ? Math.max(h - 0.2, g.point.y - p.pos.y) + 0.01 : h + 0.01;
    const x = p.pos.x + plan.dir.x * dist, z = p.pos.z + plan.dir.z * dist; plan.crouch = touches(x, p.pos.y + plan.end + 0.05, z, rad, tune.heights.stand - 0.06);
    if (plan.crouch && touches(x, p.pos.y + plan.end + 0.05, z, rad, tune.heights.crouch - 0.06)) return false;
    plan.land = true; plan.far = plan.face + depth; plan.kind = h <= s.hopHeight ? 'hop' : h <= s.chest ? 'climb' : 'pull'; return true;
  }

  // ---- the way over: curves for distance, feet and eyes ----
  const along = curve(), feet = curve(), eyes = curve(), side = curve(), from = new Vector3(), across = new Vector3(), rest = spring();
  let t = 0, time = 1, tuck = 0, handAt = 0, handed = false, wait = 0, hint = 0, tap = 0, active = false, pass = 0;
  function begin() {
    const { kind, h, face, far, dist, end, land, crouch } = plan, m = plan.dir, v = p.vel, up = p.grounded ? 0 : clamp(v.y, -3, 5); across.set(-m.z, 0, m.x);
    const speed = clamp(v.x * m.x + v.z * m.z, 0, 8), slip = clamp(v.x * across.x + v.z * across.z, -3, 3), run = speed > 5.4 ? s.runFactor : 1, tall = kind === 'pull' || kind === 'over', across_ = kind === 'vault' || kind === 'over';
    const [base, per] = kind === 'hop' ? [s.hopTime, s.hopPer] : kind === 'vault' ? [s.vaultTime, s.vaultPer] : kind === 'over' ? [s.overTime, s.overPer] : [s.climbTime, s.climbPer], exit = across_ ? Math.max(s.vaultMin, speed * s.vaultKeep) : kind === 'hop' ? Math.max(s.climbExit, speed * 0.7) : s.climbExit;
    time = (base + per * h) * run; if (across_ || kind === 'hop') time = Math.max(time, dist / Math.max(speed, exit)); // a longer way takes longer, never faster than running
    const eyeEnd = end + (crouch ? tune.eyes.crouch : STAND) - (across_ && land ? s.sink * Math.min(1.4, 0.5 + (h - end) * 0.6) : kind === 'hop' ? 0.03 : 0.1);
    along.begin(0, Math.min(speed, 2.6 * dist / time));
    if (tall || kind === 'climb') { const close = Math.max(0.02, Math.min(face - tune.radius - 0.02, dist * 0.5)); along.to(time * (tall ? 0.42 : 0.3), close); }
    along.to(time, dist, exit).end();
    const edge = clamp(along.when(face - 0.12, time), time * 0.15, time * 0.8), back = across_ ? Math.max(edge + 0.02, along.when(far, time)) : time; pass = (across_ ? (edge + back) / 2 : edge) / time;
    feet.begin(0, up); if (across_) { feet.to(edge, h + 0.03, 0); if (back - edge > 0.03) feet.to(back, h + 0.03, 0); feet.to(time, end, land ? NaN : -2.2); } else feet.to(edge + (time - edge) * 0.35, end + 0.02, 0).to(time, end, 0); feet.end();
    // Eyes stay above the edge and under whatever hangs over it.
    const roof = h + plan.room - 0.2; eyes.begin(STAND, up);
    if (across_) eyes.to(pass * time, Math.min(roof, Math.max(h + s.passEye, STAND - 0.06)), 0).to(time, land ? eyeEnd : Math.min(roof, h + s.passEye) - 0.1, land ? -1.1 : -1.6);
    else eyes.to(edge, Math.min(roof, Math.max(h + s.climbEye, STAND + h * 0.36))).to(time, Math.min(roof, eyeEnd), 0.35);
    eyes.end(); side.begin(0, slip).to(0.16, slip * 0.045, 0).end();
    from.copy(p.pos); t = 0; tuck = 0; handed = false; handAt = kind === 'hop' ? 2 : tall ? 0.12 : across_ ? Math.max(0.1, pass - 0.3) : 0.14;
    view.kind = kind; view.height = h; view.duration = time; view.surface = plan.surface; view.progress = 0; view.ready = ''; view.active = active = p.mantling = true; view.normal.copy(plan.normal);
    // Hands: on the edge, a shoulder's width apart; the vault plants the left one only.
    const w = kind === 'vault' ? 0.3 : 0.24; view.left.pos.copy(from).addScaledVector(m, face + 0.05).addScaledVector(across, -w); view.right.pos.copy(view.left.pos).addScaledVector(across, 2 * w); view.left.pos.y = view.right.pos.y = from.y + h;
    if (p.stance === 'crouch' || p.stance === 'prone') p.stance = 'stand';
    p.sprinting = false; events.emit('player:jump', started); info.kind = kind; info.height = h; info.duration = time; info.surface = plan.surface; events.emit('player:mantle', info);
  }
  function finish(reason) {
    if (!active) return; active = view.active = p.mantling = false; rest.x = tuck; rest.v = t > 0 ? eyes.rate - p.vel.y : 0; // the eyes keep their speed
     view.left.weight = view.right.weight = 0; view.progress = 1;
    ended.reason = reason; ended.kind = view.kind; ended.speed = Math.hypot(p.vel.x, p.vel.z); events.emit('player:mantle:end', ended);
  }
  events.on('player:jump', (e) => { if (!e?.mantle) tap = s.assist; });
  function tryStart() { if (active || !p.alive || !find()) return false; begin(); return true; }

  return {
    tryStart,
    update(dt) {
      if (!active) { p.mantling = false; return; }
      const left = Math.max(0, t + dt - time); t = Math.min(time, t + dt); const u = t / time, m = plan.dir, d = along.at(t), f = feet.at(t), w = side.at(t), h = eyes.at(t);
      p.pos.set(from.x + m.x * d + across.x * w, from.y + f, from.z + m.z * d + across.z * w); tuck = h - f - STAND;
      p.vel.set(m.x * along.rate + across.x * side.rate, clamp(feet.rate, -3.5, 3.5), m.z * along.rate + across.z * side.rate); view.progress = u;
      if (!handed && u >= handAt) { handed = true; hand.surface = plan.surface; hand.kind = plan.kind; events.emit('player:mantle:hand', hand); }
      if ((plan.kind === 'pull' || plan.kind === 'over') && u < 0.42 && intent.forward < 0) { p.vel.copy(plan.normal).multiplyScalar(1.4); finish('drop'); return; }
      if (u < 1) return;
      p.vel.y = 0; p.pos.addScaledVector(p.vel, left); // the rest of the step, or the last picture would stutter
      if (plan.crouch) { p.stance = 'crouch'; p.height = tune.heights.crouch; }
      const g = plan.land && world.raycast(o.set(p.pos.x, p.pos.y + 0.4, p.pos.z), DOWN, 0.8); if (g) p.surface = g.surface; finish('done');
      if (plan.land) { landed.speed = plan.kind === 'hop' ? 2.2 : 3.4; landed.surface = p.surface; events.emit('player:land', landed); }
    },
    tick(dt) {
      wait -= dt; hint -= dt; tap -= dt; if (active) return;
      const forward = intent.forward > 0;
      const held = input.down('jump'); // a tap is forgiven when it came a little early for a vault
      if (!p.grounded && forward && (held || tap > 0) && wait <= 0) { wait = 1 / 60; if (find() && (held || plan.kind === 'vault')) { begin(); intent.jumpBuffer = 0; if (p.stance === 'slide') p.parts.slide.cancel('mantle'); return; } }
      if (hint <= 0) { hint = 0.1; view.ready = p.grounded && forward && p.stance !== 'slide' && find() ? plan.kind : ''; }
    },
    cancel(reason) { finish(reason); },
    reset() { active = view.active = p.mantling = false; t = tuck = wait = hint = tap = view.progress = view.weight = view.left.weight = view.right.weight = 0; view.ready = ''; rest.clear(); },
    camera(rig, dt) {
      const motion = clamp(settings.cameraShake, 0, 1), calm = 0.3 + 0.7 * motion, kind = view.kind, u = view.progress;
      if (active) rig.y += tuck; else { rig.y += rest.step(210, 25, dt); }
      const hands = active && kind !== 'hop', target = active ? (kind === 'hop' ? 0.25 : kind === 'vault' ? 0.65 * bell(u, 0, 0.2, 0.7, 1) : bell(u, 0, 0.15, 0.75, 1)) : 0; view.weight = MathUtils.damp(view.weight, target, 22, dt); if (view.weight < 1e-4) view.weight = 0;
      view.left.weight = hands ? bell(u, handAt - 0.1, handAt, kind === 'vault' ? pass + 0.12 : 0.62, kind === 'vault' ? pass + 0.3 : 0.8) : 0; view.right.weight = hands && kind !== 'vault' ? bell(u, handAt - 0.06, handAt + 0.05, 0.56, 0.74) : 0;
      if (!active) return;
      // All of these start and end at zero with zero slope, so the picture never jumps.
      const swing = Math.sin(Math.PI * u) ** 2, first = Math.sin(Math.PI * Math.min(1, u / 0.45)) ** 2, second = u < 0.35 ? 0 : Math.sin(Math.PI * (u - 0.35) / 0.65) ** 2;
      if (kind === 'vault') { rig.roll += s.roll * swing * calm; rig.pitch -= s.pitch * 0.75 * swing * calm; rig.fov += s.fov * swing; }
      else if (kind === 'hop') rig.pitch -= s.pitch * 0.35 * swing * calm;
      else { const k = kind === 'climb' ? 0.75 : 1; rig.pitch += (first * 0.5 - second * 1.1) * s.pitch * k * calm; rig.roll += (second * 0.55 - first * 0.3) * s.roll * k * calm; }
    },
  };
}
