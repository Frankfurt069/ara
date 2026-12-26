// Materials of weapons and attachments. A mesh in a GLB only names its material; pictures lie next to it as <dir>tex/<set>/<4k|2k|1k>/<map>.webp.
//   <set>          e.g. "main": colour, normal, orm (occlusion, roughness, metalness) of that texture set, in the finish of the weapon
//   glass          coated lens: nearly clear, strong reflections          led_red / led_green   small lights
//   anything else  stays as it comes from the GLB
// Same maps on every set, so all of it is one shader program. Reflections come from the environment of the scene it is drawn in.
import * as THREE from 'three';
import { loadTexture } from '../../core/compressed.js';
import { finishMaps } from './registry.js';
import { finalMaterial } from '../look/index.js';
const EDGE = { low: 1024, medium: 1024, high: 2048, ultra: 4096 }, LABEL = { 1024: '1k', 2048: '2k', 4096: '4k' }, TINT = { werk: 0xffffff, sand: 0xffe2b4, salz: 0xc4dad6 };
const cache = new Map(), special = new Map(), lenses = new WeakMap(); let blank = null;
/** Size asked for: compressed files up to 4K on "high" and "ultra" (one byte per pixel), plain pictures as the tier allows. */
const sizes = (ctx, set, third) => { if (third) return [1024, 1024]; const q = ctx.settings.quality, top = set ?? 2048, plain = Math.min(EDGE[q] ?? 2048, top); return [q === 'high' || q === 'ultra' ? top : plain, plain]; };
async function build(ctx, dir, set, top, finish, id, third) {
  const m = new THREE.MeshStandardMaterial({ metalness: 1, roughness: 1, envMapIntensity: 1.1 }), [size, plain] = sizes(ctx, top, third), own = finishMaps(id, finish, set); m.name = `${dir.split('/').at(-2)}:${set}:${finish}`; m.userData.dir = dir; m.userData.third = !!third;
  const get = (map) => loadTexture(`${dir}tex/${set}/${LABEL[plain]}/${map}${own.includes(map) ? `.${finish}` : ''}.webp`, ctx.renderer, { srgb: map === 'color', size, anisotropy: 16 }).catch((e) => { console.warn(`[weapons] ${m.name} ${map}: ${e?.message ?? 'missing'}`); return null; });
  const [color, normal, orm] = await Promise.all(['color', 'normal', 'orm'].map(get)); m.map = color; m.normalMap = normal; m.aoMap = m.roughnessMap = m.metalnessMap = orm; if (!orm) { m.metalness = 0.2; m.roughness = 0.6; } if (!own.length && finish !== 'werk') m.color.setHex(TINT[finish] ?? 0xffffff);
  for (const t of [color, normal, orm]) if (t) ctx.renderer.initTexture(t); const done = finalMaterial(ctx, m, { kind: 'weapon', view: third ? 'third' : 'first' }); Object.assign(done.userData, m.userData); return done;
}
function extra(name) {
  if (special.has(name)) return special.get(name); let m = null;
  if (name === 'glass') m = new THREE.MeshStandardMaterial({ color: 0x0c2b2e, metalness: 0, roughness: 0.03, transparent: true, opacity: 0.16, envMapIntensity: 2.6, depthWrite: false });
  else if (name.startsWith('led_')) m = new THREE.MeshStandardMaterial({ color: 0x080808, roughness: 0.3, emissive: name === 'led_red' ? 0xff2010 : 0x2cff5c, emissiveIntensity: 4 });
  if (m) m.name = `weapon ${name}`; special.set(name, m); return m;
}
/** Like traverse, but does not enter attachments that hang on a weapon. */
export function walk(root, fn) { fn(root); for (const c of root.children) if (!c.name.startsWith('att_')) walk(c, fn); }
/** Gives every mesh under root its material. ctx, root, file = { dir, sets } from registry.js, o = { id, finish, third } */
export async function dress(ctx, root, file, { id, finish = 'werk', third = false }) {
  const jobs = []; walk(root, (o) => {
    if (!o.isMesh) return; const name = (o.userData.material ??= o.material?.name ?? ''), own = file.dir.startsWith('models/weapons/'), f = own ? finish : 'werk';
    if (name in file.sets) { const key = `${file.dir}|${name}|${f}|${third}`; if (!cache.has(key)) cache.set(key, build(ctx, file.dir, name, file.sets[name], f, id, third)); jobs.push(cache.get(key).then((m) => { o.material = m; })); }
    else { const m = name === 'glass' && !third ? (lenses.get(o) ?? lenses.set(o, finalMaterial(ctx, extra(name), { kind: 'glass', coating: file.dir.split('/').at(-2), mesh: o })).get(o)) : extra(name); if (m) { o.material = m; o.renderOrder = name === 'glass' ? 2 : 0; } }
  }); await Promise.all(jobs);
}
/** Frees the graphics memory of weapons that are not carried. The pictures stay in main memory and come back by themselves when they are drawn again. */
export async function trim(keep) { for (const p of cache.values()) { const m = await p; if (m.userData.third || keep.some((k) => m.userData.dir.endsWith(`/${k}/`))) continue; for (const t of new Set([m.map, m.normalMap, m.aoMap])) t?.dispose(); } }

/** The two plain materials of all stand-ins, tinted by the finish. */
export function plain(assets, kind = 'metal', finish = 'werk') {
  const key = `${kind}|${finish}`; if (special.has(key)) return special.get(key); const t = (n) => assets?.texture?.(`textures/Metal063/${n}.webp`) ?? null; blank ??= { normalMap: t('normal'), roughnessMap: t('orm'), normalScale: new THREE.Vector2(0.4, 0.4) };
  const m = new THREE.MeshStandardMaterial({ ...blank, color: kind === 'metal' ? 0x23262a : kind === 'polymer' ? 0x1b1c1a : 0x4b4f52, metalness: kind === 'polymer' ? 0 : 0.85, roughness: kind === 'polymer' ? 1 : 0.75 }); if (finish === 'sand') m.color.setHex(0x8a7656); else if (finish === 'salz') m.color.setHex(0x5f7674);
  m.name = `stand-in ${key}`; m.userData.standIn = kind; special.set(key, m); return m;
}
