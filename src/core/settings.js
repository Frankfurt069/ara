const KEY = 'ara.settings.v1';
const defaults = { quality: 'high', targetFps: 120, dynamicResolution: true, maxPixelRatio: 2, fov: 90, sensitivity: 1, adsSensitivity: 0.8, invertY: false, toggleAds: false, volume: { master: 0.8, sfx: 1, music: 0.5, voice: 1 }, motionBlur: false, cameraShake: 1, crosshair: true, showFps: true };
export function loadSettings() {
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { /* storage can be blocked */ }
  return { ...defaults, ...saved, volume: { ...defaults.volume, ...saved.volume } };
}
export function saveSettings(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage can be blocked */ } }
