// Explosions, fragments, deafness, smoke pots and bouncing grenades. Files: tools/audio/explosions.py.
// One blast is: "explosion" at its place (close / mid / far by distance), "explosion.shock" around the head when it is near,
// "explosion.tail" as the answer of yard or hall, a shower of fragments, and single pieces that land around the crater.
import { zoneInfo } from '../zones.js';

const FLOOR = { metal: 'metal', wood: 'wood' }; // everything else throws stone
const PIECES = { stone: ['stone', 'stone', 'stone', 'metal', 'glass'], metal: ['metal', 'metal', 'metal', 'stone', 'glass'], wood: ['wood', 'wood', 'wood', 'stone', 'metal'] };
const BOUNCE = { metal: 'metal', wood: 'wood', dirt: 'dirt', salt: 'dirt', fabric: 'dirt', flesh: 'dirt', water: 'water' };
const SHOCK = 24, DEBRIS = 45, BITS = 30; // metres

export default (audio, ctx) => {
  const { Vector3 } = ctx.THREE, down = new Vector3(0, -1, 0), at = new Vector3(), ear = audio.spatial, random = (a, b) => a + Math.random() * (b - a);
  const blast = { pos: null, volume: 1 }, around = { volume: 1, delay: 0 }, tail = { volume: 1, delay: 0 }, shower = { pos: null, delay: 0 }, piece = { pos: at, delay: 0 }, ringing = { volume: 1, delay: 0 }, knock = { pos: null, volume: 1, rate: 1 };
  let ringToken = 0, smokeAt = -1; const last = new Vector3(1e9, 0, 0);
  const surfaceUnder = (p) => { try { at.set(p.x, p.y + 0.3, p.z); return ctx.world?.raycast?.(at, down, 2.5)?.surface ?? 'concrete'; } catch { return 'concrete'; } };

  ctx.events.on('explosion', (e) => {
    const pos = e?.pos; if (!pos) return;
    const d = ear.distance(pos.x, pos.y, pos.z), radius = e.radius ?? 6, travel = d / 343, blocked = Math.max(0, ear.occlusion(pos.x, pos.y, pos.z)), surface = surfaceUnder(pos), wet = surface === 'water', floor = FLOOR[surface] ?? 'stone';
    blast.pos = pos; audio.play(wet ? 'explosion.water' : 'explosion', blast);
    if (d < SHOCK) { around.volume = (1 - d / SHOCK) ** 0.7 * (1 - 0.8 * blocked) * (wet ? 0.5 : 1); around.delay = travel; audio.play('explosion.shock', around); }
    // The echo belongs to the place the ears are in; from the other side of a wall much less of it arrives.
    const same = zoneInfo(ear.zoneOf(pos.x, pos.y, pos.z)).indoor === ear.indoor;
    tail.volume = (1 / (1 + Math.max(0, d - 12) / 45)) * (same ? 1 : 0.4) * (wet ? 0.5 : 1); tail.delay = travel + 0.03; audio.play('explosion.tail', tail);
    if (!wet && d < DEBRIS) { shower.pos = pos; shower.delay = travel + 0.12; audio.play(audio.pick(`explosion.debris.${floor}`, 'explosion.debris'), shower); }
    if (!wet && d < BITS) {
      const kinds = PIECES[floor];
      for (let i = 0; i < 5; i++) { const a = random(0, 6.283), far = random(0.25, 1) * radius; at.set(pos.x + Math.cos(a) * far, pos.y, pos.z + Math.sin(a) * far); piece.delay = 0.45 + 0.28 * i + random(0, 0.3); audio.play(`explosion.bit.${kinds[(Math.random() * kinds.length) | 0]}`, piece); }
    }
    // Deafness: the crack still gets through, then the world closes and the ringing swells. The ringing is on a bus the muffling does not touch.
    const k = (1 - d / (radius * 1.6)) * (1 - 0.7 * blocked);
    if (k > 0) { audio.muffle(0.45 + 0.5 * k, 1.5 + 2.5 * k, travel + 0.22); audio.stop(ringToken, 0.3); ringing.volume = 0.25 + 0.75 * k; ringing.delay = travel + 0.05; ringToken = audio.play('ear.ring', ringing); }
  });
  const quiet = () => { audio.stop(ringToken, 0.25); ringToken = 0; };
  ctx.events.on('state', (e) => { if (e?.state !== 'playing') quiet(); }); ctx.events.on('player:respawn', quiet);

  // Smoke pots are reported by ctx.fx.smoke(pos), by the event "smoke", or by both.
  const smoke = (pos) => { if (!pos) return; const now = audio.ac.currentTime; if (now - smokeAt < 0.3 && last.distanceToSquared(pos) < 1) return; smokeAt = now; last.copy(pos); audio.play('smoke.hiss', { pos }); };
  audio.tap('fx', 'smoke', smoke); ctx.events.on('smoke', (e) => smoke(e?.pos));

  // A faint touch is also shorter and brighter than a hard hit.
  ctx.events.on('grenade:bounce', (e) => { if (!e?.pos) return; const hard = Math.min(1, (e.speed ?? 3) / 7), kind = BOUNCE[e.surface]; knock.pos = e.pos; knock.volume = hard ** 0.8; knock.rate = 1.08 - 0.1 * hard; audio.play(kind ? `grenade.bounce.${kind}` : 'grenade.bounce', knock); });
};
