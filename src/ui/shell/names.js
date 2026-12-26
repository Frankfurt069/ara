// German display names for ids that come from the game systems.
import { place } from '../menu/place.js';
export const WEAPONS = {
  falk7: { name: 'Falk 7', kind: 'Sturmgewehr' }, wespe9: { name: 'Wespe 9', kind: 'Maschinenpistole' }, brecher12: { name: 'Brecher 12', kind: 'Schrotflinte' },
  lanze338: { name: 'Lanze 338', kind: 'Präzisionsgewehr' }, amboss6: { name: 'Amboss 6', kind: 'Leichtes Maschinengewehr' }, dorn45: { name: 'Dorn 45', kind: 'Pistole' },
  keiler762: { name: 'Keiler 762', kind: 'Sturmgewehr' }, natter57: { name: 'Natter 57', kind: 'Kompaktwaffe' }, marder308: { name: 'Marder 308', kind: 'Selbstladegewehr' }, hammer44: { name: 'Hammer 44', kind: 'Revolver' },
};
export const MODES = { wellen: { name: 'Brandung', text: `Halte ${place.the} gegen Wellen, die mit jeder Runde stärker werden.` } };
/** Accepts an id, a weapon object, or nothing. */
export function weaponName(w) { const id = typeof w === 'string' ? w : w?.id; return WEAPONS[id]?.name ?? w?.name ?? id ?? ''; }
export function weaponKind(w) { return WEAPONS[typeof w === 'string' ? w : w?.id]?.kind ?? ''; }
const nf = new Intl.NumberFormat('de-DE');
export const number = (n) => nf.format(Math.round(n || 0));
export const clock = (sec) => { sec = Math.max(0, Math.floor(sec || 0)); return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`; };
