// German words for ids of the game systems.
const SOLDIERS = { rifle: 'Schütze', rusher: 'Stürmer', breacher: 'Flintenschütze', gunner: 'MG-Schütze' };
export const soldier = (e) => (typeof e?.name === 'string' && e.name) || SOLDIERS[e?.kitName ?? e?.kit] || 'Gegner';
/** Reasons of the "score" event. `silent` ones are told by the announcement. Others may bring their own text as `label`. */
export const REASONS = { kill: 'Abschuss', headshot: 'Kopftreffer', melee: 'Nahkampf', explosive: 'Sprengung', assist: 'Hilfe' };
export const SILENT = new Set(['round', 'flawless']);
export const idOf = (w) => (typeof w === 'string' ? w : w?.id) ?? 'blast';
