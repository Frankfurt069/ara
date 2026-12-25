const KEY = 'ara.settings.v1';
const defaults = { quality: 'high', targetFps: 120, dynamicResolution: true, maxPixelRatio: 2, fov: 90, sensitivity: 1, adsSensitivity: 0.8, invertY: false, toggleAds: false, volume: { master: 0.8, sfx: 1, music: 0.5, voice: 1 }, motionBlur: false, cameraShake: 1, crosshair: true, showFps: true };
// settings.qualityBy tells who chose the quality: 'auto' (startup.js, may change it later) or 'hand' (the player, stays for ever).
// The menu stores all settings at once, so a choice by hand is recognised by a quality that differs from the automatic one.
let auto = null, forced = false;
export const storedSettings = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}') ?? {}; } catch { return {}; /* storage can be blocked */ } };
export function loadSettings() {
  const saved = storedSettings();
  return { ...defaults, ...saved, volume: { ...defaults.volume, ...saved.volume } };
}
/** Sets a quality the player did not choose. fixed: it comes from the address (?quality=) and is never stored. */
export function setAutoQuality(s, quality, fixed = false) { s.quality = auto = quality; forced = fixed; if (!fixed) s.qualityBy = 'auto'; }
export function saveSettings(s) {
  if (auto && s.quality !== auto) { s.qualityBy = 'hand'; forced = false; }
  const out = forced ? { ...s, quality: storedSettings().quality, qualityBy: storedSettings().qualityBy } : s;
  try { localStorage.setItem(KEY, JSON.stringify(out)); } catch { /* storage can be blocked */ }
}
