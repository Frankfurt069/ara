// Moves the bodies: follows paths, keeps distance, turns, notices when stuck.
import * as THREE from 'three';
import { flatDistance, wrapAngle, yawTo } from './geometry.js';

export function createLocomotion(ai) {
  const { tuning } = ai, wish = new THREE.Vector3(), offset = new THREE.Vector3();

  /** Starts walking. enemy.move.status: idle | pending | moving | arrived | blocked. */
  function goTo(enemy, dest, speed) {
    const m = enemy.move;
    m.speed = speed;
    if ((m.status === 'moving' || m.status === 'pending') && m.dest.distanceToSquared(dest) < 0.25) return;
    m.dest.copy(dest); m.stuckTime = 0; m.repaths = 0;
    // A short free step needs no search.
    if (flatDistance(enemy.pos, dest) < 2.5 && ai.nav.walkable(enemy.pos, dest)) { m.path = [m.dest]; m.index = 0; m.status = 'moving'; return; }
    m.status = 'pending'; ask(enemy);
  }
  function ask(enemy) {
    const m = enemy.move;
    ai.nav.request(enemy, m.dest, (path) => { m.path = path; m.index = 0; m.stuckTime = 0; m.status = path.length ? 'moving' : flatDistance(enemy.pos, m.dest) < 1 ? 'arrived' : 'blocked'; });
  }
  function stop(enemy) { const m = enemy.move; m.status = 'idle'; m.path = null; ai.nav.cancel(enemy); }

  function steer(enemy, dt) {
    const m = enemy.move;
    wish.set(0, 0, 0);
    if (m.status !== 'moving') return;
    let point = m.path[m.index], d = flatDistance(enemy.pos, point);
    const last = m.index === m.path.length - 1;
    if (d < (last ? 0.22 : 0.55)) {
      if (last) { m.status = 'arrived'; m.path = null; return; }
      point = m.path[++m.index]; d = flatDistance(enemy.pos, point);
    }
    const speed = m.index === m.path.length - 1 ? Math.min(m.speed, 0.7 + d * 3.2) : m.speed;
    wish.set(point.x - enemy.pos.x, 0, point.z - enemy.pos.z).multiplyScalar(speed / Math.max(d, 1e-4));
    // Stuck: too slow for most of a second. Search again twice, then give up so the state can choose something else.
    m.stuckTime = Math.hypot(enemy.vel.x, enemy.vel.z) < speed * 0.25 ? m.stuckTime + dt : Math.max(0, m.stuckTime - dt * 2);
    if (m.stuckTime > 0.8) { m.stuckTime = 0; if (++m.repaths > 2) { m.status = 'blocked'; m.path = null; } else { m.status = 'pending'; ask(enemy); } }
  }

  function separate(enemy) {
    for (const other of ai.enemies) if (other !== enemy) push(enemy, other.pos, 0.95, 2.6);
    if (ai.target.alive) push(enemy, ai.target.pos, 0.9, 3.5);
    if (ai.side === 'own' && ai.sides?.player.alive) push(enemy, ai.sides.player.pos, 1.1, 4); // makes room for the player
  }
  function push(enemy, from, range, strength) {
    offset.set(enemy.pos.x - from.x, 0, enemy.pos.z - from.z);
    const d = offset.length();
    if (d >= range || Math.abs(enemy.pos.y - from.y) > 1.8) return;
    if (d < 0.01) offset.set(Math.cos(enemy.id), 0, Math.sin(enemy.id)); else offset.multiplyScalar(1 / d);
    wish.addScaledVector(offset, (1 - d / range) * strength);
  }

  function turn(enemy, dt) {
    const speed = Math.hypot(enemy.vel.x, enemy.vel.z);
    let yaw = enemy.yaw;
    if (enemy.look.active && !(speed > 4.2 && !enemy.look.force)) yaw = yawTo(enemy.pos, enemy.look.point);
    else if (speed > 0.35) yaw = Math.atan2(-enemy.vel.x, -enemy.vel.z);
    else if (enemy.look.yaw !== null) yaw = enemy.look.yaw;
    const diff = wrapAngle(yaw - enemy.yaw), step = tuning.turnRate * dt;
    // Fast for large turns, soft at the end.
    enemy.yaw = wrapAngle(enemy.yaw + THREE.MathUtils.clamp(diff * Math.min(1, dt * 12), -step, step));
    enemy.facingError = Math.abs(wrapAngle(yaw - enemy.yaw));
    let pitch = 0;
    if (enemy.look.active) { const e = enemy.eye, p = enemy.look.point; pitch = Math.atan2(p.y - e.y, Math.max(0.3, flatDistance(e, p))); }
    enemy.aimPitch = THREE.MathUtils.damp(enemy.aimPitch, THREE.MathUtils.clamp(pitch, -1.1, 1.1), 12, dt);
  }

  return {
    goTo, stop,
    update(enemy, dt) {
      steer(enemy, dt); separate(enemy);
      const { vel, pos } = enemy, k = Math.min(1, (tuning.acceleration * dt) / Math.max(0.01, Math.hypot(wish.x - vel.x, wish.z - vel.z)));
      vel.x += (wish.x - vel.x) * k; vel.z += (wish.z - vel.z) * k;
      enemy.height = THREE.MathUtils.damp(enemy.height, enemy.crouched ? tuning.crouchHeight : tuning.standHeight, 11, dt);
      if (vel.x * vel.x + vel.z * vel.z > 1e-4 || !enemy.grounded) {
        vel.y = Math.max(-20, vel.y - 15.5 * dt);
        const world = ai.ctx.world;
        if (world?.capsuleMove) { const r = world.capsuleMove(pos, vel, dt, enemy.capsule); if (r?.pos && r.pos !== pos) pos.copy(r.pos); if (r?.vel && r.vel !== vel) vel.copy(r.vel); enemy.grounded = !!r?.grounded; }
        else { pos.x += vel.x * dt; pos.z += vel.z * dt; vel.y = 0; enemy.grounded = true; }
        if (enemy.grounded && vel.y < 0) vel.y = Math.max(vel.y, -2);
      }
      turn(enemy, dt); enemy.updateEye();
    },
  };
}
