// Quality tiers. Everything that depends on settings.quality reads its numbers here (ctx.tier is the active one).
//   textureSize  largest edge used for map textures; bigger files are swapped for a smaller variant or scaled down on load
//   maxPixels    upper limit for the internal resolution, minScale how far dynamic resolution may go below it (1 = never),
//                holdFps keeps every pixel while the frame rate stays above it, so "high" is true 4K on a 4K screen
//                From textureSize 2048 on map textures are compressed for the graphics card (compressed.js): 1 byte per pixel instead of 4
//   samples      real multisampling of the scene (render/multisample.js decides whether the card gets it)
//   shadow       size of the static sun map, size of the dynamic part, sample radius in texels
import { isPhone } from '../mobile/detect.js';
const px = (w, h) => w * h;
export const TIERS = {
  low: { name: 'low', textureSize: 1024, anisotropy: 2, maxPixels: px(1600, 900), minScale: 0.6, native: false, shadow: { size: 1024, dynamic: 512, radius: 1 }, ao: null, aa: 'smaa', samples: 0, bloom: true, sharpen: false, detail: false, parallax: false },
  medium: { name: 'medium', textureSize: 1024, anisotropy: 4, maxPixels: px(1920, 1080), minScale: 0.6, native: false, shadow: { size: 2048, dynamic: 1024, radius: 1.5 }, ao: { halfRes: true, quality: 'Performance' }, aa: 'smaa', samples: 4, bloom: true, sharpen: true, detail: true, parallax: false },
  high: { name: 'high', textureSize: 2048, anisotropy: 8, maxPixels: px(3840, 2400), minScale: 0.5, holdFps: 60, native: false, shadow: { size: 2048, dynamic: 1024, radius: 2 }, ao: { halfRes: true, quality: 'Medium' }, aa: 'smaa', samples: 4, bloom: true, sharpen: true, detail: true, parallax: false },
  // Native 4K: full device pixels, never scaled down, 4K texture sets.
  ultra: { name: 'ultra', textureSize: 4096, anisotropy: 16, maxPixels: px(4096, 2304), minScale: 1, native: true, shadow: { size: 4096, dynamic: 2048, radius: 2.5 }, ao: { halfRes: false, quality: 'High' }, aa: 'smaa', samples: 4, bloom: true, sharpen: true, detail: true, parallax: true },
};
// Phones (docs/MOBILE.md). Not in TIERS, because nobody can choose it. The name stays 'low', so every part that does not know phones builds its simplest form; ask for tier.id or ctx.mobile.
export const MOBIL = { name: 'low', id: 'mobil', mobile: true, textureSize: 512, anisotropy: 2, maxPixels: px(1480, 684), minScale: 0.6, native: false, shadow: { size: 1024, dynamic: 0, radius: 1 }, ao: null, aa: null, bloom: false, sharpen: false, detail: false, parallax: false };
export const TIER_NAMES = Object.keys(TIERS);
export const tierOf = (settings) => isPhone ? MOBIL : TIERS[settings?.quality] ?? TIERS.high;
