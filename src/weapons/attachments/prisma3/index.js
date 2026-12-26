import { createOptic, DRAW } from '../optic.js';
// Finished model. Sources: tools/attachments/prisma3. Written by tools/attachments/announce.mjs.
export default { model: true, third: true, sets: { main: 2048 }, create: (part, ctx) => createOptic(part, ctx, { draw: DRAW.winkel, extent: 0.045, mag: 3, size: 1024, color: 0xff2a14, gain: 4 }) };
