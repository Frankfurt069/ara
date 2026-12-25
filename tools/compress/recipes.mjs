// How each kind of map is compressed. The kind is the file name without extension; unknown names count as `color` when the file has colour, see kindOf.
// The steps go from small to large; the first one whose error on a test crop is below the limit is used, so smooth surfaces stay small and
// grainy ones keep their grain. `target` is the PSNR in dB of the worst channel (colour: mean of the channels), measured on the picture the GPU gets.
// A step may have its own target.
// All results take 1 byte per pixel on the graphics card (BC7) instead of 4.
// ETC1S files are a third of the size, so they are tried first where their fault (one tint per 4 x 4 block) can be tolerated.
const x = (quality) => ({ mode: 'xubc7', quality, effort: 3 });
export const TYPES = {
  // ETC1S puts green and pink specks on grey concrete at 36 dB, so it has to reach 38.
  color: { srgb: true, target: 36, mean: true, steps: [{ mode: 'etc1s', quality: 255, effort: 2, target: 38 }, x(75), x(90)] },
  // Quality 75 smears fine grain on concrete and asphalt normals, which shows in low sunlight. No ETC1S here: its blocks show in reflections.
  normal: { normal: true, target: 36, steps: [x(75), x(90), x(97)] },
  // Occlusion, roughness, metalness. ETC1S has one tint per block: fine while metalness is constant, wrong for speckled metal, which the limit catches.
  orm: { target: 31, steps: [{ mode: 'etc1s', quality: 255, effort: 2 }, x(50), x(70), x(90)] },
};
export const kindOf = (name) => (/normal|_nor|nrm/i.test(name) ? 'normal' : /orm|arm|rough|metal|occlusion|(^|_)ao|height|mask|disp/i.test(name) ? 'orm' : 'color');
// flip: these pictures are used with a flipped v axis (three.js default for loose pictures). Compressed data cannot be flipped on upload, so it is stored flipped.
// Textures that belong to a glTF model are not flipped.
export const ROOTS = [{ dir: 'textures', flip: true }, { dir: 'models/characters/textures', flip: false }];
export const MAX_EDGE = 4096;
