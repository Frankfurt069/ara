// Legs, hips and spine from the animation graph (../anim/graph.js). Declines while the clips are missing; then poseLegs.js runs.
import { sharedGraph } from '../anim/graph.js';
export async function create(shared) {
  const g = await sharedGraph(shared); if (!g) return {};
  g.on('step', (e) => shared.ctx.events?.emit('soldier:step', e));                // { character, side, pos, speed, crouched }, reused object
  return { attach: g.attach, update: (c, dt) => g.base(c, dt) };
}
