// The numbers of "Schichtdienst". Pure: wavePlan(round, limit) always gives the same answer, checked in test/waves.mjs.
const NAMES = ['Frühschicht', 'Spätschicht', 'Nachtschicht'];
const LEVELS = ['rekrut', 'soldat', 'veteran', 'elite'];
const ACTIVE_LIMIT = { low: 7, medium: 9, high: 12, ultra: 14 };

/** How many soldiers may be on the map at once at this picture quality. */
export const activeLimit = (quality) => ACTIVE_LIMIT[quality] ?? 12;

/** -> { round, name, kind: 'normal' | 'akkord' | 'schwerlast', total, active, interval, toughness, kits: { rifle, rusher, breacher, gunner } } */
export function wavePlan(round, limit = 12) {
  const n = Math.max(1, Math.floor(round));
  const plan = {
    round: n, kind: 'normal', name: NAMES[(n - 1) % NAMES.length],
    total: Math.min(42, Math.round(5 + (n - 1) * 2.2)), active: Math.min(limit, Math.round(3 + n * 0.75)),
    interval: Math.max(0.6, 2.4 - n * 0.14), toughness: Math.min(1.8, 1 + (n - 1) * 0.05),
    kits: { rifle: 10, rusher: n > 1 ? 3 + Math.min(4, n * 0.4) : 0, breacher: n > 3 ? 2 : 0, gunner: n > 4 ? 1 + Math.min(2, n * 0.15) : 0 },
  };
  if (n % 10 === 0 || n % 10 === 5) { // few, but heavy
    plan.kind = 'schwerlast'; plan.name = 'Schwerlast'; plan.total = Math.max(5, Math.round(plan.total * 0.6)); plan.active = Math.max(3, Math.round(plan.active * 0.7));
    plan.toughness = Math.min(2.2, plan.toughness * 1.3); plan.kits = { rifle: 2, rusher: 0, breacher: 4, gunner: 4 };
  } else if (n > 2 && n % 5 === 3) { // many, quick and light
    plan.kind = 'akkord'; plan.name = 'Akkord'; plan.total = Math.min(46, Math.round(plan.total * 1.3)); plan.active = Math.min(limit, plan.active + 2);
    plan.interval *= 0.6; plan.toughness *= 0.75; plan.kits = { rifle: 1, rusher: 10, breacher: 0, gunner: 0 };
  }
  return plan;
}

export function pickKit(kits, random) {
  let sum = 0, last = 'rifle';
  for (const k in kits) sum += kits[k];
  let r = random() * sum;
  for (const k in kits) { if (!(kits[k] > 0)) continue; last = k; if ((r -= kits[k]) < 0) return k; }
  return last;
}

/** The soldiers get one step sharper after every six rounds, starting from the difficulty in the settings. */
export function levelFor(base, round) {
  const start = Math.max(0, LEVELS.indexOf(base));
  return LEVELS[Math.min(LEVELS.length - 1, start + Math.floor((round - 1) / 6))];
}
