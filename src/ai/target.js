// What the enemies fight: the player, read fresh every frame. Works without a player (then never alive).
// In a team fight (sides.js) refresh(soldier) points it at the opponent of the soldier whose turn it is; `who` is that opponent, null = the player.
import * as THREE from 'three';
import { rayCapsule, raySphere } from './geometry.js';

export function createTarget(ctx) {
  const low = new THREE.Vector3(), high = new THREE.Vector3(), head = new THREE.Vector3();
  const target = {
    pos: new THREE.Vector3(), vel: new THREE.Vector3(), eye: new THREE.Vector3(), chest: new THREE.Vector3(), height: 1.8, alive: false, who: null, fallback: null,
    refresh(who = null) {
      if (!who && target.fallback) who = target.fallback(); // comrades never fight the player
      const p = who ?? (target.fallback ? null : ctx.player); target.who = who;
      if (!p?.pos) { target.alive = false; return; }
      target.pos.copy(p.pos); if (p.vel) target.vel.copy(p.vel);
      target.height = p.height ?? 1.8; target.alive = p.alive !== false;
      // The eye is derived from the height, so head bob and recoil never change what an enemy can see.
      target.eye.set(p.pos.x, p.pos.y + target.height - 0.14, p.pos.z);
      target.chest.set(p.pos.x, p.pos.y + target.height * 0.68, p.pos.z);
    },
    /** Distance to the player's body along a ray, or -1; target.hitPart says which part. */
    hitPart: 'torso',
    raycast(origin, dir) {
      if (!target.alive) return -1;
      const r = 0.27, { pos, height } = target;
      head.set(pos.x, pos.y + height - 0.14, pos.z);
      low.set(pos.x, pos.y + r, pos.z); high.set(pos.x, pos.y + Math.max(r, height - 0.28 - r), pos.z);
      const th = raySphere(origin, dir, head, 0.14), tb = rayCapsule(origin, dir, low, high, r);
      target.hitPart = th >= 0 && (tb < 0 || th < tb) ? 'head' : 'torso';
      return target.hitPart === 'head' ? th : tb;
    },
  };
  return target;
}
