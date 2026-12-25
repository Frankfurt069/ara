export const db = (v) => 10 ** (v / 20);
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const smooth = (a, b, v) => { if (a === b) return v < a ? 0 : 1; const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/** Freeze an AudioParam at its present value and cut later automation, without a jump. The explicit start point matters:
 *  a ramp otherwise begins at the last old event, which can be minutes ago. */
export function hold(param, t) { const v = param.value; param.cancelScheduledValues(t); param.setValueAtTime(v, t); }
/** Linear move to a value, safe from any earlier automation. */
export function ramp(param, value, t, seconds) { hold(param, t); param.linearRampToValueAtTime(value, t + Math.max(0.005, seconds)); }

/** 'Verladestraße' -> 'verladestrasse'. Zone names from the map become stable keys for ids and tables. */
const keys = new Map();
export function zoneKey(name) {
  if (!name) return 'kristallhof';
  let k = keys.get(name);
  if (!k) { k = String(name).toLowerCase().replace(/ß/g, 'ss').replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/[^a-z0-9]+/g, '_'); keys.set(name, k); }
  return k;
}
