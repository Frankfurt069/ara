// Music director. A track is a manifest entry on the music bus. With "stems" every stem starts on the same sample and
// loops together; each stem has intensity: [from, to] and fades in over that part of 0..1.
//   music('menu') | music('calm') | music('tension') | music('combat') | music('off')
import { clamp, smooth, ramp } from './engine/util.js';
const STATES = { off: [null, 0], menu: ['music.menu', 0], calm: ['music.combat', 0.12], tension: ['music.combat', 0.5], combat: ['music.combat', 1] };

export function createMusic({ ac, graph, bank, sounds, ctx }) {
  let playing = null, wantId = null, floor = 0, heat = 0, shown = 0, ticket = 0;
  function fadeOut(tr, s) { const t = ac.currentTime; ramp(tr.out.gain, 0, t, s); for (const st of tr.stems) st.src.stop(t + s + 0.05); setTimeout(() => { tr.out.disconnect(); if (wantId !== tr.def.id) bank.unload(tr.def); }, (s + 0.3) * 1000); }
  async function start(id) {
    const my = ++ticket, def = sounds.get(id); if (playing) { fadeOut(playing, 1.6); playing = null; } if (!def) return;
    await bank.loadDef(def, 0); if (my !== ticket) return;
    const t = ac.currentTime + 0.06, out = ac.createGain(); out.gain.setValueAtTime(0, t); out.gain.linearRampToValueAtTime(def.gain, t + 1.8); out.connect(graph.buses.music.input); const stems = [];
    for (const l of def.layers) { const b = l.files[0].buffer; if (!b) continue; const src = ac.createBufferSource(), g = ac.createGain(); src.buffer = b; src.loop = true; if (def.loopEnd) { src.loopStart = def.loopStart; src.loopEnd = def.loopEnd; } g.gain.value = 0; src.connect(g).connect(out); src.start(t); stems.push({ src, g, l, v: -1 }); }
    if (stems.length) { playing = { def, out, stems }; shown = Math.max(floor, heat); level(true); } else out.disconnect();
  }
  function level(jump) { for (const s of playing.stems) { const i = s.l.intensity, v = s.l.gain * (i ? Math.sqrt(smooth(i[0], i[1], shown)) : 1); if (Math.abs(v - s.v) > 0.004) { s.v = v; jump ? (s.g.gain.value = v) : s.g.gain.setTargetAtTime(v, ac.currentTime, 0.25); } } }
  const warm = (x) => { heat = clamp(heat + x, 0, 1); };
  // Fights heat the score, quiet cools it.
  ctx.events.on('weapon:fire', () => warm(0.035)); ctx.events.on('enemy:fire', (e) => { const p = ctx.player?.pos, d = p && e?.pos ? p.distanceTo(e.pos) : 0; if (!ctx.ai?.sides || d < 18) warm(0.05); else if (d < 45) warm(0.008); }); // a team fight at the other end of the map is not the player's fight
  ctx.events.on('player:hurt', () => warm(0.15)); ctx.events.on('kill', () => warm(0.12)); ctx.events.on('explosion', () => warm(0.2));
  return { get track() { return playing?.def.id ?? null; }, get intensity() { return shown; }, get heat() { return heat; },
    set(state) { const [id, f] = STATES[state] ?? STATES.off; floor = f; if (state === 'menu' || state === 'off') heat = 0; if (id !== wantId) { wantId = id; start(id); } },
    update(dt) { heat = Math.max(0, heat - dt * 0.055); if (!playing) return; const want = Math.max(floor, heat); shown += clamp(want - shown, -0.12 * dt, 0.6 * dt); level(false); } };
}
