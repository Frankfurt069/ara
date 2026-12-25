// Bullet hits, ricochets, casings and near misses. Listens to ctx.fx and to 'enemy:fire', so nobody else has to play these.
const SURFACES = ['concrete', 'metal', 'wood', 'dirt', 'salt', 'glass', 'water', 'flesh', 'fabric'], HARD = new Set(['concrete', 'metal', 'wood', 'glass']);
const SKIP = { metal: 0.26, concrete: 0.13, salt: 0.05, dirt: 0.03, water: 0.06 }; // chance that a round skips off
const CASE_RATE = { pistol: 1.12, smg: 1.1, rifle: 1, lmg: 0.93, sniper: 0.8 }; // bigger brass rings lower
const SLOW = new Set(['wespe9', 'dorn45', 'brecher12']); // below the speed of sound at range: no shock wave, only torn air
const EARSHOT = 4, SHELL_EARSHOT = 14, G = 9.81;

export default (audio, ctx) => {
  const ids = {}, casing = {}, { Vector3 } = ctx.THREE, down = new Vector3(0, -1, 0), at = new Vector3(), d = new Vector3(), ear = audio.spatial, now = () => audio.ac.currentTime;
  for (const s of SURFACES) { ids[s] = audio.pick(`impact.${s}`, 'impact.concrete'); casing[s] = audio.pick(`casing.${s}`, 'casing.concrete'); }
  const hull = { hard: audio.pick('casing.hull_hard', 'casing.concrete'), soft: audio.pick('casing.hull_soft', 'casing.dirt') }, slowId = audio.pick('bullet.zip', 'bullet.whiz'), fastId = audio.pick('bullet.whiz', 'bullet.zip');
  const hit = { pos: null, volume: 1, delay: 0 }, skip = { pos: null, delay: 0.012 }, drop = { pos: at, delay: 0, rate: 1 }, own = { volume: 0.55, rate: 0.92 }; // reused, the engine reads them at once

  // A shell load or a wall shot through gives several hits in the same moment: the first at full level, two more as a scatter behind it.
  let tick = -1, inTick = 0, lastSkip = 0;
  audio.tap('fx', 'impact', (point, normal, surface) => {
    if (!point) return; const id = ids[surface] ?? ids.concrete, t = now(); if (!id) return;
    if (t - tick > 0.004) { tick = t; inTick = 0; } if (++inTick > 3) return;
    hit.pos = point; hit.volume = inTick === 1 ? 1 : 0.55; hit.delay = inTick === 1 ? 0 : 0.007 * inTick + Math.random() * 0.02; audio.play(id, hit);
    let chance = SKIP[surface] ?? 0; if (!chance || t - lastSkip < 0.18) return;
    if (normal) { d.set(point.x - ear.x, point.y - ear.y, point.z - ear.z); const flat = Math.abs(d.dot(normal)) / Math.max(0.01, d.length()); chance *= flat < 0.35 ? 2.4 : flat < 0.65 ? 1 : 0.35; } // grazing hits skip, square ones rarely
    if (Math.random() < chance) { lastSkip = t; skip.pos = point; audio.play('impact.ricochet', skip); }
  });
  audio.tap('fx', 'blood', (point) => { if (point && ids.flesh) { hit.pos = point; hit.volume = 1; hit.delay = 0; audio.play(ids.flesh, hit); } }); // body hits skip fx.impact

  audio.tap('fx', 'shell', (pos, vel, kind) => {
    if (!pos || ear.distance(pos.x, pos.y, pos.z) > SHELL_EARSHOT) return; at.copy(pos); const up = vel?.y ?? 0;
    if (vel) { at.x += vel.x * 0.35; at.z += vel.z * 0.35; }
    const floor = ctx.world?.raycast?.(at, down, 8), h = floor?.distance ?? 1.4, surface = floor?.surface ?? 'concrete', id = kind === 'shotgun' ? (HARD.has(surface) ? hull.hard : hull.soft) : casing[surface] ?? casing.concrete;
    at.y -= h; drop.delay = (up + Math.sqrt(Math.max(0, up * up + 2 * G * h))) / G; drop.rate = CASE_RATE[kind] ?? 1; if (id) audio.play(id, drop);
  });

  // Near misses. The sound is placed where the round is closest to the ears and then moves on along its path.
  const movers = Array.from({ length: 6 }, () => ({ x: 0, y: 0, z: 0, dx: 0, dy: 0, dz: 0, from: 0, to: 0 })), pass = { follow: null, volume: 1, delay: 0 }; let next = 0, lastPass = -1, hurtAt = -1, waiting = false; const wFrom = new Vector3(), wDir = new Vector3();
  function flyby(from, dir, weapon) {
    const t = now(); if (t - lastPass < 0.045 || t - hurtAt < 0.004) return false; // a round that hit does not fly past
    const along = (ear.x - from.x) * dir.x + (ear.y - from.y) * dir.y + (ear.z - from.z) * dir.z; if (along < 3) return false;
    at.copy(from).addScaledVector(dir, along); const miss = ear.distance(at.x, at.y, at.z); if (miss > EARSHOT) return false;
    if (ctx.world?.raycast?.(from, dir, along - 0.2)) return false; // it hit something before it got here
    const slow = SLOW.has(weapon), id = slow ? slowId : fastId; if (!id) return false;
    const m = movers[next]; next = (next + 1) % movers.length; m.x = at.x - dir.x * 1.2; m.y = at.y - dir.y * 1.2; m.z = at.z - dir.z * 1.2; m.dx = dir.x; m.dy = dir.y; m.dz = dir.z;
    pass.follow = m; pass.delay = along / (slow ? 330 : 820); pass.volume = 1 - 0.17 * miss; m.from = t + pass.delay; m.to = m.from + 0.35; lastPass = t; audio.play(id, pass); return true;
  }
  ctx.events.on('player:hurt', (e) => { const t = now(); if (!e?.fromPos || e.kind === 'blast' || e.kind === 'fall') return; if (t - hurtAt > 0.07 && ids.flesh) audio.play(ids.flesh, own); hurtAt = t; });
  ctx.events.on('enemy:fire', (e) => { waiting = false; if (e?.pos && e.dir) flyby(e.pos, e.dir, e.weapon); });
  // The AI's 'bullet:flyby' names the point where the round ended, often a wall far behind. It counts only when no 'enemy:fire' follows it.
  ctx.events.on('bullet:flyby', (e) => { if (!e?.pos || !e.from) return; wFrom.set(e.from.x, e.from.y + 1.5, e.from.z); wDir.subVectors(e.pos, wFrom); if (wDir.lengthSq() > 1) { wDir.normalize(); waiting = true; } });
  return { update(dt) {
    if (waiting) { waiting = false; flyby(wFrom, wDir); }
    const t = now(); for (const m of movers) if (t > m.from && t < m.to) { const s = 26 * dt; m.x += m.dx * s; m.y += m.dy * s; m.z += m.dz * s; }
  } };
};
