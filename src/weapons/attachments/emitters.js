// Light of the side rail devices on the weapon in hand: `laser` (dot on the surface that is hit, thin beam) and `lampe` (real light cone in the level).
// Everything exists from the start and is only switched, so no shader changes while playing. The spot light is left out on phones and in the plain
// start levels; there a soft bright disc on the lit surface stands in for it. Action "light" (N) switches the device of this weapon on and off; every weapon remembers it.
// Event: weapon:light{ weapon, device: 'laser' | 'lampe' | null, on }; device null = nothing is mounted.
import * as THREE from 'three';
const RED = new THREE.Color(1, 0.012, 0.012), WARM = new THREE.Color(1, 0.93, 0.8), REACH = 60, LAMP = { power: 850, angle: 0.31, penumbra: 0.55, reach: 42 };
/** Round spot that fades to its edge; brightness sits in the vertices, no picture needed. */
function spot(rings, color) {
  const n = 28, pos = [0, 0, 0], col = [color.r * rings[0][1], color.g * rings[0][1], color.b * rings[0][1]], idx = [];
  for (let k = 1; k < rings.length; k++) for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, [r, l] = rings[k]; pos.push(Math.cos(a) * r, Math.sin(a) * r, 0); col.push(color.r * l, color.g * l, color.b * l); }
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; idx.push(0, 1 + i, 1 + j); for (let k = 1; k < rings.length - 1; k++) { const a = 1 + (k - 1) * n, b = a + n; idx.push(a + i, b + i, b + j, a + i, b + j, a + j); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); return g;
}
const glow = (o = {}) => new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false, ...o });
export function createEmitters(ctx, w) {
  const { scene, camera } = ctx, add = (g, m, name) => { const o = new THREE.Mesh(g, m); o.name = name; o.frustumCulled = false; o.visible = false; o.renderOrder = 6; o.castShadow = o.receiveShadow = false; scene.add(o); return o; };
  const dot = add(spot([[0, 16], [0.36, 11], [0.55, 1.4], [1, 0]], RED), glow({ polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 'fx-laser-dot'); dot.material.name = 'laser dot';
  // The beam: two crossed strips from 0 to -1 along z, bright near the weapon.
  const s = new THREE.BufferGeometry(), P = [], C = []; for (const [x, y] of [[1, 0], [0, 1]]) for (const [z0, a, z1, b] of [[0, 0.5, -0.25, 0.28], [-0.25, 0.28, -1, 0.1]]) for (const e of [-1, 1]) { const q = (z, l, k) => { P.push(x * k * e, y * k * e, z); C.push(l * RED.r, l * RED.g, l * RED.b); }; q(z0, a, 0); q(z1, b, 0); q(z0, 0, 1); q(z0, 0, 1); q(z1, b, 0); q(z1, 0, 1); }
  s.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); s.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); const beam = add(s, glow(), 'fx-laser-beam'); beam.material.name = 'laser beam';
  const real = !ctx.mobile && (ctx.safeLevel ?? 0) < 2, light = real ? new THREE.SpotLight(0xfff0d8, 0, LAMP.reach, LAMP.angle, LAMP.penumbra, 2) : null; if (light) { light.name = 'fx-lamp'; light.castShadow = false; scene.add(light, light.target); }
  const pool = real ? null : add(spot([[0, 0.32], [0.45, 0.26], [0.75, 0.1], [1, 0]], WARM), glow({ polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 'fx-lamp-pool'); if (pool) pool.material.name = 'lamp pool';
  const from = new THREE.Vector3(), dir = new THREE.Vector3(), eye = new THREE.Vector3(), end = new THREE.Vector3(), n = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1), q = new THREE.Quaternion(), l = {}, dark = new Set(); let level = 0;
  const deviceOf = (m) => (m?.equipped.includes('laser') ? 'laser' : m?.equipped.includes('lampe') ? 'lampe' : null);
  const off = () => { dot.visible = beam.visible = false; if (pool) pool.visible = false; if (light) light.intensity = 0; };
  return {
    get device() { return deviceOf(w.rig.model); }, get on() { return !dark.has(w.current.id); }, set on(v) { if (v) dark.delete(w.current.id); else dark.add(w.current.id); }, dot,
    toggle() { const device = this.device; if (device) this.on = !this.on; ctx.events.emit('weapon:light', { weapon: w.current.id, device, on: this.on }); }, beam, light,
    update(dt, playing) {
      const rig = w.rig, m = rig.model; if (playing && ctx.input?.pressed?.('light')) this.toggle(); const a = deviceOf(m), on = this.on, node = a && m.mounted.get(a)?.by.beam;
      if (!node || w.hidden || !on) { level = 0; off(); return; } level += (1 - level) * (1 - Math.exp(-22 * dt));
      // Shots go along the view, so the device is zeroed on it. Sway, recoil and the movements of reloading carry it away with the weapon.
      camera.getWorldPosition(eye); q.identity(); for (const k of ['sway', 'recoil', 'action']) q.multiply(rig.layers[k].quaternion); dir.set(0, 0, -1).applyQuaternion(q).applyQuaternion(camera.quaternion); node.updateWorldMatrix(true, false); rig.toWorld(node, from);
      const wall = ctx.world?.raycast?.(eye, dir, REACH) ?? null, foe = ctx.ai?.hitTest?.(eye, dir, wall ? wall.distance : REACH) ?? null, hit = foe ?? wall, far = hit ? hit.distance : REACH; if (hit?.point) end.copy(hit.point); else end.copy(eye).addScaledVector(dir, far); n.copy(hit?.normal ?? dir); if (!hit?.normal || n.lengthSq() < 0.5) n.copy(dir).negate();
      if (a === 'laser') {
        if (light) light.intensity = 0; if (pool) pool.visible = false; const wide = w.rig.scoped ? 0 : 1; dot.visible = !!hit; if (hit) { dot.position.copy(end).addScaledVector(n, 0.004).addScaledVector(dir, -0.006); dot.quaternion.setFromUnitVectors(Z, n); dot.scale.setScalar((0.014 + far * 0.006) * (ctx.camera.fov / 75) * level * (0.94 + Math.random() * 0.12)); }
        beam.visible = !!wide; const len = Math.max(0.05, from.distanceTo(end)); beam.position.copy(from); beam.quaternion.setFromUnitVectors(l.m ??= new THREE.Vector3(0, 0, -1), n.copy(end).sub(from).divideScalar(len)); beam.scale.set(0.003, 0.003, len); return;
      }
      dot.visible = beam.visible = false;
      if (light) { light.position.copy(from).addScaledVector(dir, -0.05); light.target.position.copy(end); if (far < 1) light.target.position.copy(from).addScaledVector(dir, 2); light.target.updateMatrixWorld(); light.intensity = LAMP.power * level * Math.min(1, 0.12 + far / 6); }
      if (pool) { pool.visible = !!hit && far < 24; pool.position.copy(end).addScaledVector(n, 0.02); pool.quaternion.setFromUnitVectors(Z, n); pool.scale.setScalar(0.25 + far * 0.36); }
    },
  };
}
