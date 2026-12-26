import { createOptic, DRAW } from '../optic.js';
// Finished model. Sources: tools/attachments/schraeg. Written by tools/attachments/announce.mjs.
export default { model: true, third: true, sets: { main: 2048 }, create: (part, ctx) => createOptic(part, ctx, { draw: DRAW.punkt, extent: 0.005, color: 0xff2a14, gain: 6 }) };
