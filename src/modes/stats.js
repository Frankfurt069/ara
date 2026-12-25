// Counts what the player does and gives the basic points for kills. Medals, streak bonuses and XP belong to progress.js.
export const POINTS = { kill: 100, headshot: 50, melee: 50, explosive: 25 };
const EXPLOSIVE = new Set(['granate', 'frag', 'explosion']);

export function trackStats(match) {
  const stats = { time: 0, kills: 0, headshots: 0, melee: 0, explosive: 0, deaths: 0, shots: 0, hits: 0, damageDealt: 0, damageTaken: 0, streak: 0, bestStreak: 0, byWeapon: {} };
  // Weapons report the hits of a round just before its weapon:fire, all in one go. A shotgun blast counts as one hit.
  let struck = false;
  match.on('hit', (e) => { struck = true; stats.damageDealt += e?.damage ?? 0; });
  match.on('weapon:fire', () => { stats.shots++; if (struck) stats.hits++; struck = false; });
  match.on('player:hurt', (e) => { stats.damageTaken += e?.amount ?? 0; });
  match.on('player:death', () => { stats.deaths++; stats.streak = 0; });
  match.on('kill', (e) => {
    const id = (typeof e?.weapon === 'string' ? e.weapon : e?.weapon?.id) ?? 'unbekannt';
    stats.kills++; stats.streak++; stats.bestStreak = Math.max(stats.bestStreak, stats.streak); stats.byWeapon[id] = (stats.byWeapon[id] ?? 0) + 1;
    if (id === 'debug') return;
    match.addScore(POINTS.kill, 'kill', e);
    if (e?.headshot) { stats.headshots++; match.addScore(POINTS.headshot, 'headshot', e); }
    if (id === 'melee') { stats.melee++; match.addScore(POINTS.melee, 'melee', e); }
    if (EXPLOSIVE.has(id)) { stats.explosive++; match.addScore(POINTS.explosive, 'explosive', e); }
  });
  return stats;
}
