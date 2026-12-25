// Balance between buses and all ducking. OWNER after the foundation: specialist "mix".
// Bus trims in dB. Files are levelled by tools/audio/build.py, so these numbers are the whole mix.
const TRIM = { own: 0, weapons: -1, explosions: 0, impacts: -3, foley: -4, ambience: -8, voice: -2, ui: -6, music: -8 };

export function createMix({ graph, ctx }) {
  for (const [bus, value] of Object.entries(TRIM)) graph.setTrim(bus, value);
  const { events } = ctx;
  events.on('weapon:fire', () => { graph.duck('ambience', 5, 0.01, 0.12, 0.7); graph.duck('foley', 3, 0.01, 0.08, 0.3); graph.duck('music', 2, 0.02, 0.15, 0.8); });
  events.on('explosion', (e) => {
    const p = ctx.player?.pos, d = p && e?.pos ? Math.hypot(p.x - e.pos.x, p.y - e.pos.y, p.z - e.pos.z) : 40, k = Math.max(0, 1 - d / 45); if (k <= 0) return;
    graph.duck('ambience', 14 * k, 0.01, 0.35, 1.4); graph.duck('music', 9 * k, 0.02, 0.3, 1.2); graph.duck('foley', 9 * k, 0.01, 0.25, 0.8); graph.duck('weapons', 4 * k, 0.01, 0.15, 0.5);
  });
  events.on('kill', () => graph.duck('music', 2, 0.02, 0.2, 0.5));
  events.on('state', (e) => graph.setPaused(e?.state === 'paused'));
  events.on('settings:changed', () => graph.applySettings());
  return { TRIM };
}
