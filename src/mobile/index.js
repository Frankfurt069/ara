// The phone version. main.js calls prepare() before anything else runs and only on phones, so a computer never loads this folder.
// Overview: docs/MOBILE.md. Other systems see ctx.mobile (true) and ctx.tier.id === 'mobil'; settings.quality stays 'low' on a phone.
import './mobile.css';
import { openFiles } from './files.js';
import { isApple } from './detect.js';
import { createFrame } from './frame.js';
import { createTouch } from './touch.js';
import { plainShapes } from './shapes.js';
import { phoneOptions } from './options.js';

export async function prepare() {
  const root = document.documentElement; root.dataset.phone = isApple ? 'apple' : 'android';
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* sound then follows the ring switch */ }
  // Decoded sound is as large as its sample rate. 32 kHz saves a third of the memory, on a phone nobody hears the difference.
  const AC = window.AudioContext; if (AC) window.AudioContext = class extends AC { constructor(o = {}) { try { super({ ...o, sampleRate: 32000 }); } catch { super(o); } } };
  for (const e of ['gesturestart', 'dblclick']) document.addEventListener(e, (x) => x.preventDefault(), { passive: false }); // no zoom by accident
  plainShapes(); phoneOptions(); await openFiles();
}
/** Settings that make no sense on a phone. The quality is fixed: ctx.tier is "mobil", every other system builds its simplest form. */
export function phoneSettings(settings) {
  Object.defineProperty(settings, 'quality', { get: () => 'low', set() {}, enumerable: true, configurable: true });
  if (!settings.phone) { settings.phone = { look: 1, assist: true, haptics: true }; settings.targetFps = 60; settings.toggleAds = true; settings.showFps = false; settings.fov = 80; settings.motionBlur = false; }
}
/** After the systems exist: touch controls, landscape hint, fullscreen. */
export function attach(ctx) { ctx.phone = { frame: createFrame(ctx), touch: createTouch(ctx) }; return ctx.phone; }
