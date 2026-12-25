// Own steps come from events. Enemy steps come from 'enemy:step' {pos,surface,speed}; until one is seen they are derived from movement.
export default (audio, ctx) => {
  const SURFACES = ['concrete', 'metal', 'wood', 'dirt', 'salt', 'glass', 'water', 'fabric', 'flesh'], GAITS = ['walk', 'sprint', 'crouch'], ids = {}, { events } = ctx;
  for (const s of SURFACES) { const base = audio.has(`step.${s}.walk`) ? s : 'concrete'; ids[s] = { land: audio.pick(`land.${s}`, 'land.concrete'), slide: audio.pick(`slide.${s}`, 'slide.concrete') }; for (const g of GAITS) ids[s][g] = audio.pick(`step.${s}.${g}`, `step.${base}.walk`); }
  const row = (s) => ids[s] ?? ids.concrete, gait = (v) => (v > 5.6 ? 'sprint' : v < 2.8 ? 'crouch' : 'walk');
  const under = () => ctx.player?.surface; let known = false;
  events.on('player:step', (e) => { const g = gait(e?.speed ?? 4), id = row(e?.surface)[g]; if (id) audio.play(id); if (audio.has('step.gear')) audio.play('step.gear', { volume: g === 'sprint' ? 1 : g === 'walk' ? 0.5 : 0.25 }); });
  events.on('player:land', (e) => { const id = row(e?.surface ?? under()).land; if (id) audio.play(id, { volume: Math.min(1, 0.35 + (e?.speed ?? 4) / 12) }); });
  events.on('player:slide', () => { const id = row(under()).slide; if (id) audio.play(id); });
  events.on('player:jump', () => { if (audio.has('step.jump')) audio.play('step.jump'); });
  const enemyStep = (pos, surface, speed) => { const id = row(surface)[gait(speed)]; if (id) audio.play(id, { pos }); };
  events.on('enemy:step', (e) => { known = true; if (e?.pos) enemyStep(e.pos, e.surface, e.speed ?? 4); });
  const seen = new WeakMap(), down = new ctx.THREE.Vector3(0, -1, 0), from = new ctx.THREE.Vector3();
  return { update(dt) {
    const list = ctx.ai?.enemies; if (known || !list || ctx.state !== 'playing' || !(dt > 0)) return;
    for (const e of list) {
      const p = e.pos ?? e.root?.position ?? e.character?.root?.position; if (!p || e.alive === false || e.dead) continue;
      let s = seen.get(e); if (!s) { s = { x: p.x, z: p.z, d: 0 }; seen.set(e, s); continue; }
      const m = Math.hypot(p.x - s.x, p.z - s.z); s.x = p.x; s.z = p.z; if (m > 1) continue; s.d += m; const v = m / dt;
      if (s.d > (v > 5.6 ? 2.4 : 1.7)) { s.d = 0; if (audio.spatial.distance(p.x, p.y, p.z) < 26) enemyStep(p, ctx.world?.raycast?.(from.set(p.x, p.y + 0.4, p.z), down, 1)?.surface, v); }
    }
  } };
};
