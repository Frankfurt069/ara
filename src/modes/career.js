// The service record of the player, kept in the browser: experience, levels, ranks, weapons, tasks. Pure data and rules, no events and no page.
// Everything in the game is unlocked from the start; levels are for the pride only.
const KEY = 'ara.career.v1';
export const MAX_LEVEL = 60;
const RANKS = ['Neuling', 'Helfer', 'Posten', 'Streife', 'Truppführer', 'Vorarbeiter', 'Schichtführer', 'Wachleiter', 'Steiger', 'Obersteiger', 'Betriebsleiter', 'Werksdirektor'];
const SIDEARMS = new Set(['dorn45', 'hammer44']), SHARP = new Set(['lanze338', 'marder308']);

/** Experience from one level to the next. */
export const need = (level) => 600 + level * 200;
/** xp -> { level, rank, tier 0..11, into, of, share 0..1, max } */
export function levelOf(xp) {
  let level = 1, left = Math.max(0, Math.floor(xp || 0));
  while (level < MAX_LEVEL && left >= need(level)) { left -= need(level); level++; }
  const max = level >= MAX_LEVEL, of = max ? 0 : need(level), tier = Math.min(RANKS.length - 1, Math.floor((level - 1) / 5));
  return { level, tier, rank: RANKS[tier], into: max ? 0 : left, of, share: max ? 1 : left / of, max };
}

/** Tasks. steps: the goals one after the other; value(career) is the count so far. */
export const TASKS = [
  { id: 'kopf', name: 'Ruhige Hand', text: (n) => `Schalte ${n} Gegner mit einem Kopftreffer aus`, steps: [10, 50, 200, 500], value: (c) => c.count.headshots },
  { id: 'weit', name: 'Weitblick', text: (n) => `Schalte ${n} Gegner aus mehr als 35 Metern aus`, steps: [5, 25, 100, 300], value: (c) => c.count.far },
  { id: 'granate', name: 'Wurfdienst', text: (n) => `Schalte ${n} Gegner mit Granaten aus`, steps: [3, 20, 75, 200], value: (c) => c.count.explosive },
  { id: 'nah', name: 'Handarbeit', text: (n) => `Schalte ${n} Gegner im Nahkampf aus`, steps: [3, 15, 50, 150], value: (c) => c.count.melee },
  { id: 'seite', name: 'Zweite Wahl', text: (n) => `Schalte ${n} Gegner mit Pistole oder Revolver aus`, steps: [10, 50, 150, 400], value: (c) => c.count.sidearm },
  { id: 'praezise', name: 'Ein Schuss genügt', text: (n) => `Schalte ${n} Gegner mit Lanze 338 oder Marder 308 aus`, steps: [10, 50, 150, 400], value: (c) => c.count.sharp },
  { id: 'serie', name: 'Unaufhaltsam', text: (n) => `Schalte ${n} Gegner aus, ohne selbst auszufallen`, steps: [5, 10, 20, 35], value: (c) => c.count.streak },
  { id: 'vielseitig', name: 'Volle Kiste', text: (n) => `Schalte mit ${n} verschiedenen Waffen je 10 Gegner aus`, steps: [3, 6, 10], value: (c) => Object.entries(c.weapons).filter(([id, w]) => GUNS.has(id) && w.kills >= 10).length },
  { id: 'sieg', name: 'Schicht übernommen', text: (n) => `Gewinne ${n} ${n === 1 ? 'Einsatz' : 'Einsätze'} im Schichtwechsel`, steps: [1, 10, 30, 100], value: (c) => c.count.wins },
  { id: 'hilfe', name: 'Teamarbeit', text: (n) => `Hilf ${n}-mal bei einem Abschuss`, steps: [5, 30, 100, 300], value: (c) => c.count.assists },
  { id: 'schicht', name: 'Überstunden', text: (n) => `Überstehe Schicht ${n} im Schichtdienst`, steps: [3, 7, 12, 20], value: (c) => c.count.round },
  { id: 'sauber', name: 'Ohne Kratzer', text: (n) => `Überstehe ${n} ${n === 1 ? 'Schicht' : 'Schichten'} ohne Schaden`, steps: [1, 5, 20, 50], value: (c) => c.count.flawless },
];
const GUNS = new Set(['falk7', 'wespe9', 'brecher12', 'lanze338', 'amboss6', 'dorn45', 'keiler762', 'natter57', 'marder308', 'hammer44']);
const REWARD = [400, 1000, 2500, 5000];

