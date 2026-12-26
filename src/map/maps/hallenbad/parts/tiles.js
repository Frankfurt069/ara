// Registers all materials of the Hallenbad (surface/materials.js). The other parts do the same when they come first.
import { materials } from '../surface/materials.js';
export function build(ctx) { materials(ctx); return {}; }
