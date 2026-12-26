import { createOptic, DRAW } from '../optic.js';
// Tube red dot for rails, open reflex sight for pistols (fit_mini). Sources: tools/attachments/punkt.
export default { model: true, third: true, sets: { main: 2048 }, create: (part, ctx) => createOptic(part, ctx, { draw: DRAW.punkt, extent: 0.005, color: 0xff2a14, gain: 6 }) };
