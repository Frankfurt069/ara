// What is finished on disk. Every weapon and attachment folder announces its own files, so nobody edits a shared list and nothing missing is requested.
//   src/weapons/arms/<id>/index.js       default { model, third, sets: { main: 4096 }, view?, nodes?, create?(weapon, ctx) }
//   src/weapons/arms/<id>/parts.js       default { kurz: { third: true }, gross: {} }          parts built for this weapon only
//   src/weapons/arms/<id>/finishes.js    default { sand: { main: ['color', 'orm'] } }          maps that differ from the finish "werk"
//   src/weapons/attachments/<id>/index.js default { model, third, sets: { main: 2048 }, create?(part, ctx) }
// Without `model: true` nothing is shown. Built in (eager), not loaded piece by piece: a lost piece used to turn a finished weapon into a block.
import { TUNING } from '../data.js';
const FILES = { arm: import.meta.glob('../arms/*/index.js', { eager: true }), parts: import.meta.glob('../arms/*/parts.js', { eager: true }), finishes: import.meta.glob('../arms/*/finishes.js', { eager: true }), kit: import.meta.glob('./*/index.js', { eager: true }) };
const found = { arm: {}, parts: {}, finishes: {}, kit: {} }; let ready = null;
export function loadRegistry(errors = []) {
  return (ready ??= Promise.all(Object.entries(FILES).flatMap(([kind, files]) => Object.entries(files).map(async ([file, module]) => {
    const id = file.split('/').at(-2); try { const d = module.default; if (d) found[kind][id] = d; if (kind === 'arm' && d) TUNING[id] = { view: d.view, nodes: d.nodes }; } catch (e) { console.error(`[weapons ${file}]`, e); errors.push({ name: `weapons/${kind}/${id}`, message: String(e?.stack || e) }); }
  }))).then(() => found));
}
export const arm = (id) => found.arm[id] ?? {};
export const kit = (a) => found.kit[a] ?? {};
/** For tests and previews: pretends that a folder announced this. kind = arm | parts | finishes | kit */
export function announce(kind, id, d) { found[kind][id] = d; if (kind === 'arm') TUNING[id] = { view: d?.view, nodes: d?.nodes }; }
export const finishMaps = (id, finish, set) => found.finishes[id]?.[finish]?.[set] ?? [];
/** Files of a weapon: { url, dir, sets } or null while only the stand-in exists. */
export function weaponFile(id, third) { const d = arm(id), dir = `models/weapons/${id}/`; return (third ? d.third : d.model) ? { url: `${dir}${id}${third ? '.tp' : ''}.glb`, dir, sets: d.sets ?? { main: 2048 } } : null; }
/** Files of an attachment on a weapon: its own version first, then the shared one. Parts of a weapon use the textures of the weapon. */
export function partFile(id, a, third) {
  const own = found.parts[id]?.[a], tail = third ? '.tp.glb' : '.glb'; if (own && (!third || own.third)) return { url: `models/weapons/${id}/parts/${a}${tail}`, dir: `models/weapons/${id}/`, sets: arm(id).sets ?? { main: 2048 }, own: true };
  const d = kit(a), dir = `models/attachments/${a}/`; return (third ? d.third : d.model) ? { url: `${dir}${a}${tail}`, dir, sets: d.sets ?? { main: 2048 }, own: false } : null;
}
