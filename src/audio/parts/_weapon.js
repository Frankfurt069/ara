// Entries use bus "weapons"; the own shot is moved to the bus "own", so it is never crowded out by others.
// Shared by rifle.js, smg.js and heavy.js: "<weapon>.fire", and "<weapon>.fire_suppressed" when it exists.
// Own shot: no position, layers with view "own". Other shooters: positioned, view "world".
export function wireWeapons(audio, ctx, weapons, { fallback = null } = {}) {
  const ids = new Map(weapons.map((w) => [w, w + '.fire'])), quiet = new Map(weapons.map((w) => [w, audio.has(w + '.fire_suppressed') ? w + '.fire_suppressed' : null]));
  const OWN = { bus: 'own' }, OWN_QUIET = { bus: 'own', volume: 0.4 }, name = (w) => (typeof w === 'object' && w ? w.id : w);
  ctx.events.on('weapon:fire', (e) => {
    const w = name(e?.weapon), id = ids.get(w); if (!id) return;
    if (e.suppressed && quiet.get(w)) audio.play(quiet.get(w), OWN); else audio.play(id, e.suppressed ? OWN_QUIET : OWN);
  });
  // `fallback` answers for enemies whose weapon has no sound of its own.
  ctx.events.on('enemy:fire', (e) => { if (!e?.pos) return; const w = name(e.weapon), id = ids.get(w) ?? (fallback && !audio.has(w + '.fire') ? fallback : null); if (id) audio.play(id, { pos: e.pos, key: e.enemy ?? null }); });
}
