// SALZWERK in the common format. The plan itself is src/map/layout.js, which the tools of the salt works read as well.
// Only what the shared checks and systems need on top is written here.
import { layout as plan } from '../../layout.js';
const { kai, foerderbruecke: br, buildings: { siedehalle: hall, kontor } } = plan;

export const layout = {
  ...plan, id: 'salzwerk', bottom: -0.12, safe: [0, 1, 14],
  play: { near: 15, ideal: 32 },
  // Fixed things that are neither walls nor props, for check-layout.mjs: name, centre, size, turn, height.
  solids: [
    { name: 'crane', x: kai.crane.x, z: kai.crane.z, w: 2.2, d: 2.2, rot: 0, h: 6 },
    ...hall.pans.map((p) => ({ name: 'pan', x: p.x, z: p.z, w: p.w, d: p.d, rot: 0, h: 1.1 })),
    ...hall.frames.xs.flatMap((x) => hall.frames.columnZ.map((z) => ({ name: 'column', x, z, w: 0.8, d: 0.8, rot: 0, h: 9 }))),
    ...br.stairs.map((s) => ({ name: 'stairs', x: s.x + s.dir[0] * s.run / 2, z: s.z, w: s.run, d: s.width, rot: 0, h: 1.2 })),
    ...br.supports.map((x) => ({ name: 'support', x, z: -2, w: 0.9, d: 3.3, rot: 0, h: 1 })),
  ],
  rules: { sight: 60, share: 0.02, cover: 9, meet: [4, 14], seen: 1 },
  // Places every soldier must be able to walk to from the first player spawn, and what a bullet hits from above.
  goals: { bridge: [2, 5, -1.4], office: [18, kontor.upperY, -26], balcony: [13.1, 3.4, -19], catwalk: [-34, 3.4, -30.2], hall: [-26, 0, -20], pumps: [-30, 0, 21], quay: [42, 0, -31] },
  surfaces: [['yard', -9, 3, 5, 'concrete'], ['heap', -3, 6, -13, 'salt'], ['container', -12, 5, 19, 'metal'], ['bridge', 2, 8, -1.4, 'metal'], ['office floor', 20, 6, -20, 'wood']],
};
