// Voice pool. A voice is a fixed chain of nodes that is reused:
//   up to 4 layers (source -> gain) -> env -> low-pass -> level -> panner -> bus
//                                                     \-> send -> reverb
// Three kinds: 'flat' (no position), 'pan' (cheap panning), 'hrtf' (near sources). Only sources and HRTF panners are new per sound.
import { clamp, smooth, hold } from './util.js';
import { zoneInfo } from '../zones.js';

const LAYERS = 4, STEP = 0.033; // seconds between level updates of one voice
const COUNT = { ultra: { flat: 18, pan: 40, hrtf: 14 }, high: { flat: 16, pan: 32, hrtf: 10 }, medium: { flat: 14, pan: 24, hrtf: 6 }, low: { flat: 12, pan: 18, hrtf: 0 } };
const HRTF_RANGE = 16, SPARE = 6; // spare chains let a stolen sound fade out while the new one already plays

export function createVoices({ ac, graph, bank, spatial, reverbIn, quality }) {
  const voices = [], n = COUNT[quality] ?? COUNT.high;
  const stats = { played: 0, culled: 0, stolen: 0, dropped: 0, notLoaded: 0, active: 0, peak: 0 };
  for (const kind of ['flat', 'pan', 'hrtf']) for (let i = 0; i < n[kind] + (n[kind] ? SPARE : 0); i++) voices.push(makeVoice(kind, voices.length));

  /** Distance is ours, the panner only gives direction. */
  function makePanner(kind) { const p = ac.createPanner(); p.panningModel = kind === 'hrtf' ? 'HRTF' : 'equalpower'; p.distanceModel = 'inverse'; p.rolloffFactor = 0; return p; }
  function makeVoice(kind, index) {
    const env = ac.createGain(), lp = ac.createBiquadFilter(), level = ac.createGain(), send = ac.createGain(), layers = [];
    lp.type = 'lowpass'; lp.Q.value = 0.3; env.connect(lp); lp.connect(level); lp.connect(send); send.connect(reverbIn);
    const panner = kind === 'flat' ? null : makePanner(kind), out = panner ?? level; if (panner) level.connect(panner);
    for (let i = 0; i < LAYERS; i++) { const g = ac.createGain(); g.connect(env); layers.push({ g, src: null, def: null, gain: 0, last: 0, dead: false }); }
    return { kind, index, env, lp, level, send, panner, out, layers, gen: 1, busy: false, stopping: false, loop: false, def: null, key: null, bus: null, prio: 0, follow: null,
      x: 0, y: 0, z: 0, d: 0, gain: 1, start: 0, end: 0, next: 0, occ: 0, occWant: 0, occNext: 0, lastLevel: 0, lastCut: 0 };
  }

  const score = (v) => v.prio + clamp(v.lastLevel, 0, 1) * 25 + (v.loop ? 15 : 0) - (ac.currentTime - v.start > 0.4 && !v.loop ? 12 : 0);
  function release(v) { if (!v.busy) return; for (const l of v.layers) if (l.src) { l.src.onended = null; try { l.src.disconnect(); } catch { /* gone already */ } l.src = null; l.def = null; } v.out.disconnect(); v.busy = false; v.def = v.follow = v.key = null; stats.active--; }
  /** Cut the sources at time t; the caller has already faded the envelope. */
  function cut(v, t) { for (const l of v.layers) if (l.src) try { l.src.stop(t); } catch { /* not started */ } }

  /** Find a chain. Returns null when everything playing is more important. */
  function acquire(kind, def, bus, prio, loudness) {
    const now = ac.currentTime; let same = 0, used = 0, oldest = null, free = null, worst = null, worstScore = Infinity;
    for (const v of voices) {
      if (v.busy && now > v.end) release(v);
      if (!v.busy) { if (v.kind === kind) free = v; continue; }
      if (v.stopping) continue;
      if (v.def === def && v.bus === bus) { same++; if (!v.loop && (!oldest || v.start < oldest.start)) oldest = v; }
      if (v.kind === kind) { used++; const s = score(v); if (s < worstScore) { worstScore = s; worst = v; } }
    }
    if (!free) return null;
    if (same >= def.max && oldest) { stats.stolen++; stopVoice(oldest, 0.012); if (oldest.kind === kind) used--; }
    if (used >= n[kind]) { if (!worst || worst.stopping || worstScore >= prio + clamp(loudness, 0, 1) * 25) return null; stats.stolen++; stopVoice(worst, 0.012); }
    return free;
  }

  /** Random file, never one of the last two when there is a choice. */
  function pickFile(l) {
    const c = l.files.length; if (c === 1) return l.files[0];
    let i = (Math.random() * c) | 0; for (let k = 0; k < 4 && (i === l.last || (c > 3 && i === l.last2)); k++) i = (i + 1) % c;
    l.last2 = l.last; l.last = i; return l.files[i];
  }
  /** Loudness of a layer at distance d: range = [silent, full, full, silent] in metres. */
  const layerFade = (l, d) => { const r = l.range; if (!r) return 1; if (d < r[1]) return r[0] === r[1] ? 1 : Math.sqrt(smooth(r[0], r[1], d)); return d <= r[2] ? 1 : Math.sqrt(1 - smooth(r[2], r[3], d)); };

  function start(def, o, loop) {
    const now = ac.currentTime, pos = o?.follow ?? o?.pos ?? null, flat = !pos;
    if (!loop && now - def.lastPlay < def.minGap) { stats.dropped++; return 0; }
    const d = flat ? 0 : spatial.distance(pos.x, pos.y, pos.z); if (!(d >= 0)) return 0;
    const volume = o?.volume ?? 1, loss = flat ? 1 : spatial.loss(def, d);
    if (!loop && (loss < 0.002 || volume <= 0)) { stats.culled++; return 0; }
    // Is there anything to play right now? Late one-shots are worse than silent ones.
    const view = flat ? 'own' : 'world', inside = zoneInfo(flat ? spatial.zone : spatial.zoneOf(pos.x, pos.y, pos.z)).indoor ? 'indoor' : 'outdoor'; let ready = 0;
    for (const l of def.layers) if (usable(l, view, inside)) for (const f of l.files) { if (f.buffer) { ready++; break; } bank.load(f, 0); }
    if (!ready) { stats.notLoaded++; return 0; }
    const bus = graph.buses[o?.bus] ?? graph.buses[def.bus], prio = o?.priority ?? (bus === graph.buses[def.bus] ? def.priority : bus.priority);
    const v = acquire(flat ? 'flat' : d < HRTF_RANGE && n.hrtf && !loop ? 'hrtf' : 'pan', def, bus, prio, loss * volume);
    if (!v) { stats.dropped++; return 0; }
    def.lastPlay = now;
    const t0 = now + (o?.delay ?? 0) + (def.travel && !flat ? d / 343 : 0), rate = (o?.rate ?? 1) * (def.rate[0] + Math.random() * (def.rate[1] - def.rate[0]));
    v.busy = true; v.stopping = false; v.loop = loop; v.def = def; v.gen = (v.gen + 1) & 0xffff; v.key = o?.key ?? (flat ? 'own' : null); v.follow = o?.follow ?? null; v.start = t0; v.end = loop ? Infinity : t0; v.d = d;
    if (!flat) { v.x = pos.x; v.y = pos.y; v.z = pos.z; }
    v.gain = def.gain * volume * (def.gainVar ? 10 ** (((Math.random() * 2 - 1) * def.gainVar) / 20) : 1);
    v.occ = v.occWant = flat || !def.occlude ? 0 : Math.max(0, spatial.occlusion(v.x, v.y, v.z)); v.occNext = now + 0.25;
    // A used HRTF panner slides from its last direction for about 50 ms, which would smear every attack. A new one starts in place.
    if (v.kind === 'hrtf') { v.level.disconnect(); v.panner = v.out = makePanner('hrtf'); if (v.panner.positionX) { v.panner.positionX.value = v.x; v.panner.positionY.value = v.y; v.panner.positionZ.value = v.z; } v.level.connect(v.panner); }
    v.bus = bus; v.prio = prio; v.out.connect(v.bus.input); stats.active++; stats.played++; if (stats.active > stats.peak) stats.peak = stats.active;
    const fadeIn = o?.fadeIn ?? (loop ? 0.25 : 0);
    const eg = v.env.gain; eg.cancelScheduledValues(0); eg.setValueAtTime(fadeIn ? 0 : 1, now); if (fadeIn && t0 > now) eg.setValueAtTime(0, t0); if (fadeIn) eg.linearRampToValueAtTime(1, t0 + fadeIn);
    apply(v, now, true);
    let i = 0;
    for (const l of def.layers) {
      if (i >= LAYERS) break; if (!usable(l, view, inside) || (l.chance < 1 && Math.random() > l.chance)) continue;
      const fade = layerFade(l, d); if (fade < 0.02 && !loop) continue;
      let f = pickFile(l); if (!f.buffer) { bank.load(f, 0); f = l.files.find((x) => x.buffer); if (!f) continue; }
      if (l.solo && v.key) hush(v, l, t0);
      const s = v.layers[i++], src = ac.createBufferSource(); src.buffer = f.buffer; src.playbackRate.value = rate; s.src = src; s.def = l; s.gain = l.gain * (flat && f.buffer.numberOfChannels === 1 ? 0.7071 : 1); s.dead = false;
      s.last = s.gain * fade; set(s.g.gain, s.last, now); // a flat mono file goes to both ears, so -3 dB keeps it level with a panned one
      if (loop) { src.loop = true; if (def.loopEnd) { src.loopStart = def.loopStart; src.loopEnd = def.loopEnd; } }
      src.connect(s.g); src.start(t0 + l.delay, loop && o?.random !== false ? Math.random() * f.buffer.duration : 0);
      if (!loop) v.end = Math.max(v.end, t0 + l.delay + f.buffer.duration / rate + 0.05);
    }
    if (!i) { release(v); return 0; }
    return (v.index + 1) * 0x10000 + v.gen;
  }
  const usable = (l, view, inside) => (!l.view || l.view === view) && (!l.place || l.place === inside);
  /** A "solo" layer (gun tail) replaces the same layer of the previous sound from the same source. */
  function hush(cur, layer, t) { for (const v of voices) if (v.busy && v !== cur && v.def === cur.def && v.key === cur.key) for (const l of v.layers) if (l.def === layer && !l.dead) { l.dead = true; hold(l.g.gain, ac.currentTime); l.g.gain.setTargetAtTime(0, t, 0.045); } }

  /** Write level, tone and direction. Small changes are skipped to keep the audio thread's event list short. */
  function apply(v, t, first) {
    const def = v.def, flat = v.kind === 'flat', loss = flat ? 1 : spatial.loss(def, v.d), level = v.gain * loss * (1 - v.occ * 0.55), cutHz = flat ? graph.open : spatial.cutoff(v.d, v.occ), send = v.gain * def.reverb * Math.sqrt(loss) * (1 - v.occ * 0.25);
    if (first) {
      set(v.level.gain, level, t); set(v.send.gain, send, t); set(v.lp.frequency, cutHz, t); v.lastLevel = level; v.lastCut = cutHz; if (v.panner) place(v, t, true); return;
    }
    if (Math.abs(level - v.lastLevel) > 0.02 * v.lastLevel + 0.0004) { v.lastLevel = level; v.level.gain.setTargetAtTime(level, t, 0.03); v.send.gain.setTargetAtTime(send, t, 0.05); }
    if (Math.abs(cutHz - v.lastCut) > 0.03 * v.lastCut) { v.lastCut = cutHz; v.lp.frequency.setTargetAtTime(cutHz, t, 0.05); }
  }
  const set = (p, x, t) => { p.cancelScheduledValues(t); p.setValueAtTime(x, t); };
  function place(v, t, jump) { const p = v.panner; if (!p.positionX) { p.setPosition(v.x, v.y, v.z); return; } if (jump) { set(p.positionX, v.x, t); set(p.positionY, v.y, t); set(p.positionZ, v.z, t); } else { p.positionX.setTargetAtTime(v.x, t, 0.02); p.positionY.setTargetAtTime(v.y, t, 0.02); p.positionZ.setTargetAtTime(v.z, t, 0.02); } }

  function stopVoice(v, fade = 0.05) { if (!v.busy || v.stopping) return; const t = ac.currentTime; v.stopping = true; hold(v.env.gain, t); v.env.gain.linearRampToValueAtTime(0, t + Math.max(0.006, fade)); cut(v, t + fade + 0.01); v.end = t + fade + 0.03; }
  const byToken = (tok) => { const v = voices[((tok / 0x10000) | 0) - 1]; return v && v.busy && v.gen === tok % 0x10000 ? v : null; };

  return { stats, voices, start,
    alive: (tok) => !!byToken(tok),
    stop(tok, fade) { const v = byToken(tok); if (v) stopVoice(v, fade); },
    stopAll(fade = 0.1) { for (const v of voices) stopVoice(v, fade); },
    set(tok, o) {
      const v = byToken(tok); if (!v) return;
      if (o.volume !== undefined) v.gain = v.def.gain * o.volume;
      if (o.rate !== undefined) for (const l of v.layers) if (l.src) l.src.playbackRate.setTargetAtTime(o.rate, ac.currentTime, 0.04);
      if (o.pos && v.panner) { v.x = o.pos.x; v.y = o.pos.y; v.z = o.pos.z; place(v, ac.currentTime, false); }
      v.next = 0;
    },
    update() {
      const t = ac.currentTime;
      for (const v of voices) {
        if (!v.busy) continue; if (t > v.end) { release(v); continue; } if (t < v.next || v.stopping) continue; v.next = t + STEP;
        if (v.kind === 'flat') { if (v.loop) apply(v, t, false); continue; }
        if (v.follow && (v.follow.x !== v.x || v.follow.y !== v.y || v.follow.z !== v.z)) { v.x = v.follow.x; v.y = v.follow.y; v.z = v.follow.z; place(v, t, false); }
        v.d = spatial.distance(v.x, v.y, v.z);
        if (v.def.occlude && t > v.occNext && v.end - t > 0.2) { const o = spatial.occlusion(v.x, v.y, v.z); if (o >= 0) { v.occWant = o; v.occNext = t + 0.3; } }
        v.occ += (v.occWant - v.occ) * 0.3; apply(v, t, false);
        for (const l of v.layers) if (l.src && l.def.range && !l.dead) { const g = l.gain * layerFade(l.def, v.d); if (Math.abs(g - l.last) > 0.01) { l.last = g; l.g.gain.setTargetAtTime(g, t, 0.05); } }
      }
    } };
}
