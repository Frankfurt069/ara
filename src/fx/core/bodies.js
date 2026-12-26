import * as THREE from 'three';
import { rnd } from './random.js';
// Small pooled rigid pieces: ejected shells, debris, splinters. One instanced mesh per kind; bounces use ctx.world.raycast.
const M = new THREE.Matrix4(), S = new THREE.Vector3(), DIR = new THREE.Vector3(), Q = new THREE.Quaternion(), AX = new THREE.Vector3();
export class Bodies {
  constructor(ctx, tier) { this.ctx = ctx; this.tier = tier; this.kinds = new Map(); }
  /** radius is the resting height of the centre. onBounce(point, speed, surface) is optional, for sounds. */
  register(name, geometry, material, { count = this.tier.bodies, radius = 0.006, bounce = 0.38, friction = 0.6, gravity = 9.81, castShadow = false, onBounce = null } = {}) {
    const mesh = new THREE.InstancedMesh(geometry, material, count); mesh.name = `fx-body:${name}`; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.frustumCulled = false; mesh.castShadow = castShadow; mesh.receiveShadow = true; mesh.count = 0; mesh.visible = false; this.ctx.scene.add(mesh);
    mesh.setMatrixAt(0, M.makeScale(0, 0, 0)); mesh.count = 1; mesh.visible = true;
    const items = Array.from({ length: count }, () => ({ on: false, rest: false, pos: new THREE.Vector3(), vel: new THREE.Vector3(), rot: new THREE.Quaternion(), axis: new THREE.Vector3(1, 0, 0), turn: 0, age: 0, life: 1, size: 1, hits: 0 }));
    this.kinds.set(name, { mesh, items, head: 0, live: 0, radius, bounce, friction, gravity, onBounce, cold: true }); const k = this.kinds.get(name), was = mesh.onAfterRender; mesh.onAfterRender = function (...a) { k.cold = false; was.apply(this, a); }; return name; // cold: stays in the picture as an empty piece until it has been drawn once, so that its shader is built before play
  }
  has(name) { return this.kinds.has(name); }
  spawn(name, pos, vel, { life = 6, size = 1, turn = 25 } = {}) {
    const k = this.kinds.get(name); if (!k) return; const b = k.items[k.head]; k.head = (k.head + 1) % k.items.length; if (!b.on) k.live++;
    b.on = true; b.rest = false; b.pos.copy(pos); b.vel.copy(vel); b.age = 0; b.life = life; b.size = size; b.hits = 0; b.turn = turn * (0.6 + rnd() * 0.8);
    b.axis.set(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize(); b.rot.setFromAxisAngle(b.axis, rnd() * 6.28);
  }
  update(dt) {
    for (const k of this.kinds.values()) {
      if (!k.live) { if (k.cold) { k.mesh.count = 1; k.mesh.visible = true; k.mesh.setMatrixAt(0, M.makeScale(0, 0, 0)); k.mesh.instanceMatrix.needsUpdate = true; } else k.mesh.visible = false; continue; } let top = 0;
      for (let i = 0; i < k.items.length; i++) {
        const b = k.items[i]; if (b.on && (b.age += dt) >= b.life) { b.on = false; k.live--; }
        if (!b.on) { k.mesh.setMatrixAt(i, M.makeScale(0, 0, 0)); continue; } top = i + 1; if (!b.rest) this.step(k, b, dt);
        k.mesh.setMatrixAt(i, M.compose(b.pos, b.rot, S.setScalar(b.size * Math.min(1, (b.life - b.age) * 2.5))));
      }
      k.mesh.count = top; k.mesh.visible = top > 0; k.mesh.instanceMatrix.needsUpdate = true;
    }
  }
  step(k, b, dt) {
    b.vel.y -= k.gravity * dt; const speed = b.vel.length(), move = speed * dt, r = k.radius * b.size; b.rot.premultiply(Q.setFromAxisAngle(b.axis, b.turn * dt)); if (move < 1e-6) return;
    DIR.copy(b.vel).divideScalar(speed); const h = this.ctx.world?.raycast?.(b.pos, DIR, move + r);
    if (!h) { b.pos.addScaledVector(b.vel, dt); if (b.pos.y < -20) b.age = b.life; return; }
    b.pos.copy(h.point).addScaledVector(h.normal, r); const into = b.vel.dot(h.normal); b.vel.addScaledVector(h.normal, -into * (1 + k.bounce)); AX.copy(h.normal).multiplyScalar(b.vel.dot(h.normal)); b.vel.sub(AX).multiplyScalar(k.friction).add(AX);
    b.turn *= 0.55; b.hits++; if (k.onBounce && b.hits < 4 && -into > 0.5) k.onBounce(h.point, -into, h.surface);
    if ((b.vel.length() < 0.25 && h.normal.y > 0.6) || b.hits > 12) { b.rest = true; AX.set(0, 0, 1).applyQuaternion(b.rot); AX.addScaledVector(h.normal, -AX.dot(h.normal)); if (AX.lengthSq() > 1e-4) b.rot.premultiply(Q.setFromUnitVectors(DIR.set(0, 0, 1).applyQuaternion(b.rot), AX.normalize())); } // lie flat, long side (Z) on the ground
  }
  clear() { for (const k of this.kinds.values()) { for (const b of k.items) b.on = false; k.live = 0; k.mesh.visible = false; } }
}
