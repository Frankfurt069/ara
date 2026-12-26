// All maps of ARA and which one is played. A map is a folder src/map/maps/<id>/ with info.js, layout.js and look.js; the format is in docs/MAPS.md.
// info.js is tiny and always loaded (menu, loading screen, texts). Everything else of a map is loaded only when it is played.
import { storedSettings } from '../../core/settings.js';
const pick = (files) => Object.fromEntries(Object.entries(files).map(([path, x]) => [path.split('/')[1], x]));
const INFO = pick(import.meta.glob('./*/info.js', { eager: true, import: 'info' }));
const LAYOUT = pick(import.meta.glob('./*/layout.js', { import: 'layout' })), LOOK = pick(import.meta.glob('./*/look.js', { import: 'look' }));

export const DEFAULT_MAP = 'salzwerk', ADDRESS = 'map', RETURN = 'ara.return';
/** Every map that has an info.js, finished or not, in the order of the menu. */
export const MAPS = Object.values(INFO).filter((i) => i?.id && LAYOUT[i.id]).sort((a, b) => (a.order ?? 50) - (b.order ?? 50));
export const mapInfo = (id) => MAPS.find((m) => m.id === id) ?? null;

const address = () => new URLSearchParams(globalThis.location?.search ?? '');
/** The map asked for by address (?map=, also unfinished ones), else the stored choice, else the first one. */
export function chooseMap(params = address(), stored = storedSettings().map) {
  const wanted = mapInfo(params?.get?.(ADDRESS)); if (wanted) return wanted;
  const own = mapInfo(stored); return own?.ready ? own : mapInfo(DEFAULT_MAP);
}
let now = null;
/** info of the map of this page. Fixed until the next page load, because a change of map reloads the page. */
export const currentMap = () => (now ??= chooseMap());

/** Maps the player may choose. An unfinished one only shows up while it is being tested through the address; ?maps=all shows all. */
export const playableMaps = () => MAPS.filter((m) => m.ready || m === currentMap() || address().get('maps') === 'all');

/** -> { id, info, layout, look }. A map that cannot be loaded is replaced by the first one, so there is always a world. */
export async function loadMap(info = currentMap(), report = console.error) {
  try {
    const [layout, look] = await Promise.all([LAYOUT[info.id](), LOOK[info.id]?.() ?? {}]); if (!layout?.bounds || !layout.spawns?.player?.length) throw new Error('layout.js needs bounds and spawns.player');
    now = info; return { id: info.id, info, layout, look: look ?? {} };
  } catch (e) { if (info.id === DEFAULT_MAP) throw e; report(info.id, e); return loadMap(mapInfo(DEFAULT_MAP), report); }
}

/**
 * Changes the map by a page reload, which gives the memory of the old one back. The choice must be stored in settings.map before.
 * back: what the menu gets from takeReturn() after the reload, so that the player ends up where he was.
 */
export function reloadForMap(id, back = {}) {
  try { sessionStorage.setItem(RETURN, JSON.stringify({ ...back, map: id })); } catch { /* without storage the menu simply opens */ }
  const url = new URL(location.href), forced = url.searchParams.has(ADDRESS); if (!forced) { location.reload(); return; }
  if (mapInfo(id)?.ready) url.searchParams.delete(ADDRESS); else url.searchParams.set(ADDRESS, id); location.replace(url);
}
/** Once after a change of map: where the player was, else null. */
export function takeReturn() { try { const text = sessionStorage.getItem(RETURN); if (!text) return null; sessionStorage.removeItem(RETURN); const back = JSON.parse(text); return back?.map === currentMap().id ? back : null; } catch { return null; } }
