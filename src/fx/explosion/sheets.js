import * as THREE from 'three';
import { ktx2Loader } from '../../core/compressed.js';
// blast.b and the normal and orm marks exist in 2K only: they hold soft light and small bumps, 4K showed no difference and cost 10 MB. The WebP copies (1K) are only for the case that KTX2 fails.
// Pictures of the blast in public/fx/explosion, made by tools/ (see docs/credits/frag-fx.md). KTX2 (BC7, one byte per pixel) first, WebP in 2K if that fails.
//   blast.a  light from +X +Y +Z, cover | blast.b  light from -X -Y -Z, glow | blast.c  motion to the next picture in RG, soot in B
//   marks.*  scorch marks, 4 x 2 cells
const DIR = (import.meta.env?.BASE_URL ?? './') + 'fx/explosion/';
// film: first cell, pictures, head start (s), speed, length (s), width of a picture (m); the simulation ran in square root time, see tools/run.sh
export const ATLAS = { grid: [8, 6], ground: [0, 26, 0.00713, 23.678, 1.28, 6.4], air: [26, 12, 0.0284, 11.867, 1.15, 6.0], puffs: [38, 10] };
export const MARKS = { name: 'frag_marks', kind: 'decal', cols: 4, rows: 2, frames: 8, variants: 1, files: {}, normalScale: 0.9,
  kinds: { blast_concrete: [0, 1, 2], blast_dirt: [3, 4], blast_salt: [5], blast_metal: [6], blast_wood: [7], scorch: [0, 1, 2] },
  sizes: { blast_concrete: [2.5, 3.1], blast_dirt: [2.3, 2.9], blast_salt: [2.3, 2.8], blast_metal: [2.3, 2.8], blast_wood: [2.2, 2.7], scorch: [2.4, 3] } };
const FINE = new Set(['blast.a', 'marks.color']); // have a 4K version
export async function loadSheets(renderer, large) {
  const plain = new THREE.ImageBitmapLoader().setOptions({ premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const picture = async (name) => { const img = await plain.loadAsync(`${DIR}${name}.${name === 'blast.c' ? '2k' : '1k'}.webp`), t = new THREE.Texture(img); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t; };
  const packed = async (name) => { let error; for (const size of large && FINE.has(name) && renderer.capabilities.maxTextureSize >= 4096 ? ['4k', '2k'] : ['2k']) try { return await ktx2Loader(renderer).loadAsync(`${DIR}${name}.${size}.ktx2`); } catch (e) { error = e; } console.warn(`[fx explosion] ${name}: ${error?.message ?? error}, using WebP`); return picture(name); };
  const load = async (name, make, o = {}) => { const t = await make(name); t.name = `fx:frag:${name}`; t.flipY = false; t.colorSpace = o.srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = o.aniso ?? 1; t.needsUpdate = true; renderer.initTexture(t); return t; };
  const [a, b, c, color, normal, orm] = await Promise.all([load('blast.a', packed), load('blast.b', packed), load('blast.c', picture), load('marks.color', packed, { srgb: true, aniso }), load('marks.normal', packed, { aniso }), load('marks.orm', packed, { aniso })]);
  return { maps: { a, b, c }, marks: { color, normal, orm } };
}
