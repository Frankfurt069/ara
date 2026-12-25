// Bullet hits, ricochets, casings and near misses. Listens to ctx.fx, so nobody else has to play these.
export default (audio, ctx) => {
  const ids = {}, casing = {}, { Vector3 } = ctx.THREE, down = new Vector3(0, -1, 0), at = new Vector3();
  for (const s of ['concrete', 'metal', 'wood', 'dirt', 'salt', 'glass', 'water', 'flesh', 'fabric']) { ids[s] = audio.pick(`impact.${s}`, 'impact.concrete'); casing[s] = audio.pick(`casing.${s}`, 'casing.concrete'); }
  const RING = { metal: 0.3, concrete: 0.14 }; let lastRing = 0, lastWhiz = 0;
  audio.tap('fx', 'impact', (point, normal, surface) => {
    if (!point) return; const id = ids[surface] ?? ids.concrete; if (id) audio.play(id, { pos: point });
    const t = audio.ac.currentTime; if (t - lastRing > 0.12 && Math.random() < (RING[surface] ?? 0) && audio.has('impact.ricochet')) { lastRing = t; audio.play('impact.ricochet', { pos: point, delay: 0.015 }); }
  });
  audio.tap('fx', 'shell', (pos, vel) => {
    if (!pos) return; at.copy(pos); if (vel) at.addScaledVector(vel, 0.25);
    const hit = ctx.world?.raycast?.(at, down, 6), h = hit?.distance ?? 1.4, id = casing[hit?.surface ?? 'concrete']; at.y -= h; // free fall gives the delay
    if (id) audio.play(id, { pos: at, delay: Math.sqrt((2 * h) / 9.8) + 0.05 });
  });
  // A shot that passes within 3 m of the ears cracks where it is closest.
  ctx.events.on('enemy:fire', (e) => {
    const now = audio.ac.currentTime; if (!e?.pos || !e.dir || now - lastWhiz < 0.07 || !audio.has('bullet.whiz')) return; const ear = audio.spatial;
    const along = (ear.x - e.pos.x) * e.dir.x + (ear.y - e.pos.y) * e.dir.y + (ear.z - e.pos.z) * e.dir.z; if (along < 4) return;
    at.copy(e.pos).addScaledVector(e.dir, along); const miss = ear.distance(at.x, at.y, at.z); if (miss > 3) return;
    const wall = ctx.world?.raycast?.(e.pos, e.dir, along); if (wall) return; lastWhiz = now; audio.play('bullet.whiz', { pos: at, volume: 1 - miss * 0.22, delay: along / 850 });
  });
};
