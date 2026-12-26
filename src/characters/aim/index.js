// Aiming, weapon hold, reload, throw, hits and hand signals from the animation graph (../anim/graph.js); poseArms.js is the fallback.
import { sharedGraph } from '../anim/graph.js';
// What a soldier calls out also shows in his left hand.
const SIGN = { flanking: 'aside', covering: 'forward', pushing: 'forward', inposition: 'halt', shaken: 'halt' };
export async function create(shared) {
  const g = await sharedGraph(shared); if (!g) return {};
  shared.ctx.events?.on('enemy:callout', ({ enemy, kind }) => { if (SIGN[kind]) enemy?.character?.play?.('signal', SIGN[kind]); });
  return { update: (c, dt) => g.upper(c, dt), play: g.play };
}
