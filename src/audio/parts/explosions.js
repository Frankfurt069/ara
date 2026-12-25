// "explosion" carries its own close / mid / far layers through "range".
export default (audio, ctx) => {
  ctx.events.on('explosion', (e) => {
    if (!e?.pos) return; const ear = audio.spatial, d = ear.distance(e.pos.x, e.pos.y, e.pos.z), r = e.radius ?? 6;
    audio.play('explosion', { pos: e.pos });
    if (d < 35 && audio.has('explosion.debris')) audio.play('explosion.debris', { pos: e.pos, delay: 0.25 });
    const k = 1 - d / (r * 1.6); if (k > 0) { audio.muffle(0.45 + 0.5 * k, 1.5 + 2.5 * k); if (audio.has('ear.ring')) audio.play('ear.ring', { volume: 0.3 + 0.7 * k }); }
  });
  audio.tap('fx', 'smoke', (pos) => { if (pos && audio.has('smoke.hiss')) audio.play('smoke.hiss', { pos }); });
  ctx.events.on('grenade:bounce', (e) => { if (e?.pos && audio.has('grenade.bounce')) audio.play('grenade.bounce', { pos: e.pos, volume: Math.min(1, (e.speed ?? 3) / 7) }); });
};
