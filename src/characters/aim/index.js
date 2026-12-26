// Aiming, weapon hold, reload, throw and hits from the animation graph (../anim/graph.js); poseArms.js is the fallback.
import { sharedGraph } from '../anim/graph.js';
export async function create(shared) { const g = await sharedGraph(shared); return g ? { update: (c, dt) => g.upper(c, dt), play: g.play } : {}; }
