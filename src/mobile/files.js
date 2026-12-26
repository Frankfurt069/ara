// Small files for phones. public/mobile/ holds smaller copies of the game's files under the same names, made by tools/mobile/build.mjs.
// Everything the game loads passes one of the two doors below, so no other system has to know about phones.
//   a file with a small copy is fetched from there      a picture without one is scaled down before it goes to the graphics card
import * as THREE from 'three';
import { isApple } from './detect.js';
import { storedSettings } from '../core/settings.js';
const BASE = import.meta.env.BASE_URL, DIR = `${BASE}mobile/`, START = 1024; let LARGEST = START, list = {}, aac = null; // aac: names of sounds with an AAC twin, only filled where the browser cannot read Ogg
export const limitPictures = (edge) => { LARGEST = Math.min(LARGEST, edge); };
const root = new URL(BASE, location.href).href;
/** The address of the small copy, or the address as it came. */
export function small(url) {
  if (typeof url !== 'string' || /^(data|blob):/.test(url)) return url; const full = new URL(url, location.href), path = full.origin + full.pathname; if (!path.startsWith(root)) return url;
  const name = decodeURIComponent(path.slice(root.length)); if (aac?.has(name)) return DIR + name.slice(0, -4) + '.m4a';
  const copy = list.files?.[name] ?? list.files?.[name.replace(/-[\w-]{8}\.(\w+)$/, '.$1')]; return copy ? DIR + copy : url;
}
export async function openFiles() {
  const get = globalThis.fetch.bind(globalThis), json = async (f) => { try { const r = await get(DIR + f, { cache: 'no-cache' }); return r.ok && /json/.test(r.headers.get('content-type') ?? '') ? await r.json() : null; } catch { return null; /* then the normal files are used */ } };
  const noOgg = isApple && !new Audio().canPlayType('audio/ogg; codecs="vorbis"'), [files, sounds] = await Promise.all([json('files.json'), noOgg ? json('sounds.json') : null]); list = files ?? {}; if (sounds) aac = new Set(sounds);
  THREE.DefaultLoadingManager.setURLModifier(small);
  globalThis.fetch = (what, o) => get(typeof what === 'string' ? small(what) : what, o);
  // TextureLoader hands out the texture before the picture is there; only the picture is exchanged.
  const load = THREE.ImageLoader.prototype.load;
  THREE.ImageLoader.prototype.load = function (url, done, progress, fail) { return load.call(this, url, (image) => done?.(shrink(image, url)), progress, fail); };
  const bitmap = THREE.ImageBitmapLoader.prototype.load;
  THREE.ImageBitmapLoader.prototype.load = function (url, done, progress, fail) { return bitmap.call(this, url, (image) => { const c = shrink(image, url); if (c !== image) image.close?.(); done?.(c); }, progress, fail); };
}
/** Relief of a weapon that only the enemies carry. Its colour stays large, so it also looks right when the player picks it later without a new start. */
const other = (url) => { const id = /models\/weapons\/(\w+)\/.*\/normal/.exec(url)?.[1]; if (!id) return false; if (!carried) { const l = storedSettings().loadout ?? {}; carried = [l.primary ?? 'falk7', l.secondary ?? 'dorn45']; } return !carried.includes(id); };
let carried = null;
function shrink(image, url) {
  const limit = Math.min(LARGEST, /^blob:/.test(url) ? 384 : other(url) ? 512 : LARGEST), edge = Math.max(image.width, image.height); if (!(edge > limit)) return image; const c = document.createElement('canvas'), k = limit / edge; // blob: pictures inside a model file, small things of the maps
  c.width = Math.max(1, Math.round(image.width * k)); c.height = Math.max(1, Math.round(image.height * k));
  c.getContext('2d').drawImage(image, 0, 0, c.width, c.height); return c;
}
