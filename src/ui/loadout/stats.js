// Numbers for the loadout screen, computed from the real weapon data. Pure functions, no DOM: also used by test.mjs.
// Every bar means "longer is better"; the text next to it shows the real value.
import { WEAPONS, ATTACHMENTS, CATEGORIES, resolveStats } from '../../weapons/data.js';

const RANGE = 60, HEALTH = 100; // metres shown in the distance strip; health of a soldier without armour
const nf = (digits) => new Intl.NumberFormat('de-DE', { minimumFractionDigits: digits, maximumFractionDigits: digits });
const n0 = nf(0), n1 = nf(1), n2 = nf(2);
const up = (from, to) => (v) => (v - from) / (to - from);
const down = (best, worst) => (v) => Math.log(worst / v) / Math.log(worst / best); // for times and angles, where small is good

const fullReload = (s) => { const r = s.reload, k = r.shells; return k ? k.start + k.each * s.mag + k.end : r.tactical; };
const METRICS = [
  { id: 'damage', label: 'Schaden', value: (s) => s.damage * s.pellets, bar: (v) => Math.sqrt(v / 160), text: (v, s) => (s.pellets > 1 ? `${s.pellets} × ${n0.format(s.damage)}` : n0.format(v)) },
  { id: 'rate', label: 'Feuerrate', value: (s) => s.rpm, bar: (v) => Math.sqrt(v / 1000), text: (v) => `${n0.format(v)}/min` },
  { id: 'range', label: 'Volle Wirkung bis', value: (s) => s.falloff.findLast(([, m]) => m >= 0.999)[0], bar: (v) => Math.sqrt(v / 96), text: (v) => `${n0.format(v)} m` },
  { id: 'control', label: 'Rückstoßkontrolle', value: (s) => 1 / (s.recoil.pitch + s.recoil.yaw), bar: (v) => down(0.36, 5)(1 / v), text: (v) => n0.format(100 * clamp(down(0.36, 5)(1 / v))) },
  { id: 'hip', label: 'Streuung aus der Hüfte', less: true, value: (s) => s.spread.hip, bar: down(1.1, 6), text: (v) => `${n1.format(v)}°` },
  { id: 'ads', label: 'Anschlagzeit', less: true, value: (s) => s.adsTime, bar: down(0.13, 0.5), text: (v) => `${n0.format(v * 1000)} ms` },
  { id: 'reload', label: 'Nachladezeit', less: true, value: fullReload, bar: down(1.1, 6), text: (v) => `${n2.format(v)} s` },
  { id: 'mobility', label: 'Beweglichkeit', value: (s) => s.mobility, bar: up(0.75, 1.12), text: (v) => `${n0.format(v * 100)} %` },
];
const clamp = (v) => Math.min(1, Math.max(0.02, v));

export const SLOTS = Object.fromEntries(Object.entries(CATEGORIES).map(([k, c]) => [k, c.name]));
export const PRIMARY = Object.keys(WEAPONS).filter((id) => WEAPONS[id].slot === 'primary'), SECONDARY = Object.keys(WEAPONS).filter((id) => WEAPONS[id].slot === 'secondary');
export const ALL = [...PRIMARY, ...SECONDARY];
export const isPrimary = (id) => WEAPONS[id]?.slot === 'primary';
export const exists = (id) => id in WEAPONS;
export const attachment = (id) => ATTACHMENTS[id];

/** [{ kind, label, options: [id] }] for the attachment strip, in the order of SLOTS. */
export function groups(id) {
  const by = new Map(); for (const a of WEAPONS[id].attachments) { const k = ATTACHMENTS[a]?.kind; if (k) by.set(k, [...(by.get(k) ?? []), a]); }
  return [...new Set([...Object.keys(SLOTS), ...by.keys()])].filter((k) => by.has(k)).map((kind) => ({ kind, label: SLOTS[kind] ?? kind, options: by.get(kind) }));
}
/** Attachments that are valid for the weapon, one per kind. Saved choices may be older than the data. */
export const clean = (id, list) => resolveStats(id, Array.isArray(list) ? list : Object.values(list ?? {})).equipped;
/** Adds or removes an attachment; another one of the same kind makes room. */
export function toggle(id, list, a) { const kind = ATTACHMENTS[a].kind; return clean(id, list.includes(a) ? list.filter((x) => x !== a) : [...list.filter((x) => ATTACHMENTS[x].kind !== kind), a]); }

