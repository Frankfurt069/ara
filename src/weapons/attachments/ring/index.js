import { createOptic, DRAW } from '../optic.js';
// Finished model. Sources: tools/attachments/ring. Written by tools/attachments/announce.mjs.
export default { model: true, third: true, sets: { main: 2048 }, create: (part, ctx) => createOptic(part, ctx, { draw: DRAW.ring, extent: 0.0165, color: 0xff2a14, gain: 4 }) };
