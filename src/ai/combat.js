// How soldiers shoot: reaction time, bursts, aim error, recoil, reload, difficulty tiers. Interface in hooks.js, numbers in combat/tuning.js.
//
// The aim of a soldier is a place that moves, not a dice roll per round, so bursts look and sound like bursts:
//   walk-in   a new contact starts beside the target and closes in; the first rounds are a warning that can be heard
//   lag       the eye follows the target with a delay; changing direction, jumping or sliding beats it, running straight does not
//   recoil    climbs during a burst and comes back in the pause
//   scatter   what is left: distance, own movement, suppression, stance
// On top of that everybody shoots worse while the player already takes a lot of damage (pressure), most of all when he keeps moving.
//
// Added to enemy.gun for the other files: raised 0..1 (weapon up), reloadProgress 0..1, reaction (the last one, seconds), skill (about 1, higher = worse).
import * as THREE from 'three';
import { wrapAngle, yawTo } from './geometry.js';
import { TIERS, DEFAULT_TIER, HANDLING, FIRE } from './combat/tuning.js';

const { clamp, lerp } = THREE.MathUtils, WEAPON_DOWN = new Set(['grenade', 'evade', 'stagger']), MAX_ROUNDS = 3;

export function create(ai) {
  const { target } = ai, right = new THREE.Vector3(), up = new THREE.Vector3();
  let pressure = 0, agility = 0, frame = -1, graceUntil = -Infinity;

  const tier = () => TIERS[ai.difficultyName] ?? TIERS[DEFAULT_TIER];
  const between = ([a, b]) => a + ai.random() * (b - a);
  /** Bell curve without tails: -2.4..2.4, standard deviation 1. */
  const bell = () => (ai.random() + ai.random() + ai.random() - 1.5) * 2;

  ai.ctx.events?.on?.('player:respawn', () => {
    pressure = 0; graceUntil = ai.time + FIRE.respawnGrace;
    for (const { gun } of ai.enemies) { gun.lastSees = -Infinity; gun.walk = 1; gun.lag?.set(0, 0, 0); gun.seen?.set(0, 0, 0); }
  });

  /** Once per frame for everybody. */
  function shared() {
    if (frame === ai.time) return;
    frame = ai.time;
    // Average over about 1.5 s, in damage per second.
    pressure *= Math.exp(-ai.dt / 1.5);
    // How much the player has moved lately: 0 = stands, 1 = keeps moving at walking pace.
    if (!target.who) agility += (Math.min(1, Math.hypot(target.vel.x, target.vel.z) / 3.5) - agility) * (1 - Math.exp(-ai.dt / 0.8));
  }

  /** Is the soldier outside the player's view? */
  function behind(enemy) {
    const yaw = target.who ? NaN : ai.ctx.player?.yaw; // this rule is a favour to the player
    return Number.isFinite(yaw) && Math.abs(wrapAngle(yawTo(target.pos, enemy.pos) - yaw)) > 0.95;
  }

  function sighting(enemy) {
    const { gun, mind } = enemy, t = tier(), d = enemy.eye.distanceTo(target.chest);
    const fresh = Math.exp(-(ai.time - gun.lastSees) / 2.5); // 1 = was here a moment ago, 0 = never seen
    const off = Math.abs(wrapAngle(yawTo(enemy.pos, target.pos) - enemy.yaw));
    let time = between(t.reaction) * lerp(1, 0.5, fresh);
    time *= 1 + clamp((d - 20) / 60, 0, 0.4) + Math.min(0.4, off * 0.3) + mind.suppression * 0.4;
    if (behind(enemy)) time *= FIRE.behind;
    gun.reaction = Math.max(t.floor, time);
    gun.readyAt = Math.max(gun.readyAt, ai.time + gun.reaction); gun.settleAt = ai.time + gun.reaction * 0.8; gun.burstLeft = 0;
    gun.walk = Math.max(gun.walk, lerp(1, 0.4, fresh)); gun.walkAngle = pickSide(gun, fresh);
    gun.seen.copy(target.vel).multiplyScalar(0.3); gun.lag.set(0, 0, 0);
  }

  /** Mostly beside the target, slightly low: the wall or the ground next to the player takes it. */
  function pickSide(gun, fresh) {
    const side = fresh > 0.5 ? Math.sign(Math.cos(gun.walkAngle)) || 1 : ai.random() < 0.5 ? -1 : 1, tilt = (ai.random() - 0.65) * 0.7;
    return side > 0 ? tilt : Math.PI - tilt;
  }

  function track(gun, sees, dt) {
    const { seen, lag } = gun, t = tier();
    if (!sees) { lag.multiplyScalar(Math.exp(-dt * 3)); return; }
    seen.lerp(target.vel, 1 - Math.exp(-dt / t.follow));
    lag.addScaledVector(seen, dt).addScaledVector(target.vel, -dt).multiplyScalar(Math.exp(-dt / (t.follow * 2.2))).clampLength(0, FIRE.maxLag);
  }

  function reloading(enemy, dt) {
    const { gun, kit } = enemy;
    gun.reloadLeft -= dt;
    if (gun.shellTime > 0) {
      // One shell after the other. With two in the tube he stops when the target stands in front of him.
      while (gun.reloading && gun.reloadLeft <= 0) {
        gun.ammo = Math.min(kit.magazine, gun.ammo + 1); gun.reloadLeft += gun.shellTime;
        if (gun.ammo >= kit.magazine || (gun.ammo >= 2 && enemy.mind.sees && enemy.eye.distanceTo(target.chest) < kit.far)) gun.reloading = false;
      }
      gun.reloadProgress = gun.ammo / kit.magazine;
    } else {
      gun.reloadProgress = clamp(1 - gun.reloadLeft / gun.reloadTime, 0, 1);
      if (gun.reloadLeft <= 0) { gun.reloading = false; gun.ammo = kit.magazine; }
    }
    if (!gun.reloading) { gun.burstLeft = 0; gun.reloadLeft = 0; gun.cooldown = 0; }
  }

  function startBurst(enemy, d) {
    const { gun, kit, mind } = enemy, h = HANDLING[enemy.weapon] ?? HANDLING.falk7;
    gun.tapping = mind.sees && d > h.tap;
    if (gun.tapping) gun.burstLeft = ai.random() < 0.65 ? 1 : 2;
    else {
      const range = mind.sees ? lerp(1.9, 0.75, clamp((d - kit.near) / Math.max(1, kit.far - kit.near), 0, 1)) : 1.35;
      gun.burstLeft = Math.max(1, Math.round(between(kit.burst) * range));
    }
    gun.cooldown = 0; // nothing owed from the time before
  }

  function pauseAfter(enemy, d) {
    const { gun, kit, mind } = enemy, close = clamp((d - kit.near) / Math.max(1, kit.far - kit.near), 0, 1.4);
    const time = gun.tapping ? 0.42 + ai.random() * 0.4 : between(kit.pause) * lerp(0.6, 1.1, close);
    return time * tier().pause * (1 + mind.suppression * 0.8);
  }

  return {
    init(enemy) {
      Object.assign(enemy.gun, {
        ammo: enemy.kit.magazine, reloading: false, reloadLeft: 0, reloadTime: 1, reloadProgress: 1, shellTime: 0,
        readyAt: 0, settleAt: 0, reaction: 0, sees: false, lastSees: -Infinity, cooldown: 0, burstLeft: 0, tapping: false,
        raised: 0, skill: 0.88 + ai.random() * 0.24, walk: 1, walkAngle: 0, climb: 0, drift: 0,
        seen: new THREE.Vector3(), lag: new THREE.Vector3(), // velocity as the soldier believes it to be; metres the aim is behind
        lastHealth: enemy.health,
      });
      enemy.gun.walkAngle = pickSide(enemy.gun, 0);
    },

    update(enemy, dt) {
      shared();
      const { gun, mind } = enemy, h = HANDLING[enemy.weapon] ?? HANDLING.falk7, t = tier();
      gun.cooldown = Math.max(-dt, gun.cooldown - dt);
      const back = Math.exp(-dt * h.steady); gun.climb *= back; gun.drift *= back;

      const speed = Math.hypot(enemy.vel.x, enemy.vel.z), hold = mind.alert === 'combat' && speed < FIRE.runSpeed && !gun.reloading && !WEAPON_DOWN.has(enemy.state);
      gun.raised = clamp(gun.raised + (hold ? dt / h.raise : -dt / 0.16), 0, 1);

      if (enemy.health < gun.lastHealth) {
        const jolt = clamp((gun.lastHealth - enemy.health) / 30, 0.3, 1.5);
        gun.climb += FIRE.flinch * jolt; gun.drift += FIRE.flinch * jolt * (ai.random() - 0.5) * 2;
        gun.burstLeft = 0; gun.readyAt = Math.max(gun.readyAt, ai.time + FIRE.flinchTime * jolt);
      }
      gun.lastHealth = enemy.health;

      if (mind.sees) {
        if (!gun.sees && ai.time - gun.lastSees > 0.25) sighting(enemy);
        if (ai.time > gun.settleAt) gun.walk *= Math.exp(-dt / (t.settle * (1 + mind.suppression)));
        gun.lastSees = ai.time;
      } else gun.walk = Math.min(1, gun.walk + dt * 0.12);
      gun.sees = mind.sees;
      track(gun, mind.sees, dt);
      if (gun.reloading) reloading(enemy, dt);
    },

    trigger(enemy, dt, point) {
      const { gun, kit } = enemy, h = HANDLING[enemy.weapon] ?? HANDLING.falk7, d = enemy.eye.distanceTo(point);
      if (gun.reloading || gun.ammo <= 0 || gun.raised < 1 || ai.time < gun.readyAt || gun.cooldown > 0 || d > h.reach) return 0;
      if (gun.burstLeft <= 0) startBurst(enemy, d);
      const interval = gun.tapping ? 0.24 : 60 / kit.rpm, most = Math.min(MAX_ROUNDS, gun.burstLeft, gun.ammo);
      let rounds = 0;
      while (rounds < most && gun.cooldown <= 1e-6) { rounds++; gun.cooldown += interval; }
      gun.burstLeft -= rounds;
      if (gun.burstLeft <= 0) gun.readyAt = ai.time + pauseAfter(enemy, d);
      return rounds;
    },

    aim(enemy, point, out) {
      const { gun, kit, mind, eye } = enemy, t = tier(), h = HANDLING[enemy.weapon] ?? HANDLING.falk7;
      out.subVectors(point, eye);
      if (mind.sees) out.add(gun.lag);
      const d = Math.max(0.5, out.length()); out.multiplyScalar(1 / d);
      right.set(-out.z, 0, out.x); if (right.lengthSq() < 1e-6) right.set(1, 0, 0); right.normalize(); up.crossVectors(right, out);

      const speed = Math.hypot(enemy.vel.x, enemy.vel.z);
      let factor = gun.skill * (1 + Math.min(1.3, speed / 4) * FIRE.moving + mind.suppression * FIRE.suppression);
      if (enemy.crouched && speed < 0.5) factor *= FIRE.crouch;
      if (behind(enemy)) factor *= FIRE.behind;
      if (!target.who) factor *= 1 + Math.max(0, pressure / t.pressure - 1) * lerp(FIRE.mercy[0], FIRE.mercy[1], agility);
      const across = Math.abs(target.vel.x * right.x + target.vel.z * right.z);
      const scatter = (t.error * kit.spread + (mind.sees ? across * FIRE.lateral + t.grip : FIRE.blind) / d) * factor;

      const walk = mind.sees ? Math.min(FIRE.maxWalkIn / d, t.walkIn * kit.spread) * Math.max(gun.walk, ai.time < graceUntil && !target.who ? 1 : 0) : 0;
      const sway = t.error * 0.35;
      const x = Math.cos(gun.walkAngle) * walk + gun.drift + Math.sin(ai.time * 1.7 + enemy.id * 2.4) * sway + bell() * scatter;
      const y = Math.sin(gun.walkAngle) * walk + gun.climb + Math.sin(ai.time * 2.3 + enemy.id) * sway * 0.5 + bell() * scatter * 0.6;
      gun.climb += h.climb * (0.7 + ai.random() * 0.6); gun.drift += h.drift * (ai.random() - 0.5) * 2;
      return out.addScaledVector(right, x).addScaledVector(up, y).normalize();
    },

    damage(enemy, distance, part) {
      const [near, far, low] = enemy.kit.falloff, k = clamp((distance - near) / (far - near), 0, 1);
      const amount = enemy.kit.damage * (1 + (low - 1) * k) * tier().damage * (part === 'head' ? FIRE.head : 1);
      if (!target.who) pressure += amount / 1.5; // asked once for every round that hits
      return amount;
    },

    reload(enemy) {
      const { gun, kit } = enemy, h = HANDLING[enemy.weapon] ?? HANDLING.falk7;
      if (gun.reloading) return;
      const time = kit.reload * tier().reload * (0.94 + ai.random() * 0.12) * (1 + enemy.mind.suppression * 0.2);
      gun.reloading = true; gun.burstLeft = 0; gun.reloadProgress = 0;
      if (h.shells) { gun.shellTime = Math.max(0.2, (time - h.shells) / kit.magazine); gun.reloadLeft = h.shells + gun.shellTime; } else gun.reloadLeft = time * (gun.ammo > 0 ? 0.84 : 1); // no bolt to pull with a round in the chamber
      gun.reloadTime = gun.reloadLeft;
    },

    // Beyond the interface, reachable as ai.hooks.combat.special:
    /** Damage per second the player takes from rounds right now, smoothed. */
    pressure: () => pressure,
  };
}
