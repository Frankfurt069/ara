// One bed per zone ("amb.<zone>", flat stereo loop), cross-faded, plus rare single sounds placed around the listener.
const BED = ['siedehalle', 'kontor', 'pumpenhaus', 'kristallhof', 'verladestrasse', 'foerderbruecke', 'kai'];
// id, zones (null = every outdoor zone), seconds between two, distance and height in metres
const EVENTS = [
  { id: 'amb.gull', zones: null, every: [9, 26], dist: [18, 45], high: 14 }, { id: 'amb.creak', zones: ['siedehalle', 'foerderbruecke', 'kristallhof'], every: [12, 34], dist: [8, 22], high: 5 },
  { id: 'amb.drip', zones: ['siedehalle', 'pumpenhaus'], every: [1.2, 5], dist: [3, 11], high: -1 }, { id: 'amb.gust', zones: null, every: [18, 45], dist: [10, 25], high: 4 },
];
const between = ([a, b]) => a + Math.random() * (b - a);
export default (audio, ctx) => {
  const beds = new Map(), pos = new ctx.THREE.Vector3(); let zone = null; const wait = EVENTS.map((e) => between(e.every));
  const bedOf = (z) => (audio.has('amb.' + z) ? 'amb.' + z : audio.spatial.indoor ? null : audio.pick('amb.kristallhof'));
  return { update(dt) {
    const s = audio.spatial, on = ctx.state === 'playing' || ctx.state === 'paused' || ctx.state === 'menu', want = on ? bedOf(s.zone) : null;
    if (want !== zone) { if (zone) { beds.get(zone)?.stop(1.4); beds.delete(zone); } zone = want; if (want) beds.set(want, audio.loop(want, { fadeIn: 1.4 })); }
    if (ctx.state !== 'playing') return;
    for (let i = 0; i < EVENTS.length; i++) {
      const e = EVENTS[i]; if ((wait[i] -= dt) > 0) continue; wait[i] = between(e.every); if (!audio.has(e.id) || (e.zones ? !e.zones.includes(s.zone) : s.indoor)) continue;
      const a = Math.random() * 6.283, d = between(e.dist); audio.play(e.id, { pos: pos.set(s.x + Math.cos(a) * d, s.y + e.high, s.z + Math.sin(a) * d) });
    }
  }, zones: BED };
};
