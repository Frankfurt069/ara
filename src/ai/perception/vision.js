// Eyes: is the target visible, how much of it, and how quickly does that draw attention.
import * as THREE from 'three';
import { wrapAngle, yawTo } from '../geometry.js';
import { SIGHT, table } from './tuning.js';

const BLOCKED = 0, CLEAR = 1, PANE = 2;

export function createVision(ai) {
  const { ctx, target } = ai, dir = new THREE.Vector3(), from = new THREE.Vector3(), point = new THREE.Vector3(), low = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  const smokes = [], result = { shot: false, exposure: 0, distance: 0, quality: 0, rate: 0 };
  let light = 1, lightAt = -Infinity, flashAt = -Infinity;

  ctx.events?.on('weapon:fire', (e) => { if (!e?.suppressed) flashAt = ai.time; });
  ctx.events?.on('smoke', (e) => { if (e?.pos) addSmoke(e.pos, e.radius, e.seconds); });
  function addSmoke(pos, radius = 5, seconds = SIGHT.smokeTime) { smokes.push({ pos: new THREE.Vector3().copy(pos), radius, from: ai.time, until: ai.time + seconds }); }

  /** Metres of smoke between a and b. */
  function smokeBetween(a, b) {
    let depth = 0;
    for (const s of smokes) {
      const r = s.radius * Math.min(1, 0.25 + (ai.time - s.from) / 1.5) * Math.min(1, (s.until - ai.time) / 3);
      dir.subVectors(b, a); const length = dir.length(); if (length < 0.01) continue; dir.multiplyScalar(1 / length);
      low.subVectors(a, s.pos); const m = low.dot(dir), h = m * m - (low.lengthSq() - r * r);
      if (h > 0) depth += Math.max(0, Math.min(length, -m + Math.sqrt(h)) - Math.max(0, -m - Math.sqrt(h)));
    }
    return depth;
  }

  /** Sight goes through up to three panes of glass, rounds do not. */
  function line(a, b) {
    if (smokes.length && smokeBetween(a, b) > SIGHT.smokeDepth) return BLOCKED;
    if (!ctx.world?.raycast) return CLEAR;
    dir.subVectors(b, a); let left = dir.length() - 0.05; if (left <= 0) return CLEAR;
    dir.normalize(); from.copy(a);
    for (let panes = 0; panes < 7; panes++) {
      const hit = ctx.world.raycast(from, dir, left);
      if (!hit) return panes ? PANE : CLEAR;
      if (hit.surface !== 'glass') return BLOCKED;
      left -= hit.distance + 0.02; if (left <= 0) return PANE;
      from.addScaledVector(dir, hit.distance + 0.02); // a pane has two faces
    }
    return BLOCKED;
  }

  /** Once per frame for everybody: old smoke, and how well lit the target stands. */
  function refresh(now = false) {
    for (let i = smokes.length - 1; i >= 0; i--) if (ai.time > smokes[i].until) smokes.splice(i, 1);
    if (!now && ai.time - lightAt < 0.25 && ai.time >= lightAt) return;
    lightAt = ai.time; light = 1;
    const { world } = ctx;
    if (!target.alive || !world?.raycast || !world.sunDir) return;
    if (world.raycast(target.chest, world.sunDir, 60)) light = world.raycast(target.eye, UP, 14) ? 0.62 : 0.82;
  }

  function look(enemy) {
    const { eye, mind } = enemy, d = eye.distanceTo(target.eye);
    if (d > SIGHT.range) return null;
    const near = d < SIGHT.near, angle = Math.abs(wrapAngle(yawTo(enemy.pos, target.pos) - enemy.yaw)) / SIGHT.widen[mind.alert];
    const tilt = Math.abs(Math.asin(THREE.MathUtils.clamp((target.chest.y - eye.y) / d, -1, 1)) - enemy.aimPitch) / SIGHT.widen[mind.alert];
    const focus = table(SIGHT.cone, angle) * (d < 5 ? 1 : table(SIGHT.tilt, tilt));
    if (focus <= 0 && !near) return null;

    const head = line(eye, target.eye), chest = line(eye, target.chest);
    let exposure = head && chest ? 1 : head ? 0.3 : chest ? 0.55 : 0;
    if (exposure === 1) {
      if (mind.alert !== 'combat' && !line(eye, point.set(target.pos.x, target.pos.y + target.height * 0.35, target.pos.z))) exposure = 0.8;
    } else {
      // Shoulders and hip count when the middle is hidden.
      const { pos, height } = target, side = 0.23 / Math.max(0.1, Math.hypot(pos.x - eye.x, pos.z - eye.z)), sx = -(pos.z - eye.z) * side, sz = (pos.x - eye.x) * side;
      if (line(eye, point.set(pos.x + sx, pos.y + height * 0.72, pos.z + sz))) exposure += 0.14;
      if (line(eye, point.set(pos.x - sx, pos.y + height * 0.72, pos.z - sz))) exposure += 0.14;
      if (line(eye, point.set(pos.x, pos.y + height * 0.35, pos.z))) exposure += 0.17;
      if (!exposure) return null;
    }

    const speed = Math.hypot(target.vel.x, target.vel.z), edge = 1 - focus, still = 0.75 - edge * 0.45, moving = THREE.MathUtils.clamp(speed / 4.6, 0, 1.5);
    const movement = still + (1 + edge * 0.35 - still) * Math.min(1, moving) + Math.max(0, moving - 1) * 0.5;
    const flash = ai.time - flashAt < 0.35, size = (target.height / 1.8) ** 1.2;
    let quality = focus * Math.min(1, exposure) * size * movement * (flash ? 2 : d < 6 ? 1 : light);
    if (near) quality = Math.max(quality, target.height < 1.4 && speed < 1.2 ? 0.1 : 0.4);
    result.shot = head === CLEAR || chest === CLEAR; result.exposure = Math.min(1, exposure); result.distance = d; result.quality = quality;
    result.rate = (ai.difficulty.notice * quality) / (SIGHT.noticeBase + (d / SIGHT.noticeScale) ** SIGHT.noticePower * 1.15);
    return result;
  }

  /** Can the soldier see that nobody stands or crouches at this place? */
  function empty(enemy, feet) {
    const d = enemy.pos.distanceTo(feet);
    if (d > 24 || (d > 1.5 && Math.abs(wrapAngle(yawTo(enemy.pos, feet) - enemy.yaw)) > 0.8)) return false;
    return line(enemy.eye, point.set(feet.x, feet.y + 0.45, feet.z)) !== BLOCKED && line(enemy.eye, point.set(feet.x, feet.y + 1.15, feet.z)) !== BLOCKED;
  }

  /** Is a place in view, without caring for details? */
  function inView(enemy, pos, height, range) {
    const d = enemy.pos.distanceTo(pos);
    if (d > range || (d > 3 && Math.abs(wrapAngle(yawTo(enemy.pos, pos) - enemy.yaw)) > 1.15)) return false;
    return line(enemy.eye, point.set(pos.x, pos.y + height, pos.z)) !== BLOCKED;
  }

  return { refresh, look, empty, inView, line, addSmoke, BLOCKED };
}
