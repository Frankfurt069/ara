// Smoke in the rules: one list of clouds that everybody asks, and what soldiers make of it.
//   ai.smoke.depth(a, b)       metres of dense smoke on the line a-b; more than SIGHT.smokeDepth means "not to be seen through"
//   ai.smoke.hides(a, b)       the same as yes or no
//   ai.smoke.add(pos, { radius, seconds, source, owner, density })   density(x, y, z) 0..1 of an effect replaces the shape of this file
//   ai.smoke.clouds            { pos, radius, source, from, until, size } on ai.time, for the minimap: ctx.ai.smoke.each(fn)
// A cloud arrives as the event smoke { pos, radius, seconds }, as a call of ctx.fx.smoke(pos, radius), or as both; within a moment and a metre it is one.
//
// What the soldiers do (perception takes the sight away by itself, brain.js ends in "search" when nobody turns up):
//   the player hides    one keeps firing into the smoke, one may throw a frag to drive him out, then one or two go in
//   they are pinned     one throws his own smoke between himself and the player and the others run through it
// Emits enemy:callout with kind 'smoke' | 'flush' | 'pushing', enemy:smoke { pos, fuse, enemy } (pos is live).
import * as THREE from 'three';
import { flatDistance } from './geometry.js';
import { SIGHT } from './perception/tuning.js';

export const SMOKE = {
  radius: 6, seconds: SIGHT.smokeTime, grow: 2, fade: 3.5, edge: 0.3, // edge: share of the radius over which it thins out
  sectors: 16, spill: 1.22, // smoke that a wall holds back makes the other sides wider, up to this factor
  least: 12.5, most: 34, reach: 25, clearance: 7.5, roll: 1.7, // metres to the player for a throw; how far a soldier throws; never closer to the player than this; how far it rolls on
  windUp: 0.5, total: 1.1, together: 2, // never more clouds than this through the soldiers: smoke is the most expensive thing on screen
};
// carry: share of the soldiers with a smoke grenade; frag, push: how often they answer the player's smoke; pause: seconds between two smokes of theirs.
const HABITS = {
  rekrut: { carry: 0.25, frag: 0.25, push: 0.4, pause: [32, 46], runners: 1 }, soldat: { carry: 0.45, frag: 0.5, push: 0.65, pause: [24, 36], runners: 1 },
  veteran: { carry: 0.65, frag: 0.7, push: 0.8, pause: [18, 28], runners: 2 }, elite: { carry: 0.85, frag: 0.85, push: 0.9, pause: [14, 22], runners: 2 },
};
const TICK = 0.2, STEPS = 9, TAU = Math.PI * 2, clamp01 = (n) => (n < 0 ? 0 : n > 1 ? 1 : n);

