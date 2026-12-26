// Soldiers of the private guard "Salzwacht". More variants: drop a file into src/characters/variants/ with
//   export default { id, name, weapon, parts: { slot: 'file without .glb' }, scale }
// A part that cannot be loaded falls back to the "a" part of the same slot, a slot set to null is left out.
export const SLOTS = ['body', 'uniform', 'boots', 'gear', 'headgear', 'extra'];
export const BASE_PARTS = { body: 'body_a', uniform: 'uniform_a', boots: 'boots_a', gear: 'gear_a', headgear: 'headgear_a' };
export const VARIANTS = { wache: { id: 'wache', name: 'Wache', weapon: 'falk7', parts: { ...BASE_PARTS }, scale: 1 } };
for (const m of Object.values(import.meta.glob('./variants/*.js', { eager: true }))) if (m.default?.id) VARIANTS[m.default.id] = { scale: 1, weapon: 'falk7', name: m.default.id, ...m.default, parts: { ...BASE_PARTS, ...m.default.parts } };
export const variant = (id) => VARIANTS[id] ?? VARIANTS.wache;
export const KINDS = Object.keys(VARIANTS), choose = (o = {}) => variant(o.variant).id;
