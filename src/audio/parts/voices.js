// Effort and pain, for the player (flat) and for enemies (positioned).
export default (audio, ctx) => {
  const say = (id, o) => { if (audio.has(id)) audio.play(id, o); }, { events } = ctx; let lastHurt = -9, breath = null;
  const place = (e) => e?.point ?? e?.pos ?? e?.enemy?.pos ?? e?.enemy?.root?.position;
  events.on('player:hurt', (e) => { const t = audio.ac.currentTime; if (t - lastHurt < 0.45 || !(ctx.player?.health > 0)) return; lastHurt = t; say('voice.player.hurt', { volume: Math.min(1, 0.5 + (e?.amount ?? 10) / 60) }); });
  events.on('player:death', () => say('voice.player.death')); events.on('player:jump', () => { if (Math.random() < 0.5) say('voice.player.effort', { volume: 0.5 }); });
  events.on('player:land', (e) => { if ((e?.speed ?? 0) > 8) say('voice.player.effort'); });
  events.on('hit', (e) => { const p = place(e); if (p && !e.killed && Math.random() < 0.6) say('voice.enemy.hurt', { pos: p }); });
  events.on('kill', (e) => { const p = place(e); if (p && !(e.headshot && Math.random() < 0.6)) say('voice.enemy.death', { pos: p }); });
  return { update() { // laboured breathing below 35 health
    const p = ctx.player, low = ctx.state === 'playing' && p?.alive && p.health < 35; if (low && !breath && audio.has('voice.player.breath')) breath = audio.loop('voice.player.breath', { fadeIn: 0.5 }); else if (!low && breath) { breath.stop(0.8); breath = null; } } };
};