/** -> [{ id, name, text, value, goal, share, step, steps, reward, done }] in the order of TASKS */
export const tasks = (career) => TASKS.map((t) => {
  const step = Math.min(t.steps.length, career.tasks[t.id] ?? 0), done = step >= t.steps.length, goal = t.steps[Math.min(step, t.steps.length - 1)], value = t.value(career);
  return { id: t.id, name: t.name, text: t.text(goal), value: Math.min(value, goal), goal, share: done ? 1 : Math.min(1, value / goal), step, steps: t.steps.length, reward: done ? 0 : REWARD[step], done };
});
/** The tasks that are closest to being finished. */
export const nextTasks = (career, n = 3) => tasks(career).filter((t) => !t.done).sort((a, b) => b.share - a.share).slice(0, n);

const COUNT = { matches: 0, wins: 0, losses: 0, time: 0, kills: 0, headshots: 0, melee: 0, explosive: 0, far: 0, sidearm: 0, sharp: 0, deaths: 0, assists: 0, streak: 0, round: 0, flawless: 0, shots: 0, hits: 0 };
const number = (x) => (Number.isFinite(x) && x > 0 ? x : 0);
/** Whatever the storage holds becomes a complete, valid record. */
export function repair(raw) {
  const c = raw && typeof raw === 'object' ? raw : {}, count = {}, weapons = {}, done = {};
  for (const k in COUNT) count[k] = number(c.count?.[k]);
  for (const [id, w] of Object.entries(c.weapons ?? {})) weapons[id] = { kills: number(w?.kills), headshots: number(w?.headshots), shots: number(w?.shots), hits: number(w?.hits) };
  for (const t of TASKS) done[t.id] = Math.min(t.steps.length, Math.floor(number(c.tasks?.[t.id])));
  return { xp: number(c.xp), count, weapons, tasks: done };
}
export function load() { try { return repair(JSON.parse(globalThis.localStorage?.getItem(KEY) || '{}')); } catch { return repair(null); } }
export function save(career) { try { globalThis.localStorage?.setItem(KEY, JSON.stringify(career)); return true; } catch { return false; } }

/** One kill into the record. */
export function addKill(career, { weapon, headshot, distance = 0 }) {
  const { count } = career, w = weaponOf(career, weapon); w.kills++; count.kills++;
  if (headshot) { w.headshots++; count.headshots++; }
  if (weapon === 'melee') count.melee++; if (weapon === 'granate' || weapon === 'frag' || weapon === 'explosion') count.explosive++;
  if (GUNS.has(weapon) && distance > 35) count.far++; if (SIDEARMS.has(weapon)) count.sidearm++; if (SHARP.has(weapon)) count.sharp++;
}
export const weaponOf = (career, id) => (career.weapons[id] ??= { kills: 0, headshots: 0, shots: 0, hits: 0 });
/** Finishes every task whose goal is reached. -> [{ name, text, reward }] */
export function settle(career) {
  const out = [];
  for (const t of TASKS) { const value = t.value(career); let step = career.tasks[t.id] ?? 0; while (step < t.steps.length && value >= t.steps[step]) { out.push({ id: t.id, name: t.name, text: t.text(t.steps[step]), reward: REWARD[step] }); career.xp += REWARD[step]; step++; } career.tasks[t.id] = step; }
  return out;
}
