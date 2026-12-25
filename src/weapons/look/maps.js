// The three micro-surface pictures (tools/weapons/look/micro_maps.py). Shared by all weapons, 1 to 6 MB each on the card with mip levels.
import * as THREE from 'three';
const URLS = { grain: new URL('./maps/grain.webp', import.meta.url).href, marks: new URL('./maps/marks.webp', import.meta.url).href, cloth: new URL('./maps/cloth.webp', import.meta.url).href };
/** metres per tile */
export const TILE = { grain: 0.04, marks: 0.16, cloth: 0.024 };
const cache = new Map();
// A neutral pixel stands in until the picture is there, and for good when it is missing: the shader stays the same.
const NEUTRAL = { grain: [128, 128, 128, 128], marks: [0, 0, 128, 128], cloth: [128, 128, 128, 128] };
export function microMap(ctx, name, anisotropy) {
  if (cache.has(name)) return cache.get(name);
  const t = new THREE.DataTexture(new Uint8Array(NEUTRAL[name]), 1, 1); t.name = `look ${name} (neutral)`; t.needsUpdate = true;
  const slot = { value: t, ready: null }; cache.set(name, slot);
  slot.ready = new THREE.TextureLoader().loadAsync(URLS[name]).then((p) => {
    p.name = `look ${name}`; p.flipY = false; p.premultiplyAlpha = false; p.wrapS = p.wrapT = THREE.RepeatWrapping; p.colorSpace = THREE.NoColorSpace; p.anisotropy = Math.min(anisotropy, ctx.renderer.capabilities.getMaxAnisotropy());
    ctx.renderer.initTexture(p); slot.value = p; t.dispose();
  }).catch((e) => console.warn(`[look] ${name}: ${e?.message ?? 'missing'}, surfaces stay smooth`));
  return slot;
}
/** Resolves when every picture asked for so far is there. */
export const mapsReady = () => Promise.all([...cache.values()].map((s) => s.ready));
