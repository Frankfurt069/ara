// Ambience in three parts, files made by tools/audio/ambience.py:
//   beds    "amb.<zone>", a flat stereo loop of up to four layers, cross-faded when the listener changes zone
//   sources "amb.src.*", loops that stand in the world (water at the quay wall, pumps, lamps) and run only while they can be heard
//   events  rare single sounds around the listener or over the water
const FADE = 1.6, SETTLE = 0.35; // seconds; a zone must hold this long, so a doorway does not flutter
// id, zones (null = every outdoor zone), seconds between two, distance and height above the ears in metres; often = shorter wait in these zones; at = over the sea
const EVENTS = [
  { id: 'amb.gull', zones: null, every: [8, 24], dist: [22, 60], high: [9, 22], often: { kai: 0.55, verladestrasse: 0.9 }, at: 'sea' },
  { id: 'amb.creak', zones: ['siedehalle', 'foerderbruecke', 'kristallhof', 'kai'], every: [16, 42], dist: [9, 24], high: [2, 6], often: { siedehalle: 0.7, foerderbruecke: 0.6 } },
  { id: 'amb.clank', zones: ['siedehalle', 'foerderbruecke', 'verladestrasse', 'kai', 'kristallhof'], every: [14, 46], dist: [14, 34], high: [1, 5] },
  { id: 'amb.drip', zones: ['siedehalle', 'pumpenhaus'], every: [0.9, 4.2], dist: [3, 12], high: [-1.6, -1.6], often: { pumpenhaus: 1.5 } },
  { id: 'amb.gust', zones: null, every: [15, 38], dist: [10, 25], high: [2, 6], often: { foerderbruecke: 0.55, kai: 0.7 } },
  { id: 'amb.horn', zones: ['kai', 'kristallhof', 'verladestrasse', 'foerderbruecke'], every: [80, 210], dist: [260, 340], high: [0, 4], at: 'sea' },
];
const between = ([a, b]) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export default (audio, ctx) => {
  const pos = new ctx.THREE.Vector3(), s = audio.spatial, wait = EVENTS.map((e) => between(e.every) * 0.6);
  let zone = null, bed = null, next = null, held = 0, sources = null, scan = 0;

  /** The bridge lies over the yard and has no zone of its own on the map. */
  const place = (L) => { const b = L?.foerderbruecke; return b && s.y > b.y + 0.6 && s.y < b.y + 4 && s.x > b.x0 && s.x < b.x1 && Math.abs(s.z - b.z) < b.width ? 'foerderbruecke' : s.zone; };
  const bedOf = (z) => (audio.has('amb.' + z) ? 'amb.' + z : s.indoor ? null : audio.has('amb.kristallhof') ? 'amb.kristallhof' : null);

  /** Fixed sound sources out of the map data. range = metres at which the loop starts. */
  function collect(L) {
    const V = (x, y, z) => new ctx.THREE.Vector3(x, y, z), list = [], add = (id, p, more) => { if (audio.has(id)) list.push({ id, pos: p, range: audio.sounds.get(id).far, loop: null, slide: null, ...more }); };
    if (L.kai) add('amb.src.quay', V(L.kai.edgeX, L.kai.waterY + 0.9, 0), { slide: [L.bounds.z0, L.bounds.z1] }); // the nearest stretch of the wall
    for (const p of L.buildings?.pumpenhaus?.pumps ?? []) add('amb.src.pump', V(p.x, 0.9, p.z));
    for (const l of L.lamps ?? []) add('amb.src.lamp', V(l.x, l.y, l.z));
    return list;
  }
  function runSources(on) {
    for (const o of sources) {
      if (o.slide) o.pos.z = clamp(s.z, o.slide[0], o.slide[1]);
      const d = on ? s.distance(o.pos.x, o.pos.y, o.pos.z) : Infinity;
      if (!o.loop && d < o.range * 0.9) o.loop = audio.loop(o.id, { pos: o.pos, fadeIn: 0.6 });
      else if (o.loop && d > o.range) { o.loop.stop(0.5); o.loop = null; }
      else if (o.loop && o.slide) o.loop.set({ pos: o.pos });
    }
  }

  return { zones: EVENTS, get zone() { return zone; }, update(dt) {
    const L = ctx.world?.layout, playing = ctx.state === 'playing', on = playing || ctx.state === 'paused' || ctx.state === 'menu', here = place(L), want = on ? bedOf(here) : null;
    if (want !== next) { next = want; held = 0; } else held += dt;
    if (next !== zone && (held > SETTLE || !zone || !next)) { bed?.stop(FADE); zone = next; bed = zone ? audio.loop(zone, { fadeIn: FADE }) : null; }
    if ((scan -= dt) <= 0) { scan = 0.12; if (!sources && L) sources = collect(L); if (sources) runSources(on); }
    if (!playing) return;
    for (let i = 0; i < EVENTS.length; i++) {
      const e = EVENTS[i]; if ((wait[i] -= dt) > 0) continue;
      wait[i] = between(e.every) * (e.often?.[here] ?? 1); if (!audio.has(e.id) || (e.zones ? !e.zones.includes(here) : s.indoor)) continue;
      const d = between(e.dist), a = e.at === 'sea' && Math.random() < 0.8 ? (Math.random() - 0.5) * 2.4 : Math.random() * 6.283; // 0 = east, where the water is
      audio.play(e.id, { pos: pos.set(s.x + Math.cos(a) * d, s.y + between(e.high), s.z + Math.sin(a) * d) });
    }
  } };
};
