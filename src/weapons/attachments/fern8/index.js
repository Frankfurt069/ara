import { NormalBlending } from 'three';
import { createOptic, DRAW } from '../optic.js';
// Finished model. Sources: tools/attachments/fern8. Written by tools/attachments/announce.mjs.
export default { model: true, third: true, sets: { main: 2048 }, create: (part, ctx) => createOptic(part, ctx, { draw: DRAW.strich, extent: 0.076, mag: 8, size: 1024, color: 0x000000, gain: 1, blend: NormalBlending }) };
