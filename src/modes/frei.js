// Free roam: no goal, no end. Used by tests (?mode=frei, ?noai=1) and when the AI system is missing.
export const info = { id: 'frei', order: 90, name: 'Rundgang', text: 'Sieh dir das Salzwerk in Ruhe an.', hidden: true, spawnsEnemies: false };

export function create(match) {
  return {
    start() { match.setPhase('free'); match.hud.objective = 'Sieh dich um'; },
    playerDied() { match.hud.respawnIn = 3; match.after(3, () => match.respawnPlayer()); },
  };
}
