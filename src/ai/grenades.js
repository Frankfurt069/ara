// Enemy grenades: finding a throw, flight with bounces, explosion. Pooled.
import * as THREE from 'three';
import { flatDistance } from './geometry.js';

const GRAVITY = 9.81, R = 0.05;

export function createGrenades(ai) {
  const { ctx, tuning } = ai, pool = [], step = new THREE.Vector3(), at = new THREE.Vector3(), prev = new THREE.Vector3(), v = new THREE.Vector3();
  let shape = null;

  /** Start velocity for a throw from `from` that lands at `to`, or false when a wall is in the way. */
  function solve(from, to, out) {
    const d = flatDistance(from, to);
    for (const flight of [0.55 + d * 0.045, 0.95 + d * 0.05]) {
      out.set((to.x - from.x) / flight, (to.y + 0.1 - from.y) / flight + 0.5 * GRAVITY * flight, (to.z - from.z) / flight);
      let free = true; prev.copy(from);
      for (let i = 1; i <= 8 && free; i++) {
        const t = (flight * i) / 8;
        at.copy(from).addScaledVector(out, t); at.y -= 0.5 * GRAVITY * t * t;
        if (i === 8) at.y += 0.2;
        free = ai.sight.clear(prev, at); prev.copy(at);
      }
      if (free) return true;
    }
    return false;
  }

  function mesh() {
    if (!ctx.scene) return null;
    const own = ctx.weapons?.makeGrenade?.();
    if (own?.isObject3D) { ctx.scene.add(own); return own; }
    if (!shape) {
      const profile = [[0, -0.05], [0.018, -0.049], [0.027, -0.04], [0.031, -0.02], [0.031, 0.012], [0.027, 0.03], [0.016, 0.038], [0.013, 0.042], [0.013, 0.06], [0.009, 0.064], [0, 0.064]].map(([x, y]) => new THREE.Vector2(x, y));
      shape = { geometry: new THREE.LatheGeometry(profile, 32), material: new THREE.MeshStandardMaterial({ color: 0x3a4030, roughness: 0.55, metalness: 0.45 }) };
    }
    const m = new THREE.Mesh(shape.geometry, shape.material); m.castShadow = true; ctx.scene.add(m); return m;
  }

  function explode(g) {
    const { radius, damage } = tuning.grenade, pos = g.pos.clone(); pos.y += 0.15;
    g.active = false; if (g.mesh) g.mesh.visible = false;
    ctx.fx?.explosion?.(pos);
    const p = ai.target, d = Math.min(p.chest.distanceTo(pos), p.pos.distanceTo(pos));
    if (p.alive && d < radius && (ai.sight.clear(pos, p.chest) || ai.sight.clear(pos, p.eye))) ctx.player?.damage?.(damage * ai.difficulty.damage * (1 - d / radius) ** 1.2, pos, { weapon: 'granate', enemy: g.owner });
    if (p.alive && d < radius * 3) ctx.player?.shake?.(1 - d / (radius * 3));
    ai.damageRadius(pos, radius, damage * 0.6, { source: 'enemy', weapon: 'granate' });
    ctx.events?.emit('explosion', { pos, radius, source: 'enemy' });
  }

  return {
    solve,
    get live() { return pool.filter((g) => g.active).length; },
    throw(enemy, from, velocity) {
      let g = pool.find((x) => !x.active);
      if (!g) { g = { pos: new THREE.Vector3(), vel: new THREE.Vector3(), spin: new THREE.Vector3(), mesh: mesh() }; pool.push(g); }
      g.pos.copy(from); g.vel.copy(velocity); g.fuse = tuning.grenade.fuse; g.owner = enemy; g.active = true; g.warned = false;
      g.spin.set(ai.random() * 9 + 4, ai.random() * 4, ai.random() * 6);
      if (g.mesh) { g.mesh.visible = true; g.mesh.position.copy(from); }
      ctx.events?.emit('enemy:grenade', { pos: g.pos, fuse: g.fuse, enemy }); // pos is live, for a warning marker
    },
    update(dt) {
      for (const g of pool) {
        if (!g.active) continue;
        g.vel.y -= GRAVITY * dt; step.copy(g.vel).multiplyScalar(dt);
        const length = step.length();
        if (length > 1e-5) {
          const hit = ctx.world?.raycast?.(g.pos, v.copy(step).multiplyScalar(1 / length), length + R);
          if (hit) {
            g.pos.copy(hit.point).addScaledVector(hit.normal, R);
            const into = g.vel.dot(hit.normal);
            if (into < 0) { g.vel.addScaledVector(hit.normal, -1.38 * into).multiplyScalar(0.72); if (into < -1.2) ctx.events?.emit('grenade:bounce', { pos: g.pos.clone(), speed: -into, surface: hit.surface }); }
            g.spin.multiplyScalar(0.6);
          } else g.pos.add(step);
          if (!ctx.world && g.pos.y < R) { g.pos.y = R; g.vel.multiplyScalar(0.5); g.vel.y = Math.abs(g.vel.y); }
        }
        if (g.mesh) { g.mesh.position.copy(g.pos); g.mesh.rotation.x += g.spin.x * dt; g.mesh.rotation.z += g.spin.z * dt; }
        if ((g.fuse -= dt) < 1.6 && !g.warned) { g.warned = true; ai.warnDanger(g.pos, tuning.grenade.radius); }
        if (g.fuse <= 0) explode(g);
      }
    },
    clear() { for (const g of pool) { g.active = false; if (g.mesh) g.mesh.visible = false; } },
  };
}
