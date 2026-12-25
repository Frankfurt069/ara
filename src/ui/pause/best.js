// Best score per mode, kept in the browser.
const KEY = 'ara.best.v1';
const all = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}') ?? {}; } catch { return {}; } };
export const readBest = (mode) => Number(all()[mode ?? 'wellen']) || 0;
export function keepBest(mode, score) { try { localStorage.setItem(KEY, JSON.stringify({ ...all(), [mode ?? 'wellen']: score })); } catch { /* storage can be blocked */ } }