export function sheet(id, attachments = []) {
  const s = resolveStats(id, attachments);
  return { id, stats: s, rows: METRICS.map((m) => { const value = m.value(s); return { id: m.id, label: m.label, value, bar: clamp(m.bar(value)), text: m.text(value, s) }; }),
    mag: s.mag, reserve: s.reserve, mode: s.action ? 'Repetierer' : s.mode === 'auto' ? 'Automatik' : 'Einzelschuss', suppressed: s.suppressed, hits: hits(s), recoil: recoil(s) };
}
/** Change in percent for every row, "better" says whether it helps the player. */
export function compare(from, to) {
  return to.rows.map((r, i) => { const a = from.rows[i], change = Math.round((r.value / a.value - 1) * 100); return { change: METRICS[i].id === 'control' ? Math.round(100 * (r.bar - a.bar)) : change, better: METRICS[i].less ? r.value < a.value : r.value > a.value, same: Math.abs(r.value / a.value - 1) < 0.004 }; });
}
/** What an attachment does, as short lines: [{ text, good }]. Read from the numbers, so it cannot drift away from the game. */
export function effects(id, a) {
  const base = sheet(id), next = sheet(id, [a]), out = compare(base, next).map((c, i) => (c.same ? null : { text: `${METRICS[i].label}\u00a0${c.change > 0 ? '+' : '−'}${Math.abs(c.change) || 1}${METRICS[i].id === 'control' ? '' : '\u00a0%'}`, good: c.better })).filter(Boolean);
  if (next.mag !== base.mag) out.unshift({ text: `${next.mag} statt ${base.mag} Schuss`, good: next.mag > base.mag });
  if (next.reserve !== base.reserve) out.push({ text: `Reserve ${next.reserve} statt ${base.reserve}`, good: next.reserve > base.reserve });
  if (next.stats.sprintOut !== base.stats.sprintOut) out.push({ text: `${next.stats.sprintOut < base.stats.sprintOut ? 'Schneller' : 'Langsamer'} schussbereit nach dem Sprint`, good: next.stats.sprintOut < base.stats.sprintOut });
  if (next.suppressed) out.unshift({ text: 'Leiser Schuss, kein Mündungsfeuer', good: true });
  if (next.stats.lamp) out.unshift({ text: 'Licht für dunkle Räume', good: true }); if (next.stats.laser) out.push({ text: 'Roter Punkt zeigt, wohin du triffst', good: true });
  return out.sort((x, y) => y.good - x.good);
}

function multiplier(falloff, d) { for (let i = 1; i < falloff.length; i++) { const [d0, m0] = falloff[i - 1], [d1, m1] = falloff[i]; if (d <= d1) return m0 + ((m1 - m0) * (d - d0)) / (d1 - d0 || 1); } return falloff.at(-1)[1]; }
/** Body hits needed by distance: [{ from, to, hits }] in metres. For shotguns: shots with all pellets on target. */
function hits(s) {
  const out = []; for (let d = 0; d < RANGE; d++) { const n = Math.ceil(HEALTH / (s.damage * s.pellets * multiplier(s.falloff, d)) - 1e-6), last = out.at(-1); if (last?.hits === n) last.to = d + 1; else out.push({ from: d, to: d + 1, hits: n }); }
  return out;
}
/** Where ten shots (one for repeaters) climb to when nobody holds against it: [[x, y]] in degrees, x to the right, y up. */
function recoil(s) { const c = s.recoil, out = [[0, 0]]; let x = 0, y = 0; for (let i = 0; i < (s.action ? 1 : Math.min(s.mag, 10) - 1); i++) { const p = c.pattern[i % c.pattern.length]; x -= c.yaw * p[0]; y += c.pitch * p[1]; out.push([x, y]); } return out; }
