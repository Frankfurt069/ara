// The visible soldier. Uses ctx.characters when it is there; otherwise a plain stand-in, so that the AI can be tested alone.
import * as THREE from 'three';
import { rayCapsule, raySphere } from './geometry.js';
import { dress } from './dress.js';

const low = new THREE.Vector3(), high = new THREE.Vector3(), c1 = new THREE.Vector3(), shared = {};

export function createBody(ai, enemy, options) {
  const { ctx } = ai, motion = { speed: 0, strafe: 0, crouch: false, aimPitch: 0, firing: false, aiming: false, reloading: false, ready: 1, lean: 0 };
  const body = {
    character: null, root: null,
    attach(character) {
      if (!character) return;
      if (body.gone) { character.dispose?.(); return; }
      body.removeStandIn(); body.character = character; body.root = character.root ?? null;
      if (body.root && !body.root.parent) ctx.scene?.add(body.root);
      if (ai.sides) attempt(() => { body.undress = dress(body.root, enemy.team); });
      body.sync(0);
    },
    removeStandIn() { if (body.standIn) { body.standIn.parent?.remove(body.standIn); body.standIn = null; } },
    sync(dt) {
      const root = body.root ?? body.standIn;
      if (!root) return;
      const { vel, yaw } = enemy, s = Math.sin(yaw), c = Math.cos(yaw);
      root.position.copy(enemy.pos); root.rotation.y = yaw + (body.character?.yawOffset ?? 0);
      if (!body.character) { root.scale.y = enemy.height / 1.8; return; }
      motion.speed = -vel.x * s - vel.z * c; motion.strafe = vel.x * c - vel.z * s;
      motion.crouch = enemy.crouched; motion.aimPitch = enemy.aimPitch; motion.firing = enemy.gun.firing;
      motion.aiming = enemy.mind.alert === 'combat'; motion.reloading = enemy.gun.reloading;
      // Weapon up as soon as something is wrong, carried low on a quiet round. Leans out while firing round the side of a cover.
      motion.ready = motion.aiming || motion.firing || enemy.mind.alert !== 'calm' ? 1 : 0;
      motion.lean = enemy.state === 'cover' && enemy.memo.phase === 'peek' ? (enemy.cover?.side === 'left' ? -1 : enemy.cover?.side === 'right' ? 1 : 0) : 0;
      try { body.character.setMotion?.(motion); if (!ctx.characters?.update) body.character.update?.(dt); } catch (error) { warn(error); }
    },
    play(name, info) { attempt(() => body.character?.play?.(name, info)); },
    /** Muzzle position: from the character if it knows, else estimated from the pose. */
    muzzle(out) {
      const m = body.character?.muzzle ?? body.character?.nodes?.muzzle;
      if (typeof m === 'function') { try { return body.character.muzzle(out); } catch (error) { warn(error); } }
      if (m?.getWorldPosition) return m.getWorldPosition(out);
      const s = Math.sin(enemy.yaw), c = Math.cos(enemy.yaw);
      return out.set(enemy.eye.x - s * 0.62 + c * 0.12, enemy.eye.y - 0.14 + Math.sin(enemy.aimPitch) * 0.62, enemy.eye.z - c * 0.62 - s * 0.12);
    },
    /** -> { part, point, normal, distance } or null */
    hitTest(origin, dir, maxDist) {
      if (typeof body.character?.hitTest === 'function') {
        try { return body.character.hitTest(origin, dir, maxDist); } catch (error) { warn(error); }
      }
      return capsuleHit(enemy, origin, dir, maxDist);
    },
    die(dir) {
      if (body.character) attempt(() => (body.character.die ? body.character.die(dir) : body.character.play?.('die')));
      else if (body.standIn) { body.standIn.rotation.set(-Math.PI / 2, enemy.yaw, 0, 'YXZ'); body.standIn.position.y += 0.25; }
    },
    dispose() {
      body.gone = true; body.removeStandIn();
      if (body.undress) { attempt(body.undress); body.undress = null; }
      if (body.character) { attempt(() => body.character.dispose?.()); body.root?.parent?.remove(body.root); }
      body.character = body.root = null;
    },
  };
  function attempt(fn) { try { fn(); } catch (error) { warn(error); } }
  function warn(error) { if (!ai.bodyWarned) { ai.bodyWarned = true; console.error('[ai body]', error); } }

  let made = null;
  if (ctx.characters?.spawn) attempt(() => { made = ctx.characters.spawn({ variant: options.variant ?? enemy.id % 4, weapon: enemy.weapon, kit: enemy.kitName, position: enemy.pos, yaw: enemy.yaw }); });
  if (typeof made?.then === 'function') { showStandIn(); made.then(body.attach, warn); } else if (made) body.attach(made); else showStandIn();
  function showStandIn() { if (ctx.scene) { body.standIn = makeStandIn(); ctx.scene.add(body.standIn); body.sync(0); } }
  return body;
}

export function capsuleHit(enemy, origin, dir, maxDist = 200) {
  const { pos, height } = enemy;
  let best = -1, part = '';
  const consider = (t, name) => { if (t >= 0 && t <= maxDist && (best < 0 || t < best)) { best = t; part = name; } };
  consider(raySphere(origin, dir, c1.set(pos.x, pos.y + height - 0.13, pos.z), 0.13), 'head');
  consider(rayCapsule(origin, dir, low.set(pos.x, pos.y + height * 0.52, pos.z), high.set(pos.x, pos.y + height - 0.46, pos.z), 0.24), 'torso');
  consider(rayCapsule(origin, dir, low.set(pos.x, pos.y + 0.12, pos.z), high.set(pos.x, pos.y + height * 0.45, pos.z), 0.17), 'limb');
  if (best < 0) return null;
  const point = new THREE.Vector3().copy(origin).addScaledVector(dir, best), normal = new THREE.Vector3(point.x - pos.x, 0, point.z - pos.z);
  if (normal.lengthSq() < 1e-6) normal.copy(dir).negate();
  return { part, point, normal: normal.normalize(), distance: best };
}

function makeStandIn() {
  shared.cloth ??= new THREE.MeshStandardMaterial({ color: 0x3c4038, roughness: 0.92 });
  shared.metal ??= new THREE.MeshStandardMaterial({ color: 0x17191a, roughness: 0.5, metalness: 0.7 });
  shared.parts ??= [
    [new THREE.CapsuleGeometry(0.115, 0.08, 8, 24).translate(0, 1.66, 0), 'cloth'], [new THREE.CapsuleGeometry(0.21, 0.36, 8, 28).translate(0, 1.16, 0), 'cloth'],
    [new THREE.CapsuleGeometry(0.095, 0.66, 6, 20).translate(-0.12, 0.43, 0), 'cloth'], [new THREE.CapsuleGeometry(0.095, 0.66, 6, 20).translate(0.12, 0.43, 0), 'cloth'],
    [new THREE.CapsuleGeometry(0.03, 0.7, 4, 16).rotateX(Math.PI / 2).translate(0.13, 1.42, -0.38), 'metal'],
  ];
  const group = new THREE.Group();
  group.name = 'ai-stand-in';
  for (const [geometry, material] of shared.parts) { const mesh = new THREE.Mesh(geometry, shared[material]); mesh.castShadow = mesh.receiveShadow = true; group.add(mesh); }
  return group;
}
