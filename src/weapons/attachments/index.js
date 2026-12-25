// Everything other systems need from the arsenal. See docs/ARSENAL.md, section "Code".
export { Weapon, buildWeapon, quickWeapon, PARTS, SOCKETS } from './weapon.js';
export { loadRegistry, arm, kit } from './registry.js';
export { createOptic, createReticle, makeShade, DRAW } from './optic.js';
export { trim } from './materials.js';
export { fit, repair, carried, finishOf } from './loadout.js';
export { ATTACHMENTS, CATEGORIES, KINDS, FINISHES, DEFAULT_FINISH } from './catalog.js';
