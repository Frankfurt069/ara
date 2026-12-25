// German words for ids of the game, and the sentences built from them.
const SOLDIERS = { rifle: 'Schütze', rusher: 'Stürmer', breacher: 'Flintenschütze', gunner: 'MG-Schütze' };
const OTHER = { granate: 'Granate', frag: 'Granate', explosion: 'Sprengladung', melee: 'Nahkampf', sturz: 'Sturz', debug: 'Sonstige', unbekannt: 'Sonstige' };
const LEVELS = { rekrut: 'Rekrut', soldat: 'Soldat', veteran: 'Veteran', elite: 'Elite' };
const pc = new Intl.NumberFormat('de-DE', { style: 'percent', maximumFractionDigits: 0 }), one = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export const percent = (x) => pc.format(Number.isFinite(x) ? x : 0);
export const metres = (m) => (m >= 1000 ? `${one.format(m / 1000)} km` : `${Math.round(m || 0)} m`);
export const count = (n, single, plural) => `${n} ${n === 1 ? single : plural}`;
export const level = (id) => LEVELS[id] ?? '';
export function weapon(ui, id) { const key = typeof id === 'string' ? id : id?.id; return OTHER[key] ?? ui.names.weaponName(id) ?? ''; }

/** What the death screen says: { how, who, detail: [..] }. `e` is the payload of player:death. */
export function deathWords(ui, e = {}) {
  const info = e.info ?? {}, id = e.weapon ?? info.weapon ?? null, killer = e.killer ?? info.enemy ?? null;
  const kind = e.kind ?? (id === 'granate' || id === 'frag' ? 'blast' : info.part === 'head' ? 'head' : id === 'sturz' ? 'fall' : 'bullet');
  const from = e.fromPos, p = ui.ctx.player?.pos, far = e.distance || (from && p ? Math.hypot(from.x - p.x, from.z - p.z) : 0), detail = [];
  if (kind === 'fall') return { how: 'Zu tief gefallen', who: 'Sturz', detail };
  if (!killer && kind === 'blast') return { how: 'Gefallen durch', who: 'Eigene Granate', detail };
  if (!killer) return { how: 'Ausgefallen', who: 'Du bist gefallen', detail };
  const name = typeof killer.name === 'string' && killer.name ? killer.name : SOLDIERS[killer.kitName ?? killer.kit] ?? 'Wachmann';
  if (id) detail.push(weapon(ui, id)); if (kind === 'head' || e.headshot) detail.push('Kopftreffer'); if (far >= 1 && kind !== 'blast') detail.push(metres(far));
  return { how: 'Ausgeschaltet von', who: name, detail };
}
