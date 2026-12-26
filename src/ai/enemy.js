// One soldier: data plus taking damage. Behaviour is in states/, movement in locomotion.js.
import * as THREE from 'three';
import { KITS } from './config.js';
import { createBody } from './body.js';
import { yawTo } from './geometry.js';

let nextId = 1;

export class Enemy {
  constructor(ai, spawn, options = {}) {
    const t = ai.tuning, pos = spawn?.pos ?? spawn ?? new THREE.Vector3();
    this.ai = ai; this.id = nextId++; this.name = options.name ?? null; this.team = ai.side; this.foe = null; // team, foe: only of use in a team fight
    this.kitName = KITS[options.kit] ? options.kit : 'rifle'; this.kit = KITS[this.kitName]; this.weapon = this.kit.weapon;
    this.maxHealth = this.health = options.health ?? this.kit.health; this.alive = true;
    this.pos = new THREE.Vector3().copy(pos); this.vel = new THREE.Vector3(); this.eye = new THREE.Vector3();
    this.home = this.pos.clone(); this.patrol = options.patrol ?? null;
    this.yaw = spawn?.yaw ?? 0; this.aimPitch = 0; this.facingError = 0; this.crouched = false; this.height = t.standHeight; this.grounded = false;
    this.capsule = { radius: t.radius, height: t.standHeight };
    this.look = { active: false, force: false, point: new THREE.Vector3(), yaw: null };
    this.move = { status: 'idle', dest: new THREE.Vector3(), path: null, index: 0, speed: 0, stuckTime: 0, repaths: 0 };
    // What it knows. Written by the perception hook, read by the states.
    this.mind = {
      alert: 'calm', // calm | suspicious | combat
      awareness: 0, // 0..1
      sees: false, seenFor: 0, lastSeenAt: -Infinity, // lastSeenAt on ai.time
      known: false, lastKnown: new THREE.Vector3(), // where it believes the target's feet are
      noiseAt: -Infinity, noisePos: new THREE.Vector3(),
      suppression: 0, // 0..1, from near misses and hits; fades in core.js
      reachedLastKnown: false,
    };
    this.gun = { ammo: this.kit.magazine, reloading: false, lastShotAt: -Infinity, firing: false }; // the combat hook adds its own fields
    this.grenades = t.grenade.throws; this.cover = null; this.squad = {}; // free for the cover and squad hooks
    this.state = ''; this.stateTime = 0; this.memo = {}; // memo: scratch data of the current state
    this.nextThink = 0; this.thinkAt = 0; this.decideAt = 0; this.staggerReadyAt = 0;
    this.updateEye();
    this.body = createBody(ai, this, options);
  }
  get root() { return this.body.root; }
  get character() { return this.body.character; }

  updateEye() {
    const t = this.ai.tuning, k = (this.height - t.crouchHeight) / (t.standHeight - t.crouchHeight);
    this.eye.set(this.pos.x, this.pos.y + t.crouchEye + (t.standEye - t.crouchEye) * k, this.pos.z);
    this.capsule.height = this.height;
  }
  lookAt(point, force = false) { this.look.active = true; this.look.force = force; this.look.point.copy(point); }
  lookYaw(yaw) { this.look.active = false; this.look.yaw = yaw; }
  lookFree() { this.look.active = false; this.look.yaw = null; }

  /**
   * The one place where enemies lose health; also emits `hit` and `kill`, so the caller must not.
   * amount is final: the weapon has already applied distance and body part. info: { part, dir, point, weapon, source }.
   * source 'enemy' means friendly fire: no events for the player. by: the soldier of the other team who did it (sides.js). Returns { damage, killed }.
   */
  damage(amount, info = {}) {
    if (!this.alive || !(amount > 0) || this.ai.sides?.peace) return { damage: 0, killed: false };
    const { ai } = this, part = info.part ?? 'torso', damage = amount;
    this.health -= damage;
    const killed = this.health <= 0, by = info.by ?? null, byPlayer = !by && info.source !== 'enemy';
    if (byPlayer) ai.ctx.events?.emit('hit', { part, damage, killed, point: info.point ?? this.eye.clone(), enemy: this });
    if (killed) { this.health = 0; ai.kill(this, info); return { damage, killed }; }
    this.mind.suppression = Math.min(1, this.mind.suppression + 0.45);
    if (ai.sides && (by || byPlayer)) ai.sides.struck(this, by);
    const from = by ? by.pos : !byPlayer ? null : ai.sides ? ai.ctx.player?.pos : ai.target.alive ? ai.target.pos : null;
    if (from) { ai.hooks.perception.alert(this, from, 1); this.lookYaw(yawTo(this.pos, from)); }
    this.lastHit = info;
    if ((damage > 28 || part === 'head') && ai.time > this.staggerReadyAt && this.state !== 'grenade') { this.staggerReadyAt = ai.time + 2.2; ai.go(this, 'stagger', part); }
    else this.body.play('hit', info);
    return { damage, killed };
  }
}
