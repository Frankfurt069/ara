// Falls from the animation graph (../anim/graph.js); poseDeath.js is the fallback.
import { sharedGraph } from '../anim/graph.js';
export async function create(shared) { const g = await sharedGraph(shared); return g ? { die: g.die, update: (c, dt) => g.death(c, dt) } : {}; }
