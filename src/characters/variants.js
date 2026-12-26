// The soldiers. One man (body, uniform, boots, gloves, balaclava) and six kinds of equipment, all from tools/characters/soldier.
//   posten   Posten: helmet, light vest               stoss    Stoßtrupp: goggles, headset, pack, leg holster
//   brecher  Türbrecher: respirator, rows of shells   schwer   Schwerer Schütze: armour on neck, arms, thighs and hips, ammunition bags
//   schuetze Scharfschütze: hat, scarf, rolled mat    fuehrer  Truppführer: field cap, headset, radio with a long antenna
// A file in src/characters/variants/ with `export default { id, name, weapon, parts: { slot: 'file without .glb' }, scale }` adds one.
export const SLOTS = ['man', 'kit', 'body', 'uniform', 'boots', 'gear', 'headgear', 'extra'];
export const BASE_PARTS = { body: 'body_a', uniform: 'uniform_a', boots: 'boots_a', gear: 'gear_a', headgear: 'headgear_a' };
const kind = (id, name, weapon, scale = 1) => ({ id, name, weapon, scale, parts: { man: 'man', kit: `kit_${id}` } });
export const VARIANTS = Object.fromEntries([kind('posten', 'Posten', 'falk7'), kind('stoss', 'Stoßtrupp', 'wespe9'), kind('brecher', 'Türbrecher', 'brecher12', 1.01), kind('schwer', 'Schwerer Schütze', 'amboss6', 1.035), kind('schuetze', 'Scharfschütze', 'lanze338', 0.99), kind('fuehrer', 'Truppführer', 'keiler762')].map((v) => [v.id, v]));
for (const m of Object.values(import.meta.glob('./variants/*.js', { eager: true }))) if (m.default?.id) VARIANTS[m.default.id] = { scale: 1, weapon: 'falk7', name: m.default.id, ...m.default };
/** Kinds that can be spawned. */
export const KINDS = Object.keys(VARIANTS);
// The first soldier in separate parts. Only src/player/body still wears his trousers, boots and vest (library.prepare('wache')).
VARIANTS.wache = { id: 'wache', name: 'Wache', weapon: 'falk7', scale: 1, parts: BASE_PARTS };
// What the AI calls its men -> kind. One rifleman in five leads, one in seven carries the long rifle's outfit.
const BY_KIT = { rusher: 'stoss', breacher: 'brecher', gunner: 'schwer' }, BY_WEAPON = { lanze338: 'schuetze', marder308: 'schuetze' };
export function choose({ variant, kit, weapon } = {}) {
  if (KINDS.includes(variant)) return variant; if (BY_KIT[kit]) return BY_KIT[kit]; if (BY_WEAPON[weapon]) return BY_WEAPON[weapon];
  if (kit === undefined && typeof variant !== 'number') return KINDS[0]; const n = (choose.n = (choose.n ?? 0) + 1); return n % 5 === 0 ? 'fuehrer' : n % 7 === 3 ? 'schuetze' : 'posten';
}
export const variant = (id) => VARIANTS[id] ?? VARIANTS.posten;
