// Fixed part of the audio graph.
//   bus.input -> bus.duck -> bus.trim -> world -> worldFilter -> worldGain -\
//   ui, music --------------------------------------------------------------> sum -> limiter -> master -> speakers
import limiterUrl from '../worklets/limiter.js?url&no-inline';
import { db, ramp, clamp } from './util.js';

/** group: 'world' is muffled by ear ringing and silent in the pause menu, 'direct' is not. trim in dB, set by mix.js. */
export const BUSES = {
  own: { group: 'world', priority: 100 }, // the player's own weapon and its handling
  weapons: { group: 'world', priority: 70 }, // everybody else's weapons
  explosions: { group: 'world', priority: 90 },
  impacts: { group: 'world', priority: 40 },
  foley: { group: 'world', priority: 50 }, // steps, cloth, landing
  ambience: { group: 'world', priority: 60 },
  voice: { group: 'world', priority: 80 },
  ui: { group: 'direct', priority: 95 },
  music: { group: 'direct', priority: 95 },
};

export function createGraph(ac, settings) {
  const G = (v = 1) => { const g = ac.createGain(); g.gain.value = v; return g; };
  const open = ac.sampleRate / 2;
  const sum = G(), master = G(0), world = G(), worldFilter = ac.createBiquadFilter(), worldGain = G();
  worldFilter.type = 'lowpass'; worldFilter.frequency.value = open; worldFilter.Q.value = 0.4;
  world.connect(worldFilter).connect(worldGain).connect(sum); master.connect(ac.destination);

  // Stand-in until the worklet is loaded, and for good where worklets are blocked. The gain undoes the built-in make-up gain.
  const comp = ac.createDynamicsCompressor(), undo = G(db(-2.6));
  comp.threshold.value = -4; comp.knee.value = 0; comp.ratio.value = 20; comp.attack.value = 0.001; comp.release.value = 0.09;
  sum.connect(comp).connect(undo).connect(master);
  const graph = { ac, sum, master, world, worldFilter, worldGain, open, buses: {}, limiter: 'compressor' };
  graph.ready = (ac.audioWorklet ? ac.audioWorklet.addModule(limiterUrl) : Promise.reject(new Error('no worklet'))).then(() => {
    const lim = new AudioWorkletNode(ac, 'ara-limiter', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2] });
    sum.disconnect(comp); undo.disconnect(); sum.connect(lim).connect(master); graph.limiter = 'worklet';
  }).catch((e) => console.warn('[audio] limiter worklet not available, using compressor:', e?.message));

  for (const [name, o] of Object.entries(BUSES)) {
    const input = G(), duck = G(), trim = G();
    input.connect(duck).connect(trim).connect(o.group === 'world' ? world : sum);
    graph.buses[name] = { name, input, duckNode: duck, trim, trimDb: 0, group: o.group, priority: o.priority, duckUntil: 0, duckDb: 0 };
  }

  let paused = false;
  /** Static level of a bus in dB. mix.js owns these numbers. */
  graph.setTrim = (name, value) => { const b = graph.buses[name]; if (b) { b.trimDb = value; graph.applySettings(); } };
  graph.setPaused = (p) => { paused = p; graph.applySettings(); };
  graph.applySettings = () => {
    const v = settings?.volume ?? {}, t = ac.currentTime, lin = (x, d) => { const c = clamp(Number.isFinite(x) ? x : d, 0, 1); return c * c; }; // squared: a slider at half sounds like half
    master.gain.setTargetAtTime(lin(v.master, 0.8), t, 0.03);
    worldGain.gain.setTargetAtTime(paused ? 0 : lin(v.sfx, 1), t, 0.06);
    for (const b of Object.values(graph.buses)) {
      const user = b.name === 'music' ? lin(v.music, 0.5) : b.name === 'voice' ? lin(v.voice, 1) : b.name === 'ui' ? lin(v.sfx, 1) : 1;
      b.trim.gain.setTargetAtTime(user * db(b.trimDb), t, 0.03);
    }
  };
  /** Push a bus down by `amount` dB, hold, and let it come back. A weaker request never cuts a stronger one short. */
  graph.duck = (name, amount, attack = 0.02, holdFor = 0.15, release = 0.5) => {
    const b = graph.buses[name], t = ac.currentTime, depth = -Math.abs(amount); if (!b) return;
    if (t < b.duckUntil && depth > b.duckDb) return;
    b.duckDb = depth; b.duckUntil = t + attack + holdFor;
    ramp(b.duckNode.gain, db(depth), t, attack); b.duckNode.gain.setTargetAtTime(1, t + attack + holdFor, release / 3);
  };
  /** Close the low-pass over the whole world: ear ringing, near death. amount 0..1. */
  graph.muffle = (amount, seconds = 2, attack = 0.03) => {
    const f = worldFilter.frequency, t = ac.currentTime, to = open * (260 / open) ** clamp(amount, 0, 1);
    ramp(f, to, t, attack); f.setTargetAtTime(open, t + attack + seconds * 0.35, seconds * 0.3);
  };
  graph.applySettings();
  return graph;
}
