// The attachments as data. Pure, no three.js: used by the game, the loadout screen and tests in node. Rules: docs/ARSENAL.md.
//   kind     one of CATEGORIES; a weapon carries at most one part per kind
//   mul/add  change stats by path ('range' stretches the damage falloff), set writes stats. Every part gives something and costs something.
//   sight    aiming devices only: steps = magnifications to switch between with the wheel, fov = field of view of the weapon picture while aiming
//            (null = as with open sights), sens = mouse speed per step, tilt = the weapon is rolled over to look through it
//   plus/minus  short texts for the loadout screen
export const CATEGORIES = {
  optic: { name: 'Visier', socket: 'optic' }, canted: { name: 'Zweitvisier', socket: 'canted' }, muzzle: { name: 'Mündung', socket: 'muzzle' }, barrel: { name: 'Lauf', socket: 'barrel' },
  under: { name: 'Vorderschaft', socket: 'under' }, side: { name: 'Seitenschiene', socket: 'side' }, magazine: { name: 'Magazin', socket: 'mag' }, stock: { name: 'Schulterstütze', socket: 'stock' },
};
export const KINDS = Object.keys(CATEGORIES);
export const ATTACHMENTS = {
  kimme: { name: 'Kimme und Korn', kind: 'optic', sight: { steps: [1] }, mul: { adsTime: 0.95, sprintOut: 0.95 }, add: { 'spread.ads': 0.06 }, plus: 'Schnellster Anschlag', minus: 'Gröber zu zielen' },
  punkt: { name: 'Rotpunkt', kind: 'optic', sight: { steps: [1], folds: true }, mul: { 'recoil.ads': 0.92, adsTime: 1.03 }, plus: 'Freies Sichtfeld, ruhiges Ziel', minus: 'Etwas langsamer im Anschlag' },
  ring: { name: 'Ringvisier', kind: 'optic', sight: { steps: [1], folds: true }, mul: { 'recoil.ads': 0.87, adsTime: 1.07 }, plus: 'Sehr ruhig bei Dauerfeuer', minus: 'Schwerer als der Rotpunkt' },
  prisma3: { name: 'Prisma 3×', kind: 'optic', sight: { steps: [3], fov: 34, sens: [0.46] }, mul: { 'spread.ads': 0.7, adsTime: 1.14, mobility: 0.99 }, plus: 'Dreifache Vergrößerung', minus: 'Enges Sehfeld' },
  stufe6: { name: 'Stufe 1–6×', kind: 'optic', sight: { steps: [1, 6], fov: 32, sens: [0.8, 0.26] }, mul: { 'spread.ads': 0.6, adsTime: 1.22, mobility: 0.98 }, plus: 'Mausrad wechselt zwischen 1× und 6×', minus: 'Langsam im Anschlag' },
  fern8: { name: 'Fernrohr 8×', kind: 'optic', sight: { steps: [8], fov: 30, sens: [0.2] }, mul: { 'spread.ads': 0.4, adsTime: 1.3, sprintOut: 1.12, mobility: 0.97 }, plus: 'Achtfache Vergrößerung', minus: 'Nah kaum zu gebrauchen' },
  schraeg: { name: 'Schrägvisier', kind: 'canted', sight: { steps: [1], tilt: true }, mul: { adsTime: 1.03, mobility: 0.985 }, plus: 'Mausrad wechselt auf den Nahpunkt', minus: 'Zusätzliches Gewicht' },
  daempfer: { name: 'Schalldämpfer', kind: 'muzzle', mul: { 'recoil.pitch': 0.95, range: 0.88, adsTime: 1.07 }, set: { suppressed: true }, plus: 'Leise, kein Mündungsfeuer', minus: 'Weniger Reichweite' },
  bremse: { name: 'Mündungsbremse', kind: 'muzzle', mul: { 'recoil.pitch': 0.78, adsTime: 1.05, 'spread.hip': 1.1 }, plus: 'Steigt deutlich weniger', minus: 'Mehr Streuung aus der Hüfte' },
  kompensator: { name: 'Kompensator', kind: 'muzzle', mul: { 'recoil.yaw': 0.7, 'recoil.pitch': 0.93, adsTime: 1.05 }, plus: 'Wandert kaum zur Seite', minus: 'Etwas langsamer im Anschlag' },
  griff_senkrecht: { name: 'Senkrechtgriff', kind: 'under', mul: { 'recoil.pitch': 0.88, sprintOut: 1.1 }, plus: 'Weniger Rückstoß', minus: 'Nach dem Sprint später bereit' },
  griff_schraeg: { name: 'Schräggriff', kind: 'under', mul: { adsTime: 0.92, 'recoil.yaw': 0.92, 'spread.hip': 1.1 }, plus: 'Schneller im Anschlag', minus: 'Mehr Streuung aus der Hüfte' },
  zweibein: { name: 'Zweibein', kind: 'under', mul: { 'recoil.pitch': 0.8, 'spread.ads': 0.8, adsTime: 1.06, mobility: 0.96 }, set: { bipod: true }, plus: 'Sehr ruhig bei gezielten Schüssen', minus: 'Schwer und sperrig' },
  laser: { name: 'Laser', kind: 'side', mul: { 'spread.hip': 0.74, adsTime: 1.03 }, set: { laser: true }, plus: 'Treffsicher aus der Hüfte', minus: 'Strahl ist für Gegner sichtbar' },
  lampe: { name: 'Waffenlampe', kind: 'side', mul: { sprintOut: 0.9, mobility: 0.985 }, set: { lamp: true }, plus: 'Licht in dunklen Räumen', minus: 'Verrät deine Stellung' },
  gross: { name: 'Großmagazin', kind: 'magazine', mul: { 'reload.tactical': 1.14, 'reload.empty': 1.14, 'reload.shells.end': 1.1, adsTime: 1.04, mobility: 0.97 }, big: true, plus: 'Mehr Schuss vor dem Nachladen', minus: 'Langsamer nachladen und bewegen' },
  schnell: { name: 'Schnellmagazin', kind: 'magazine', mul: { 'reload.tactical': 0.8, 'reload.empty': 0.8, 'reload.shells.start': 0.8, 'reload.shells.each': 0.8, reserve: 0.8 }, plus: 'Ein Fünftel schneller nachladen', minus: 'Weniger Reserve' },
  leicht: { name: 'Leichter Schaft', kind: 'stock', mul: { adsTime: 0.92, mobility: 1.03, 'recoil.pitch': 1.1 }, plus: 'Beweglich und schnell oben', minus: 'Mehr Rückstoß' },
  schwer: { name: 'Schwerer Schaft', kind: 'stock', mul: { 'recoil.pitch': 0.88, 'recoil.yaw': 0.9, adsTime: 1.07, mobility: 0.97 }, plus: 'Liegt ruhig an der Schulter', minus: 'Träge' },
  kurz: { name: 'Kurzer Lauf', kind: 'barrel', mul: { adsTime: 0.9, 'spread.hip': 0.93, mobility: 1.02, range: 0.8 }, plus: 'Handlich in engen Räumen', minus: 'Verliert früher an Wirkung' },
  lang: { name: 'Langer Lauf', kind: 'barrel', mul: { range: 1.2, 'spread.ads': 0.8, adsTime: 1.08, sprintOut: 1.06 }, plus: 'Mehr Reichweite', minus: 'Langsamer im Anschlag' },
};
// Finishes change only the look. Each weapon has all three; what they look like on it is up to the weapon.
export const FINISHES = { werk: { name: 'Werk', text: 'Ab Werk, mit Gebrauchsspuren' }, sand: { name: 'Sand', text: 'Sandfarben überlackiert, an Kanten abgeplatzt' }, salz: { name: 'Salz', text: 'Von der Seeluft gebleicht und angerostet' } };
export const DEFAULT_FINISH = 'werk';
// Ids of the first version, still present in saved settings.
export const ALIASES = { schalldaempfer: 'daempfer', muendungsbremse: 'bremse', langlauf: 'lang', kurzlauf: 'kurz', vordergriff: 'griff_senkrecht', schnellmagazin: 'schnell', grossmagazin: 'gross', roehre: 'gross', choke: 'kompensator' };
