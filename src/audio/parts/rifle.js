import { wireWeapons } from './_weapon.js';
export default (audio, ctx) => wireWeapons(audio, ctx, ['falk7', 'amboss6'], { fallback: true }); // an enemy without a weapon name sounds like falk7
