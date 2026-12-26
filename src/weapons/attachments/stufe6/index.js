import { createOptic, DRAW } from '../optic.js';
// Finished model. Sources: tools/attachments/stufe6. Written by tools/attachments/announce.mjs.
export default { model: true, third: true, sets: { main: 2048 }, create: (part, ctx) => createOptic(part, ctx, { draw: DRAW.kreis, extent: 0.094, mag: 6, size: 1024, color: 0xff2a14, gain: 3 }) };
