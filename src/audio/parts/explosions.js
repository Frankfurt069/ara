// "explosion" carries its own close / mid / far layers through "range".
export default (audio, ctx) => {
  ctx.events.on('explosion', (e) => {
    if (!e?.pos) return; const ear = audio.spatial, d = ear.distance(e.pos.x, e.pos.y, e.pos.z), r = e.radius ?? 6;
    audio.play(e.kind === 'smoke' && audio.has('explosion.smoke') ? 'explosion.smoke' : 'explosion', { pos: e.pos }); if (e.kind === 'smoke') return;
    if (d < 35 && audio.has('explosion.debris')) audio.play('explosion.debris', { pos: e.pos, delay: 0.25 });
    const k = 1 - d / (r * 1.6); if (k > 0) { audio.muffle(0.45 + 0.5 * k, 1.5 + 2.5 * k); if (audio.has('ear.ring')) audio.play('ear.ring', { volume: 0.3 + 0.7 * k }); }
  });
};
