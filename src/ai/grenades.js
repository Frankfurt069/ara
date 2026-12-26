// Enemy grenades: finding a throw, flight with bounces, explosion or smoke. Pooled per kind, the models come from ctx.weapons.makeGrenade(kind).
//   throw(enemy, from, velocity, kind = 'frag')   kind: 'frag' | 'smoke'      live: frags in the air      flying: smoke grenades that do not smoke yet
// Emits enemy:grenade { pos, fuse, enemy } for a frag, enemy:smoke for a smoke grenade (pos is live), grenade:bounce, explosion, smoke.
import * as THREE from 'three';
import { flatDistance } from './geometry.js';
import { createSmoke, SMOKE } from './smoke.js';

const GRAVITY = 9.81, R = 0.05, FLAT = 0.03; // FLAT: half the thickness of a grenade that lies on its side
const SMOKE_FUSE = 1.7, LATEST = 3.8; // smoke starts after the fuse, but only once it has touched something
const PROFILE = {
  frag: [[0, -0.05], [0.018, -0.049], [0.027, -0.04], [0.031, -0.02], [0.031, 0.012], [0.027, 0.03], [0.016, 0.038], [0.013, 0.042], [0.013, 0.06], [0.009, 0.064], [0, 0.064]],
  smoke: [[0, -0.07], [0.026, -0.07], [0.029, -0.066], [0.029, -0.058], [0.0275, -0.056], [0.0275, 0.046], [0.029, 0.048], [0.029, 0.054], [0.024, 0.06], [0.012, 0.062], [0.012, 0.078], [0.009, 0.082], [0, 0.082]],
};

