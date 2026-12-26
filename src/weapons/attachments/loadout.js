// The saved choice. Pure, no three.js.
//   settings.loadout = { primary, secondary, attachments: { <weapon>: [attachment ids] }, finish: { <weapon>: finish id } }
// A weapon without an entry gets its factory fit (WEAPONS[id].fitted); an empty list means "open sights and nothing else".
import { WEAPONS, resolveStats, DEFAULT_LOADOUT } from '../data.js';
import { DEFAULT_FINISH, FINISHES } from './catalog.js';
const listOf = (v) => (Array.isArray(v) ? v : v && typeof v === 'object' ? Object.values(v) : null);
/** Valid attachments, one per kind, open sights when nothing else is on the rail. undefined gives the factory fit. */
export const fit = (id, saved) => resolveStats(id, listOf(saved) ?? WEAPONS[id].fitted).equipped;
export const finishOf = (settings, id) => { const f = settings?.loadout?.finish?.[id]; return FINISHES[f] ? f : DEFAULT_FINISH; };
/** Fills gaps and translates old ids in place. Returns settings.loadout. */
export function repair(settings) {
  const l = (settings.loadout ??= {}), slot = (k) => { if (WEAPONS[l[k]]?.slot !== k) l[k] = DEFAULT_LOADOUT[k === 'primary' ? 0 : 1]; }; slot('primary'); slot('secondary'); const at = {}, fin = {};
  for (const id in WEAPONS) { at[id] = fit(id, l.attachments?.[id] ?? WEAPONS[id].start); fin[id] = finishOf(settings, id); } l.attachments = at; l.finish = fin; return l;
}
/** [{ id, attachments, finish }] for the two carried weapons. */
export const carried = (settings) => ['primary', 'secondary'].map((k) => settings.loadout[k]).map((id) => ({ id, attachments: settings.loadout.attachments[id], finish: finishOf(settings, id) }));
