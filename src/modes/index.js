import * as THREE from 'three';
export async function create(ctx) {
  ctx.debug = { pinned: false, view(p, l) { this.pinned = true; ctx.camera.position.set(...p); ctx.camera.fov = 62; ctx.camera.lookAt(new THREE.Vector3(...l)); ctx.camera.updateProjectionMatrix(); }, free() { this.pinned = false; } };
  const set = (state) => { ctx.state = state; ctx.events.emit('state', { state }); };
  if (ctx.params.has('autostart')) { ctx.player.respawn(ctx.world.spawns.player[0]); set('playing'); } return { set };
}
