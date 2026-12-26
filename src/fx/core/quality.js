// Per-tier limits. "scale" is the resolution of the soft (smoke) layer relative to the frame.
const TIERS = {
  low: { sheets: ['1k', '2k'], capacity: 0.5, count: 0.5, scale: 0.5, lights: 1, decals: 96, fitDecals: false, bodies: 24, distort: false, shadowTaps: 1 },
  medium: { sheets: ['2k'], capacity: 0.75, count: 0.75, scale: 0.5, lights: 2, decals: 160, fitDecals: true, bodies: 40, distort: true, shadowTaps: 1 },
  high: { sheets: ['2k', '4k'], capacity: 1, count: 1, scale: 0.5, lights: 2, decals: 256, fitDecals: true, bodies: 64, distort: true, shadowTaps: 4 },
  ultra: { sheets: ['4k', '2k'], capacity: 1.5, count: 1.25, scale: 0.75, lights: 3, decals: 512, fitDecals: true, bodies: 96, distort: true, shadowTaps: 4 },
};
export const tierOf = (quality) => TIERS[quality] ?? TIERS.high;