export function createGrenades(ai) {
  const { ctx, tuning } = ai, pool = [], step = new THREE.Vector3(), at = new THREE.Vector3(), prev = new THREE.Vector3(), v = new THREE.Vector3();
  const shapes = {};
  ai.smoke = createSmoke(ai);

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

  function mesh(kind) {
    if (!ctx.scene) return null;
    let own = null; try { own = ctx.weapons?.makeGrenade?.(kind); } catch (error) { console.error('[ai grenades] model', error); }
    if (!own?.isObject3D) {
      const shape = (shapes[kind] ??= { geometry: new THREE.LatheGeometry(PROFILE[kind].map(([x, y]) => new THREE.Vector2(x, y)), 40), material: new THREE.MeshStandardMaterial({ name: `ai-grenade-${kind}`, color: kind === 'smoke' ? 0x6d7472 : 0x3a4030, roughness: 0.55, metalness: 0.45 }) });
      own = new THREE.Mesh(shape.geometry, shape.material); own.castShadow = true;
    }
    own.visible = false; ctx.scene.add(own); return own;
  }
  function make(kind) { const g = { kind, active: false, lies: false, pos: new THREE.Vector3(), vel: new THREE.Vector3(), spin: new THREE.Vector3(), mesh: mesh(kind) }; pool.push(g); return g; }
  // Made while loading, so that no throw has to wait for a model or a shader.
  for (const kind of ['frag', 'smoke', 'smoke']) make(kind);

  function explode(g) {
    const { radius, damage } = tuning.grenade, pos = g.pos.clone(); pos.y += 0.15;
    g.active = false; if (g.mesh) g.mesh.visible = false;
    ctx.fx?.explosion?.(pos);
    const p = ai.target, d = Math.min(p.chest.distanceTo(pos), p.pos.distanceTo(pos));
    const own = ai.side === 'own'; // comrades of the player never hurt him
    if (!own && p.alive && d < radius && (ai.sight.clear(pos, p.chest) || ai.sight.clear(pos, p.eye))) ctx.player?.damage?.(damage * ai.difficulty.damage * (1 - d / radius) ** 1.2, pos, { weapon: 'granate', enemy: g.owner });
    if (!own && p.alive && d < radius * 3) ctx.player?.shake?.(1 - d / (radius * 3));
    if (ai.sides) ai.sides.blast(ai, pos, radius, damage, g.owner); else ai.damageRadius(pos, radius, damage * 0.6, { source: 'enemy', weapon: 'granate' });
    ctx.events?.emit('explosion', { pos, radius, source: 'enemy' });
  }

  function fly(g, dt) {
    g.vel.y -= GRAVITY * dt; step.copy(g.vel).multiplyScalar(dt);
    const length = step.length(); if (length < 1e-5) return;
    const hit = ctx.world?.raycast?.(g.pos, v.copy(step).multiplyScalar(1 / length), length + R);
    if (hit) {
      g.pos.copy(hit.point).addScaledVector(hit.normal, R);
      const into = g.vel.dot(hit.normal), floor = hit.normal.y > 0.7;
      if (into < 0) { g.vel.addScaledVector(hit.normal, -1.38 * into).multiplyScalar(floor && g.kind === 'smoke' ? 0.5 : 0.72); if (into < -1.2) ctx.events?.emit('grenade:bounce', { pos: g.pos.clone(), speed: -into, surface: hit.surface }); }
      g.spin.multiplyScalar(0.6);
      if (floor) { g.lean = Math.min(1, g.lean + 0.34); if (g.vel.lengthSq() < 0.12) { g.lies = true; g.spin.set(0, 0, 0); g.lean = 1; } }
    } else g.pos.add(step);
    if (!ctx.world && g.pos.y < R) { g.pos.y = R; g.vel.multiplyScalar(0.5); g.vel.y = Math.abs(g.vel.y); g.lean = 1; }
  }

  /** The canister stays where it lies until its cloud is gone. */
  function release(g) {
    const pos = g.pos.clone(), { radius } = SMOKE;
    g.done = true;
    const cloud = ai.smoke.add(pos, { radius, seconds: SMOKE.seconds, source: 'enemy', owner: g.owner });
    const made = ctx.fx?.smoke?.(pos, radius, { seconds: SMOKE.seconds, source: 'enemy', follow: g.pos }), seconds = (g.fuse = made?.seconds > 0 ? made.seconds : SMOKE.seconds);
    if (cloud) cloud.until = cloud.from + seconds;
    ctx.events?.emit('smoke', { pos, radius, seconds, source: 'enemy', owner: g.owner });
  }

  const count = (test) => { let n = 0; for (const g of pool) if (g.active && !g.done && test(g)) n++; return n; };
  return {
    solve,
    get live() { return count((g) => g.kind === 'frag'); },
    get flying() { return count((g) => g.kind === 'smoke'); },
    throw(enemy, from, velocity, kind = 'frag') {
      const g = pool.find((x) => !x.active && x.kind === kind) ?? make(kind);
      g.pos.copy(from); g.vel.copy(velocity); g.fuse = kind === 'smoke' ? SMOKE_FUSE : tuning.grenade.fuse; g.owner = enemy; g.active = true; g.warned = g.done = g.lies = false; g.lean = 0;
      g.spin.set(ai.random() * 9 + 4, ai.random() * 4, ai.random() * 6);
      if (g.mesh) { g.mesh.visible = true; g.mesh.position.copy(from); }
      ctx.events?.emit(kind === 'smoke' ? 'enemy:smoke' : 'enemy:grenade', { pos: g.pos, fuse: g.fuse, enemy }); // pos is live, for a warning marker
    },
    update(dt) {
      for (const g of pool) {
        if (!g.active) continue;
        if (!g.lies) fly(g, dt);
        if (g.mesh) {
          // On the ground it tips over until it lies on its side.
          if (g.lean > 0) { const flat = (Math.round(g.mesh.rotation.x / Math.PI - 0.5) + 0.5) * Math.PI; g.mesh.rotation.x += (flat - g.mesh.rotation.x) * (1 - Math.exp(-dt * 9 * g.lean)); }
          g.mesh.position.copy(g.pos); g.mesh.position.y -= (R - FLAT) * g.lean; g.mesh.rotation.x += g.spin.x * dt; g.mesh.rotation.z += g.spin.z * dt;
        }
        g.fuse -= dt;
        if (g.kind === 'smoke') {
          if (g.done) { if (g.fuse <= 0) { g.active = false; if (g.mesh) g.mesh.visible = false; } } else if (g.fuse <= 0 && (g.lean > 0 || g.fuse < SMOKE_FUSE - LATEST)) release(g);
          continue;
        }
        if (g.fuse < 1.6 && !g.warned) { g.warned = true; ai.warnDanger(g.pos, tuning.grenade.radius); ai.sides?.warn(ai, g.pos, tuning.grenade.radius); }
        if (g.fuse <= 0) explode(g);
      }
      ai.smoke.update();
    },
    clear() { for (const g of pool) { g.active = false; if (g.mesh) g.mesh.visible = false; } ai.smoke.clear(); },
  };
}
