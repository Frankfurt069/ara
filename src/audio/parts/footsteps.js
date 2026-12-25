// Steps, landings and slides. The player's come from events. Enemy steps follow the feet of the visible soldier (left foot down at phase 0, right at 0.5),
// or the way covered while there is no character; an 'enemy:step' {pos, surface, speed} event replaces both.
// Files: tools/audio/footsteps.py. Ground names that have no files of their own: see ALIAS; anything unknown sounds like concrete.
const SURFACES = ['concrete', 'metal', 'wood', 'dirt', 'salt', 'glass', 'water', 'fabric', 'flesh'], ALIAS = { flesh: 'fabric' }, GAITS = ['walk', 'sprint', 'crouch'];
const NEAR = 30, GEAR = 7; // metres: enemy steps are looked at within NEAR, their equipment is heard within GEAR
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

export default (audio, ctx) => {
  const { events } = ctx, ids = {}, own = { volume: 1, rate: 1 }, other = { pos: null, volume: 1, rate: 1 }, rustle = { volume: 1 }, theirRustle = { pos: null, volume: 1 };
  for (const s of SURFACES) {
    const base = [s, ALIAS[s], 'concrete'].find((n) => n && audio.has(`step.${n}.walk`)) ?? 'concrete', row = (ids[s] = { land: audio.pick(`land.${base}`, 'land.concrete'), slide: audio.pick(`slide.${base}`, 'slide.concrete') });
    for (const g of GAITS) row[g] = audio.pick(`step.${base}.${g}`, `step.${base}.walk`);
  }
  const ground = (s) => ids[s] ?? ids.concrete, hasGear = audio.has('step.gear'), hasJump = audio.has('step.jump');
  let foot = 1, slide = 0, slideRow = null, slideAt = 0, clock = 0, landAt = -1, known = false;

  // ---------- the player ----------
  events.on('player:step', (e) => {
    if (clock - landAt < 0.09) return; // the landing was this step
    const p = ctx.player, v = e?.speed ?? 4.5, low = p?.stance === 'crouch' || p?.stance === 'prone' || v < 2.2, g = low ? 'crouch' : v > 5.6 ? 'sprint' : 'walk', id = ground(e?.surface)[g];
    foot = -foot; own.rate = 1 + foot * 0.014; // nobody's two feet sound the same
    own.volume = low ? clamp(v / 2.4, 0.45, 1) : g === 'walk' ? clamp(0.3 + v / 6.4, 0.6, 1) : 1; if (id) audio.play(id, own); // aiming slows the walk and makes it quieter
    if (hasGear) { rustle.volume = low ? 0.35 : g === 'sprint' ? 1.5 : 0.8; audio.play('step.gear', rustle); }
  });
  events.on('player:land', (e) => {
    const v = e?.speed ?? 5; landAt = clock; own.rate = 1.04 - clamp(v / 150, 0, 0.09); own.volume = clamp(0.28 + v / 9.5, 0.4, 1.15); // a jump on the flat lands with about 5.6 m/s
    const row = ground(e?.surface ?? ctx.player?.surface), id = v < 1.6 ? row.walk : row.land; if (id) audio.play(id, own);
  });
  events.on('player:jump', (e) => {
    const id = ground(ctx.player?.surface).sprint; if (id && !e?.mantle) { own.volume = 0.55; own.rate = 1.06; audio.play(id, own); } // push-off
    if (hasJump) audio.play('step.jump');
  });
  events.on('player:slide', (e) => { slideRow = ground(e?.surface ?? ctx.player?.surface); slideAt = clock; own.volume = clamp(0.5 + (e?.speed ?? 7) / 14, 0.7, 1.1); own.rate = 1; if (slideRow.slide) slide = audio.play(slideRow.slide, own); });
  events.on('player:slide:end', () => {
    if (!slideRow) return; const row = slideRow; slideRow = null; if (clock - slideAt < 0.68) audio.stop(slide, 0.14); slide = 0;
    if (ctx.player?.grounded !== false && row.walk) { own.volume = 0.7; own.rate = 1; audio.play(row.walk, own); } // the foot that catches the body
  });
  const hush = () => { if (slide) audio.stop(slide, 0.1); slide = 0; slideRow = null; };
  events.on('player:death', hush); events.on('player:respawn', hush);

  // ---------- everybody else ----------
  function enemyStep(pos, surface, v, low) {
    const id = ground(surface)[low ? 'crouch' : v > 4.2 ? 'sprint' : 'walk']; if (!id) return; other.pos = pos; other.volume = low ? 1 : clamp(0.45 + v / 6, 0.65, 1); other.rate = 1 + (Math.random() < 0.5 ? -0.012 : 0.012); audio.play(id, other);
    if (hasGear && v > 1 && audio.spatial.distance(pos.x, pos.y, pos.z) < GEAR) { theirRustle.pos = pos; theirRustle.volume = v > 4.2 ? 1.4 : 0.8; audio.play('step.gear', theirRustle); }
  }
  events.on('enemy:step', (e) => { known = true; if (e?.pos) enemyStep(e.pos, e.surface, e.speed ?? 4, !!e.crouched); });
  const seen = new WeakMap(), down = new ctx.THREE.Vector3(0, -1, 0), from = new ctx.THREE.Vector3();
  return { update(dt) {
    if (dt > 0) clock += dt;
    const list = ctx.ai?.enemies; if (known || !list || ctx.state !== 'playing' || !(dt > 0)) return;
    for (let i = 0; i < list.length; i++) {
      const e = list[i], p = e.pos ?? e.root?.position; if (!p || e.alive === false || e.dead) continue;
      let s = seen.get(e); if (!s) { s = { x: p.x, y: p.y, z: p.z, way: 0, half: -1, v: 0 }; seen.set(e, s); continue; }
      const m = Math.hypot(p.x - s.x, p.z - s.z), jump = m > 1 || Math.abs(p.y - s.y) > 1; s.x = p.x; s.y = p.y; s.z = p.z; if (jump) { s.way = 0; s.half = -1; continue; } // put somewhere else
      s.v += (m / dt - s.v) * Math.min(1, dt * 12); const v = s.v; s.way += m; if (v < 0.5) { s.half = -1; continue; }
      const phase = e.body?.character?.motionState?.phase; let hit;
      if (phase >= 0) { const half = phase < 0.5 ? 0 : 1; hit = s.half >= 0 && half !== s.half; s.half = half; } else hit = s.way > 0.35 + 0.28 * v;
      if (!hit || s.way < 0.3) continue; s.way = 0;
      if (audio.spatial.distance(p.x, p.y, p.z) < NEAR) enemyStep(p, ctx.world?.raycast?.(from.set(p.x, p.y + 0.4, p.z), down, 1)?.surface, v, !!e.crouched);
    }
  } };
};
