// The map of this page for texts and pictures that are ready before the level is: { id, name, the, of, picture, tips } from maps/<id>/info.js.
// The loading screen was made for one map. Until it asks for the map itself, its tables get the words and the picture of the chosen one here.
import { currentMap, DEFAULT_MAP } from '../../map/maps/index.js';
import * as art from '../loading/art.js';
import * as progress from '../loading/progress.js';
import * as tips from '../loading/tips.js';
export const place = currentMap();

try {
  if (place.id !== DEFAULT_MAP) {
    if (place.loading && art.ART) Object.assign(art.ART, place.loading);
    if (progress.STAGES?.world) progress.STAGES.world[0] = `${place.name} wird aufgebaut`;
    // A hint about a place on another map would be wrong here.
    if (Array.isArray(tips.TIPS)) tips.TIPS.splice(0, Infinity, ...tips.TIPS.filter((t) => !/Förderbrücke|Kristallhof|Siedehalle|Kontor|Pumpenhaus|Salzwerk/.test(t)), ...(place.tips ?? []));
  }
} catch (e) { console.warn('[map name]', e); }

/** The heading of the loading screen. Called once the interface stands. */
export function nameLoading() { const title = document.querySelector('.load__place h1'); if (title && title.textContent !== place.name) title.textContent = place.name; }
