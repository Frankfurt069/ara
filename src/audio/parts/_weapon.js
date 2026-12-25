// Shared by rifle.js, smg.js and heavy.js: one sound id per weapon, "<weapon>.fire".
// Own shot: no position, layers with view "own". Other shooters: positioned, view "world".
export function wireWeapons(audio, ctx, weapons, { fallback = false } = {}) {
  const ids = new Map(weapons.map((w) => [w, w + '.fire']));
  const idOf = (w) => ids.get(typeof w === 'object' && w ? w.id : w) ?? (fallback && !w ? ids.values().next().value : null);
  ctx.events.on('weapon:fire', (e) => { const id = idOf(e?.weapon); if (id) audio.play(id); });
  ctx.events.on('enemy:fire', (e) => { const id = idOf(e?.weapon); if (id && e?.pos) audio.play(id, { pos: e.pos, key: e.enemy ?? null }); });
}
