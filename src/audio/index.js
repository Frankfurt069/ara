// ctx.audio. Overview, id list and file format: src/audio/README.md
import { createGraph } from './engine/graph.js';
import { createBank } from './engine/bank.js';
import { createSpatial } from './engine/spatial.js';
import { createVoices } from './engine/voices.js';
import { loadManifest, normalise, PARTS } from './engine/manifest.js';

const PART_FILES = import.meta.glob('./parts/*.js');
const NOTHING = Object.freeze({ stop() {}, set() {}, playing: false });
const SILENT = { ready: Promise.resolve(), stats: {}, has: () => false, pick: () => null, play: () => 0, stop() {}, loop: () => NOTHING, music() {}, setListener() {}, duck() {}, muffle() {}, load: () => Promise.resolve(), stopAll() {}, tap() {}, update() {} };
/** Loads one of our own modules; a broken one is reported and left out. */
const safely = async (name, fn) => { try { return await fn(); } catch (e) { console.error(`[audio ${name}]`, e); return null; } };

export async function create(ctx) {
  const AC = window.AudioContext ?? window.webkitAudioContext; if (!AC || ctx.params?.has('mute')) return SILENT;
  let ac; try { ac = new AC({ latencyHint: 'interactive', sampleRate: 48000 }); } catch { try { ac = new AC(); } catch (e) { console.warn('[audio] no audio device:', e.message); return SILENT; } }
  const base = (import.meta.env?.BASE_URL ?? '/') + 'audio/', graph = createGraph(ac, ctx.settings), bank = createBank(ac, base), spatial = createSpatial(ac, ctx, graph.open);
  const manifest = await loadManifest(base, bank), sounds = manifest.sounds, unknown = new Set(), reverbIn = ac.createGain();
  const voices = createVoices({ ac, graph, bank, spatial, reverbIn, quality: ctx.settings?.quality });
  const reverb = await safely('reverb', async () => { const r = (await import('./reverb.js')).createReverb({ ac, output: graph.world, bank, impulses: manifest.impulses, ctx }); reverbIn.connect(r.input); return r; });
  await safely('mix', async () => (await import('./mix.js')).createMix({ ac, graph, ctx }));
  const music = await safely('music', async () => (await import('./music.js')).createMusic({ ac, graph, bank, sounds, ctx }));

  const parts = [], taps = [];
  const find = (id) => { const d = sounds.get(id) ?? (typeof id === 'string' && id.startsWith('ui_') ? sounds.get('ui.' + id.slice(3)) : undefined); // the menu shell writes ui_click
    if (!d && id) unknown.add(id); return d; };
  const audio = {
    ac, graph, bank, sounds, spatial, reverb, director: music, buses: graph.buses, unknown, parts: manifest.parts,
    get stats() { return { ...voices.stats, sounds: sounds.size, files: bank.files.size, loaded: bank.loaded, decodedMB: +(bank.bytes / 1048576).toFixed(1), missing: bank.missing.length, unknown: [...unknown], limiter: graph.limiter, state: ac.state, zone: spatial.zone, reverb: reverb?.zone ?? null }; },
    has: (id) => sounds.has(id),
    /** Add or replace an entry while running (tests, tools). */
    define(id, entry) { const d = normalise(id, entry, bank); sounds.set(id, d); return bank.loadDef(d, 0); },
    /** First id of the list that exists, or null. */
    pick(...ids) { for (const id of ids) if (sounds.has(id)) return id; unknown.add(ids[ids.length - 1]); return null; },
    /** One-shot. opts: { pos, follow, volume, rate, delay, key, bus, fadeIn }. Without pos it is the player's own sound. Returns a token for stop(), 0 when nothing plays. */
    play(id, opts) { const d = find(id); return d && ac.state === 'running' ? voices.start(d, opts, false) : 0; },
    stop: (token, fade) => voices.stop(token, fade),
    /** Endless sound. Waits for its file, survives being stolen, and is always safe to stop. */
    loop(id, opts = {}) {
      const def = find(id); if (!def) return NOTHING; const o = { ...opts }; let token = 0, on = true; bank.loadDef(def, 0);
      const h = { retry: 0, get playing() { return voices.alive(token); },
        tick(t) { if (on && t > h.retry && !voices.alive(token)) { h.retry = t + 0.5; token = voices.start(def, o, true); } },
        set(n) { Object.assign(o, n); voices.set(token, n); },
        stop(fade = 0.3) { if (!on) return; on = false; voices.stop(token, fade); loops.delete(h); } };
      loops.add(h); return h;
    },
    music(state) { music?.set(state); },
    setListener(camera) { spatial.setCamera(camera); },
    duck: graph.duck, muffle: graph.muffle, stopAll(fade) { voices.stopAll(fade); },
    /** Decode ids ahead of time, for example the weapons of a loadout. */
    load: (...ids) => Promise.all(ids.map((id) => sounds.get(id)).filter(Boolean).map((d) => bank.loadDef(d, 0))),
    /** Be told when another system's method is called, e.g. tap('fx', 'impact', (point, normal, surface) => ...). Waits until that system exists. */
    tap(system, method, fn) { taps.push({ system, method, fn }); },
    update(dt, t) {
      if (taps.length) attachTaps();
      spatial.update(); for (const h of loops) h.tick(ac.currentTime); voices.update(); reverb?.update(dt, spatial.zone); music?.update(dt);
      for (const p of parts) if (p.update) try { p.update(dt, t); } catch (e) { p.update = null; console.error(`[audio part ${p.name}]`, e); }
    },
  };
  const loops = new Set();
  function attachTaps() {
    for (let i = taps.length - 1; i >= 0; i--) {
      const { system, method, fn } = taps[i], s = ctx[system]; if (!s) { if (ctx.ready) taps.splice(i, 1); continue; }
      const real = s[method]; taps.splice(i, 1); if (typeof real !== 'function') continue;
      try { s[method] = function (...a) { try { fn(...a); } catch (e) { console.error(`[audio tap ${system}.${method}]`, e); } return real.apply(this, a); }; } catch { /* frozen object */ }
    }
  }
  // Each specialist has one file in parts/. A part that throws is reported and the others go on.
  for (const name of PARTS) { const load = PART_FILES[`./parts/${name}.js`]; if (load) await safely('part ' + name, async () => { const p = (await load()).default?.(audio, ctx); parts.push({ name, update: p?.update?.bind(p) }); }); }

  if (ctx.mobile) await safely('phone', async () => { parts.push((await import('../mobile/sound.js')).createSound({ ac, bank, sounds, voices, ctx })); }); // little memory
  // Boot sounds first, then everything a match needs; "lazy" ones (long music) wait until they are asked for.
  const boot = [...sounds.values()], group = (n) => Promise.all(boot.filter((d) => d.load === n && !d.later).map((d) => bank.loadDef(d)));
  audio.ready = Promise.all([graph.ready, group(0), group(1)]).then(() => { group(2); });

  // Browsers keep audio silent until the first input.
  const unlock = () => { if (ac.state !== 'running' && !document.hidden) ac.resume().catch(() => {}); };
  for (const e of ['pointerdown', 'keydown', 'touchend']) addEventListener(e, unlock, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => (document.hidden ? ac.suspend() : ac.resume()).catch(() => {}));
  return audio;
}
