// One soldier with the real rig and the real animation graph, without a browser. Used by check.mjs and preview.mjs. Other body: BODY=<file.glb>
import fs from 'node:fs';
import * as THREE from 'three';
import { Rig } from '../../src/characters/rig.js';
import { parseAnimations } from '../../src/characters/anim/library.js';
import { createGraph } from '../../src/characters/anim/graph.js';
import { loadGlb } from './source.mjs';
const V = THREE.Vector3, body = process.env.BODY ?? 'public/models/characters/body_a.glb', b = fs.readFileSync('public/animations/soldier.bin');
export const graph = createGraph(parseAnimations(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)));
const { damp } = THREE.MathUtils;
const g = await loadGlb(body); let boneRoot = null; g.scene.traverse((o) => { if (o.isBone && !o.parent.isBone) boneRoot ??= o; });
export function soldier() {
  const root = new THREE.Group(), model = new THREE.Group(), bones = {}, r = boneRoot.clone(true); root.add(model); model.add(r); r.traverse((x) => { bones[x.name] = x; }); const socket = new THREE.Group(); model.add(socket); const weapon = new THREE.Group(), mag = new THREE.Group(); mag.name = 'magazine'; mag.position.set(0, 0.02, -0.12); weapon.add(mag); socket.add(weapon);
  const c = { root, model, bones, socket, weapon, seed: 1, weaponPoints: { hand_r: new V(0, -0.045, 0.01), hand_l: new V(0, 0.018, -0.27), muzzle: new V(0, 0.05, -0.6), butt: new V(0, 0.03, 0.27) }, motion: { speed: 0, strafe: 0, planar: 0, crouch: 0, aimPitch: 0, aimYaw: 0, ready: 1, lean: 0, firing: false }, motionState: { phase: 0, kick: 0, shot: 0, flinch: 0, reload: 0 }, death: { t: 0, x: 0, z: 1 } };
  root.updateMatrixWorld(true); c.rig = new Rig(model, bones); graph.attach(c); return c;
}
export function advance(c, want, dt) {
  const m = c.motion, w = { speed: 0, strafe: 0, crouch: 0, aimPitch: 0, aimYaw: 0, ready: 1, lean: 0, ...want }; for (const [k, r] of Object.entries({ speed: 11, strafe: 11, crouch: 9, aimPitch: 16, aimYaw: 16, ready: 8, lean: 7 })) m[k] = damp(m[k], w[k], r, dt); m.firing = !!want.firing; m.planar = Math.hypot(m.speed, m.strafe);
  const s = Math.sin(c.root.rotation.y), k = Math.cos(c.root.rotation.y); c.root.position.x += (m.strafe * k - m.speed * s) * dt; c.root.position.z += (-m.strafe * s - m.speed * k) * dt; graph.base(c, dt); graph.upper(c, dt); c.root.updateMatrixWorld(true);
}
