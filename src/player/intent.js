// What the person wants to do this frame, read once from the input.
import { Vector3 } from 'three';
export function createIntent(p, ctx, tune) {
  const { input } = ctx;
  const it = {
    forward: 0, right: 0, wish: new Vector3(), // wish: world direction, length 0 to 1
    sprint: false, crouchHeld: false, crouchPressed: false, pronePressed: false, sprintPressed: false,
    jumpBuffer: 0, // seconds for which a jump press still counts
    clear() { it.forward = it.right = it.jumpBuffer = 0; it.wish.set(0, 0, 0); it.sprint = it.crouchHeld = it.crouchPressed = it.pronePressed = it.sprintPressed = false; },
    read(dt) {
      it.forward = +input.down('forward') - +input.down('back'); it.right = +input.down('right') - +input.down('left');
      const s = Math.sin(p.yaw), c = Math.cos(p.yaw); it.wish.set(it.right * c - it.forward * s, 0, -it.right * s - it.forward * c); if (it.wish.lengthSq() > 1) it.wish.normalize();
      it.sprint = input.down('sprint') && it.forward > 0 && p.adsAmount < 0.3 && !input.down('fire') && !ctx.weapons?.busy;
      it.sprintPressed = input.pressed('sprint'); it.crouchHeld = input.down('crouch'); it.crouchPressed = input.pressed('crouch'); it.pronePressed = input.pressed('prone');
      it.jumpBuffer = input.pressed('jump') ? tune.jumpBuffer : Math.max(0, it.jumpBuffer - dt);
    },
  };
  return it;
}