export function createSmoke(ai) {
  const { ctx } = ai, clouds = [], ray = new THREE.Vector3(), from = new THREE.Vector3(), chest = new THREE.Vector3(), spot = new THREE.Vector3(), velocity = new THREE.Vector3(), hand = new THREE.Vector3(), DOWN = new THREE.Vector3(0, -1, 0);
  const stats = { clouds: 0, thrown: 0, frags: 0, pushes: 0, blindFire: 0 }, pouches = new WeakMap();
  let nextId = 1, tickAt = 0, nextThrow = 8, hardSince = -1;
  const between = ([a, b]) => a + ai.random() * (b - a), habits = () => HABITS[ai.difficultyName] ?? HABITS.soldat;

  // ---- the clouds

  /** How far the smoke gets in every direction before a wall stops it. Knee and head height, so a low barrier does not count. */
  function measure(c) {
    const n = SMOKE.sectors, far = c.radius * SMOKE.spill; c.reach = new Float32Array(n).fill(far);
    if (!ctx.world?.raycast) return;
    let open = 0;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU; ray.set(Math.cos(a), 0, Math.sin(a)); let best = 0;
      for (const h of [0.5, 1.7]) { const hit = ctx.world.raycast(from.set(c.pos.x, c.pos.y + h, c.pos.z), ray, far); best = Math.max(best, hit ? hit.distance : far); }
      c.reach[i] = best; open += Math.min(1, best / c.radius) ** 2 / n;
    }
    c.full = c.radius * Math.min(SMOKE.spill, 1 / Math.sqrt(Math.max(0.2, open)));
  }

  function add(pos, { radius, seconds, source = 'player', owner = null, density = null } = {}) {
    if (!pos || !Number.isFinite(pos.x + pos.y + pos.z)) return null;
    const known = clouds.find((c) => ai.time - c.from < 0.3 && c.pos.distanceToSquared(pos) < 1);
    if (known) { // the second report of the same one: it may know more
      if (radius > 0 && radius !== known.radius) { known.radius = known.full = radius; measure(known); }
      if (seconds > 0) known.until = known.from + seconds; known.density ??= density; if (owner) { known.owner = owner; known.source = source; } return known;
    }
    const r = radius > 0 ? radius : SMOKE.radius;
    const c = { id: nextId++, pos: new THREE.Vector3().copy(pos), radius: r, full: r, reach: null, source, owner, density, from: ai.time, until: ai.time + (seconds > 0 ? seconds : SMOKE.seconds), plan: null, get size() { return sizeOf(c); } };
    measure(c); clouds.push(c); stats.clouds++; startle(c);
    return c;
  }
  const sizeOf = (c) => { const t = clamp01((ai.time - c.from) / SMOKE.grow); return c.full * (0.3 + 0.7 * t * (2 - t)); };
  const strength = (c) => (ai.time < c.from ? 0 : clamp01((c.until - ai.time) / SMOKE.fade));

  /** Density 0..1 of one cloud at a point: a flat dome over the ground, cut off by walls. */
  function dense(c, size, x, y, z) {
    const dx = x - c.pos.x, dz = z - c.pos.z; let dy = y - c.pos.y - size * 0.2; dy = dy < 0 ? dy * 0.5 : dy;
    const flat = Math.sqrt(dx * dx + dz * dz);
    if (flat > 0.5) {
      const n = SMOKE.sectors, a = ((Math.atan2(dz, dx) / TAU) * n + n) % n, i = a | 0, k = a - i, reach = c.reach[i] * (1 - k) + c.reach[(i + 1) % n] * k;
      if (flat > reach + 0.25) return 0;
    }
    const tall = size * 0.5, q = Math.sqrt((flat / size) ** 2 + (dy / tall) ** 2);
    return clamp01((1 - q) / SMOKE.edge);
  }

  /** Metres of dense smoke between a and b. Stops counting at `enough`. */
  function depth(a, b, enough = Infinity) {
    let sum = 0; if (!clouds.length) return 0;
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, length = Math.sqrt(dx * dx + dy * dy + dz * dz); if (length < 0.05) return 0;
    for (const c of clouds) {
      const power = strength(c); if (power <= 0) continue;
      const size = sizeOf(c), r = size * (c.density ? 1.4 : 1.02), ox = a.x - c.pos.x, oy = a.y - c.pos.y, oz = a.z - c.pos.z, m = (ox * dx + oy * dy + oz * dz) / length, h = m * m - (ox * ox + oy * oy + oz * oz - r * r);
      if (h <= 0) continue;
      const root = Math.sqrt(h), t0 = Math.max(0, -m - root), t1 = Math.min(length, -m + root); if (t1 <= t0) continue;
      const step = (t1 - t0) / STEPS;
      for (let i = 0; i < STEPS; i++) {
        const t = (t0 + (i + 0.5) * step) / length, x = a.x + dx * t, y = a.y + dy * t, z = a.z + dz * t; let d;
        if (c.density) try { d = clamp01(c.density(x, y, z)); } catch (error) { c.density = null; console.error('[ai smoke] density of the effect failed', error); d = dense(c, size, x, y, z); } else d = dense(c, size, x, y, z) * power;
        sum += d * step; if (sum > enough) return sum;
      }
    }
    return sum;
  }
  const hides = (a, b) => clouds.length > 0 && depth(a, b, SIGHT.smokeDepth) > SIGHT.smokeDepth;

  /** Whoever is calm and sees smoke come up knows that something is wrong, though not where anybody is. */
  function startle(c) {
    if (c.source === 'enemy') return;
    for (const e of ai.enemies) {
      const { mind } = e; if (mind.alert === 'combat' || e.pos.distanceTo(c.pos) > 38 || !ai.sight.clear(e.eye, chest.copy(c.pos).setY(c.pos.y + 1))) continue;
      mind.noisePos.copy(c.pos); mind.noiseAt = ai.time; mind.awareness = Math.max(mind.awareness, 0.5); if (mind.alert === 'calm') mind.alert = 'suspicious';
    }
  }

  // ---- the soldiers

  const fighting = (e) => e.alive && e.mind.alert === 'combat', healthy = (e, part) => e.health >= e.maxHealth * part;
  const say = (enemy, kind) => ctx.events?.emit('enemy:callout', { enemy, pos: enemy.pos, kind, radio: false });
  /** Only out of something that can be broken off, and never the man who is on his way around. */
  function free(e) {
    const { state, memo, squad } = e, plan = squad.group?.plan;
    if (plan?.flanker === e && plan.phase !== 'scout') return false;
    return e.mind.suppression < 0.75 && (state === 'engage' || (state === 'suppress' && e.stateTime > 0.4) || (state === 'cover' && (memo.phase === 'hide' || memo.phase === 'peek')));
  }
  const believed = (e) => chest.copy(e.mind.lastKnown).setY(e.mind.lastKnown.y + 1.3);
  const blind = (e) => fighting(e) && !e.mind.sees && e.mind.known && ai.time - e.mind.lastSeenAt < 9 && hides(e.eye, believed(e));
  /** The one with the highest score above zero. */
  function pick(list, score) { let best = null, most = 0; for (const e of list) { const s = score(e); if (s > most) { most = s; best = e; } } return best; }

  function charge(list, count) {
    let sent = 0;
    for (; sent < count; sent++) {
      const runner = pick(list, (e) => (free(e) && healthy(e, 0.5) && !(e.squad.pushUntil > ai.time) && e.kitName !== 'gunner' ? 3 - e.kit.near / 6 + 8 / (6 + flatDistance(e.pos, e.mind.lastKnown)) + e.health / e.maxHealth : 0));
      if (!runner) break;
      runner.squad.pushUntil = ai.time + 6; runner.mind.reachedLastKnown = false; ai.go(runner, 'engage', 'push'); say(runner, 'pushing'); stats.pushes++;
    }
    return sent;
  }

  /** The player's smoke: fire into it, a frag, then in. Everything rests on where they last saw him. */
  function answer(c) {
    const men = ai.enemies.filter(blind); if (!men.length) return;
    const h = habits(), now = ai.time;
    if (!c.plan) { const frag = ai.random() < h.frag, push = ai.random() < h.push; c.plan = { fireAt: now + 0.3 + ai.random() * 0.6, fragAt: frag ? now + 0.7 + ai.random() * 1.3 : Infinity, pushAt: push ? now + (frag ? 4.4 : 1.8) + ai.random() * 1.6 : Infinity }; return; }
    const p = c.plan;
    if (now > p.fireAt) {
      const e = pick(men, (e) => (free(e) && e.state !== 'suppress' && !e.gun.reloading && e.gun.ammo > e.kit.magazine * 0.4 && e.kitName !== 'breacher' ? (e.kitName === 'gunner' ? 3 : 1) + e.gun.ammo / e.kit.magazine : 0));
      p.fireAt = e ? now + 3.5 + ai.random() * 2 : now + 0.6; if (e) { ai.go(e, 'suppress'); stats.blindFire++; }
    }
    if (now > p.fragAt && !ai.grenades.live) {
      const g = ai.tuning.grenade, e = pick(men, (e) => { const d = flatDistance(e.pos, e.mind.lastKnown); return free(e) && e.grenades > 0 && d >= g.min && d <= g.max && (e.mind.error ?? 0) < 5 && !ai.enemies.some((o) => o !== e && flatDistance(o.pos, e.mind.lastKnown) < g.radius + 1) ? 2 - Math.abs(d - 16) / 16 : 0; });
      if (e) { p.fragAt = Infinity; ai.go(e, 'grenade'); if (e.memo.ok) { say(e, 'flush'); stats.frags++; } else p.fragAt = now + 1; } else if (now > p.fragAt + 3.5) p.fragAt = Infinity;
    }
    if (now > p.pushAt && !ai.grenades.live && !ai.enemies.some((e) => e.state === 'grenade')) p.pushAt = charge(men, h.runners) ? Infinity : now + 0.8;
  }

  /** Their own smoke stands: everybody near the thrower who has it between himself and the player goes. */
  function advance(c) {
    c.plan ??= { goAt: ai.time + 1.5 + ai.random() * 0.6, left: habits().runners + 1 };
    if (!c.plan.left || ai.time < c.plan.goAt) return;
    c.plan.goAt = ai.time + 0.7; const near = ai.enemies.filter((e) => fighting(e) && e.pos.distanceTo(c.pos) < 24 && hides(e.eye, believed(e)));
    c.plan.left -= charge(near, 1); if (ai.time - c.from > 6) c.plan.left = 0;
  }

  const pouch = (e) => { let n = pouches.get(e); if (n === undefined) { n = ai.random() < habits().carry ? 1 : 0; pouches.set(e, n); } return n; };
  /** Where the smoke has to land so that it stands between the thrower and the player, on open ground. */
  function place(e, out) {
    const to = e.mind.lastKnown, d = flatDistance(e.pos, to);
    for (const share of [0.55, 0.45, 0.65]) {
      const off = Math.min(SMOKE.reach, Math.min(d - SMOKE.clearance, d * share)) - SMOKE.roll; if (off < 3.3) continue;
      out.set(e.pos.x + ((to.x - e.pos.x) / d) * off, Math.max(e.pos.y, to.y) + 2.2, e.pos.z + ((to.z - e.pos.z) / d) * off);
      if (ctx.world?.raycast) { const ground = ctx.world.raycast(out, DOWN, 9); if (!ground || ground.surface === 'water' || ground.normal.y < 0.7) continue; out.copy(ground.point); } else out.y = e.pos.y;
      if (ai.grenades.solve(handOf(e), out, velocity)) return true;
    }
    return false;
  }
  const handOf = (e) => hand.set(e.pos.x + Math.cos(e.yaw) * 0.25, e.pos.y + 1.85, e.pos.z - Math.sin(e.yaw) * 0.25);

  /** Pinned: the player sees at least one of them for a while and nobody gets closer. */
  function consider() {
    if (ctx.fx && typeof ctx.fx.smoke !== 'function') return; // no smoke that nobody can see
    const men = ai.enemies.filter((e) => fighting(e) && e.mind.known && ai.time - e.mind.lastSeenAt < 3);
    if (!men.length) { hardSince = -1; return; }
    if (hardSince < 0) hardSince = ai.time;
    if (ai.time < nextThrow || ai.time - hardSince < 5 || clouds.length + ai.grenades.flying >= SMOKE.together || ai.enemies.some((e) => e.state === 'smoke' || e.state === 'grenade')) return;
    const e = pick(men, (e) => { const d = flatDistance(e.pos, e.mind.lastKnown); return d >= SMOKE.least && d <= SMOKE.most && free(e) && healthy(e, 0.35) && !e.gun.reloading && e.state !== 'suppress' && pouch(e) > 0 ? 1 + e.mind.suppression + ai.random() : 0; });
    nextThrow = ai.time + 1.5; // no way to throw from here: try again soon
    if (e && place(e, spot)) ai.go(e, 'smoke', spot);
  }

  ai.states.smoke = {
    enter(ai, e, to) { ai.locomotion.stop(e); e.crouched = false; e.memo.to = to.clone(); e.lookAt(to, true); e.body.play('throw'); ctx.events?.emit('enemy:throw', { enemy: e, pos: e.pos, kind: 'smoke' }); say(e, 'smoke'); },
    update(ai, e) {
      const { memo } = e;
      if (!memo.thrown && e.stateTime > SMOKE.windUp && e.facingError < 0.35) {
        memo.thrown = true;
        if (ai.grenades.solve(handOf(e), memo.to, velocity)) { ai.grenades.throw(e, hand, velocity, 'smoke'); pouches.set(e, 0); stats.thrown++; nextThrow = ai.time + between(habits().pause); }
      }
      if (e.stateTime > SMOKE.total + (memo.thrown ? 0 : 1)) ai.brain.decide(e, 'grenade');
    },
  };

  // ---- reports from outside

  ctx.events?.on('smoke', (e) => add(e?.pos, { radius: e?.radius, seconds: e?.seconds, source: e?.source, owner: e?.owner ?? null, density: e?.density ?? null }));
  let tapped = null;
  /** ctx.fx may get its smoke() later than this system, so this is looked at again when a match starts. */
  function tap() {
    const { fx } = ctx; if (tapped || typeof fx?.smoke !== 'function') return;
    const real = fx.smoke; tapped = function (pos, radius, ...rest) {
      const made = real.call(this, pos, radius, ...rest); add(pos, { radius: Number(radius) || 0, seconds: made?.seconds, density: typeof made?.density === 'function' ? (x, y, z) => made.density(x, y, z) : null }); return made;
    };
    try { fx.smoke = tapped; } catch { tapped = null; }
  }
  tap(); ctx.events?.on('mode:start', tap); ctx.events?.on('ui:start', tap);

  return {
    clouds, stats, add, depth, hides, blind, carries: pouch,
    get count() { return clouds.length; },
    /** fn(x, z, radius, strength 0..1, byEnemy) for every cloud, without allocating. */
    each(fn) { for (const c of clouds) fn(c.pos.x, c.pos.z, sizeOf(c), strength(c), c.source === 'enemy'); },
    update() {
      for (let i = clouds.length - 1; i >= 0; i--) if (ai.time > clouds[i].until) clouds.splice(i, 1);
      if (ai.time < tickAt) return; tickAt = ai.time + TICK;
      if (!ai.target.alive || !ai.enemies.length) return;
      for (const c of clouds) if (ai.time - c.from > 0.5 && c.until - ai.time > 2) { if (c.source === 'enemy') advance(c); else answer(c); }
      consider();
    },
    clear() { clouds.length = 0; hardSince = -1; nextThrow = ai.time + 8; },
  };
}
