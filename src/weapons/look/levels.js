// What each quality tier gets. Another level means other shaders, so a change made during a match waits until the menu is open (index.js).
//   coat      clear-coat, anisotropic metal, prints and scratches, polymer sheen (MeshPhysicalMaterial)
//   grain     detail normals from grain.webp
//   sun, sky  edge of the two viewmodel shadow maps in pixels; 0 = none. "sky" is the soft contact shadow
//   probes    number of places in the level whose surroundings are captured as reflections; 0 = sky only
//   lens      2 = two reflections and dust on the glass, 1 = one reflection
export const LEVELS = {
  low: { name: 'low', coat: false, grain: false, sun: 0, sky: 0, probes: 0, lens: 1, anisotropy: 2 },
  medium: { name: 'medium', coat: false, grain: true, sun: 1024, sky: 0, probes: 5, lens: 1, anisotropy: 4 },
  high: { name: 'high', coat: true, grain: true, sun: 2048, sky: 256, probes: 10, lens: 2, anisotropy: 8 },
  ultra: { name: 'ultra', coat: true, grain: true, sun: 4096, sky: 256, probes: 12, lens: 2, anisotropy: 16 },
};
/** After a lost 3D context (ctx.safeLevel 1 and up) the weapons fall back to the plain look: nothing here is worth another loss. */
export const levelOf = (ctx) => LEVELS[ctx.safeLevel > 1 ? 'low' : ctx.safeLevel > 0 && ctx.settings.quality !== 'low' ? 'medium' : ctx.settings.quality] ?? LEVELS.high;
