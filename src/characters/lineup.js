// Test stage: ?soldiers=stand,walk,strafe,back,jog,run,crouch,fire,up,down,dead  (pose or pose:variant)  &at=x,y,z  &yaw=degrees  &hitboxes=1
import * as THREE from 'three';
import { debugShapes } from './hitbox.js';
const POSES = { stand: {}, walk: { speed: 1.6 }, strafe: { strafe: 1.8 }, back: { speed: -1.6 }, jog: { speed: 3.6 }, run: { speed: 6, sprint: true }, crouch: { crouch: 1 }, fire: { firing: true }, up: { aimPitch: 0.5 }, down: { aimPitch: -0.5 }, reload: {}, dead: {} };

export function showLineup(ctx, sys) {
  const at = ctx.params.get('at'), [x, y, z] = (at ?? '0,30,0').split(',').map(Number), list = ctx.params.get('soldiers').split(','), yaw = Math.PI + THREE.MathUtils.degToRad(+(ctx.params.get('yaw') ?? 0));
  if (!at) { const f = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, 0.2, 64), ctx.assets?.material?.('yard') ?? new THREE.MeshStandardMaterial({ color: 0x777777 })); f.position.set(x, y - 0.1, z); f.receiveShadow = true; ctx.scene.add(f); }
  const soldiers = list.map((n, i) => {
    const [pose, v] = n.split(':'), c = sys.spawn({ variant: v, yaw }); c.root.position.set(x + (i - (list.length - 1) / 2) * 1.35, y, z); c.setMotion(POSES[pose] ?? {});
    if (pose === 'dead') c.die({ x: 0, y: 0, z: -1 }); if (pose === 'reload') setInterval(() => c.play('reload'), 2500); return c;
  });
  if (ctx.params.has('hitboxes')) setTimeout(() => soldiers.forEach((c) => ctx.scene.add(debugShapes(c))), 1500);
  return soldiers;
}
