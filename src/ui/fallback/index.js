import { loadingFallback } from './loading.js';
import { menuFallback } from './menu.js';
import { pauseFallback, resultsFallback, deathFallback, missingFallback } from './states.js';
// Plain stand-ins. A module that defines a screen with the same name replaces the stand-in; if its mount() fails, the stand-in returns.
export function registerFallbacks(ui) {
  const f = ui.router.fallback;
  f('loading', loadingFallback(ui)); f('menu', menuFallback(ui)); f('pause', pauseFallback(ui)); f('results', resultsFallback(ui)); f('death', deathFallback()); f('*', missingFallback(ui));
}
