import { saveSettings } from '../../core/settings.js';
// UI preferences live in settings.ui, the chosen weapons in settings.loadout. Everything is applied as attributes and variables on <html>.
const calm = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
export const UI_DEFAULTS = { scale: 1, hudOpacity: 1, contrast: false, reducedMotion: calm, colorVision: 'normal' /* normal | rotgruen | blaugelb */ };
export const LOADOUT_DEFAULT = { primary: 'falk7', secondary: 'dorn45', attachments: {} };
export function createPrefs(ctx) {
  const { settings, events } = ctx, root = document.documentElement;
  settings.ui = { ...UI_DEFAULTS, ...settings.ui }; settings.loadout = { ...LOADOUT_DEFAULT, ...settings.loadout };
  const apply = () => {
    const u = settings.ui; root.style.setProperty('--ui-scale', u.scale); root.style.setProperty('--hud-opacity', u.hudOpacity);
    root.toggleAttribute('data-contrast', !!u.contrast); root.toggleAttribute('data-calm', !!u.reducedMotion); root.dataset.vision = u.colorVision;
  };
  apply(); events.on('settings:changed', apply);
  return { get ui() { return settings.ui; }, get loadout() { return settings.loadout; }, apply,
    /** commit((s) => { s.fov = 100; }) changes, stores and announces settings in one step. */
    commit(change) { change?.(settings); saveSettings(settings); events.emit('settings:changed', settings); } };
}
