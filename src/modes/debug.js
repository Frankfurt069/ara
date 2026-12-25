// ctx.debug: hooks for screenshots and tests. A pinned camera also stops the clock of the match, so that a picture is never disturbed.
import { Vector3 } from 'three';

export function createDebug(ctx, mode) {
  const target = new Vector3();
  return {
    pinned: false,
    /** Nobody can hurt the player. Also ?god=1. */
    god: ctx.params?.has('god') ?? false,
    view(position, lookAt) {
      this.pinned = true;
      ctx.camera.position.set(...position); ctx.camera.fov = 62; ctx.camera.lookAt(target.set(...lookAt)); ctx.camera.updateProjectionMatrix();
    },
    free() { this.pinned = false; },
    /** Restarts "Schichtdienst" at the given round. */
    round(n) { mode.start('wellen', { round: n }); },
    killAll() { for (const enemy of [...(ctx.ai?.enemies ?? [])]) enemy.damage?.(1e6, { weapon: 'debug', part: 'torso' }); },
  };
}
