// Hook "grenade" (specialist: grenade). Basic version: one thrown body per slot, bounce, fuse, explosion event. See hooks.js for the interface.
import * as THREE from 'three';
import { GRENADES } from './data.js';
export function create(w, ctx) {
  const geo = new THREE.SphereGeometry(0.035, 24, 16), mat = new THREE.MeshStandardMaterial({ color: 0x2f3a2c, roughness: 0.55, metalness: 0.4 }), dir = new THREE.Vector3(), step = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  const pool = Array.from({ length: 6 }, () => { const mesh = new THREE.Mesh(geo, mat); mesh.visible = false; mesh.castShadow = true; ctx.scene.add(mesh); return { mesh, vel: new THREE.Vector3(), fuse: 0, live: false, kind: 'frag' }; });
  function burst(g) {
    const d = GRENADES[g.kind], pos = g.mesh.position; g.live = g.mesh.visible = false; if (g.kind === 'smoke') { if (ctx.fx?.smoke) ctx.fx.smoke(pos, d.radius); return; }
    ctx.fx?.explosion?.(pos); ctx.ai?.damageRadius?.(pos, d.radius, d.damage); ctx.events.emit('explosion', { pos: pos.clone(), radius: d.radius }); const p = ctx.player; if (!p?.pos) return;
    // Self damage only with a free line from the blast to the chest.
    dir.set(p.pos.x, p.pos.y + p.height * 0.6, p.pos.z).sub(pos); const r = dir.length(); p.shake?.(Math.max(0, 1 - r / (d.radius * 3))); if (r < d.radius && !ctx.world?.raycast?.(pos, dir.normalize(), Math.max(0.01, r - 0.4))) p.damage?.(d.damage * (1 - r / d.radius) * 0.7, pos, { weapon: 'frag' });
  }
  return {
    mesh() { const m = new THREE.Mesh(geo, mat); m.castShadow = true; return m; },
    on(name, kind, cooked) {
      if (name === 'reset') { for (const g of pool) g.live = g.mesh.visible = false; return; } if (name !== 'throw') return; const g = pool.find((x) => !x.live) ?? pool[0], d = GRENADES[kind], cam = ctx.camera; cam.getWorldDirection(dir);
      g.kind = kind; g.live = g.mesh.visible = true; g.fuse = kind === 'smoke' ? d.fuse : Math.max(0, d.fuse - cooked); g.mesh.position.copy(cam.position); if (!ctx.world?.raycast?.(cam.position, dir, 0.45)) g.mesh.position.addScaledVector(dir, 0.35); g.vel.copy(dir).multiplyScalar(d.speed).addScaledVector(up, 2.2); if (ctx.player?.vel) g.vel.addScaledVector(ctx.player.vel, 0.5);
    },
    update(dt) {
      if (ctx.state !== 'playing') return;
      for (const g of pool) { if (!g.live) continue; if ((g.fuse -= dt) <= 0) { burst(g); continue; } g.vel.y -= 13 * dt; let len = g.vel.length() * dt; if (len < 1e-5) continue; step.copy(g.vel).normalize(); const h = ctx.world?.raycast?.(g.mesh.position, step, len + 0.04);
        if (h) { g.mesh.position.copy(h.point).addScaledVector(h.normal, 0.041); const into = g.vel.dot(h.normal); g.vel.addScaledVector(h.normal, -1.4 * into).multiplyScalar(0.68); if (g.vel.lengthSq() < 0.3 && h.normal.y > 0.7) g.vel.set(0, 0, 0); } else g.mesh.position.addScaledVector(step, len); g.mesh.rotation.x += g.vel.length() * dt * 2; }
      const m = w.machine, l = w.rig.layers.action; if (m.action === 'cook') l.position.y -= 0.12 * Math.min(1, m.t / 0.3); else if (m.action === 'throw') l.position.y -= 0.12 * (1 - m.progress);
    },
  };
}
