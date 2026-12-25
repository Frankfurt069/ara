// Loads the sound list and turns it into ready-to-play definitions. The format is described in src/audio/README.md.
import { BUSES } from './graph.js';
import { db } from './util.js';

export const PARTS = ['rifle', 'smg', 'heavy', 'mechanics', 'footsteps', 'impacts', 'explosions', 'ambience', 'ui', 'music_menu', 'music_combat', 'voices', 'reverb', 'mix'];

// Defaults per bus: near = full level up to here, far = inaudible from here, both in metres.
const DEFAULTS = {
  own: { near: 4, far: 200, max: 10, reverb: 0.35 }, weapons: { near: 5, far: 260, max: 10, reverb: 0.5, travel: true }, explosions: { near: 9, far: 400, max: 5, reverb: 0.7, travel: true },
  impacts: { near: 1.6, far: 45, max: 6, reverb: 0.3 }, foley: { near: 1.5, far: 28, max: 8, reverb: 0.25 }, ambience: { near: 3, far: 60, max: 6, reverb: 0.2 },
  voice: { near: 2.5, far: 50, max: 4, reverb: 0.3 }, ui: { near: 1, far: 1, max: 6, reverb: 0 }, music: { near: 1, far: 1, max: 2, reverb: 0 },
};
const LOAD_ORDER = { boot: 0, match: 1, idle: 2, lazy: 3 };
const pair = (v, d) => (Array.isArray(v) ? v : typeof v === 'number' ? [v, v] : d);

export function normalise(id, raw, bank) {
  const bus = BUSES[raw.bus] ? raw.bus : 'foley', d = DEFAULTS[bus], list = raw.layers ?? raw.stems ?? [raw];
  const layers = list.map((l) => ({
    name: l.name ?? '', gain: l === raw ? 1 : db(l.gain ?? 0), delay: l.delay ?? 0, range: l.range?.length === 4 ? l.range : null,
    view: l.view ?? null, place: l.place ?? null, solo: !!l.solo, chance: l.chance ?? 1, intensity: l.intensity ?? null,
    files: (l.files ?? []).map((f) => bank.file(f)), last: -1, last2: -1,
  })).filter((l) => l.files.length);
  return {
    id, bus, layers, gain: db(raw.gain ?? 0), gainVar: raw.gainVar ?? 0, rate: pair(raw.rate, [1, 1]), priority: raw.priority ?? BUSES[bus].priority,
    max: raw.max ?? d.max, near: raw.near ?? d.near, far: raw.far ?? d.far, rolloff: raw.rolloff ?? 1, reverb: raw.reverb ?? d.reverb,
    occlude: raw.occlude ?? true, travel: raw.travel ?? d.travel ?? false, minGap: raw.minGap ?? 0.012, load: LOAD_ORDER[raw.load] ?? 1,
    loopStart: raw.loopStart ?? 0, loopEnd: raw.loopEnd ?? 0, bpm: raw.bpm ?? 0, lastPlay: -1, raw,
  };
}

async function json(url) {
  try {
    const r = await fetch(url); // the dev server answers a missing file with index.html
    if (!r.ok || /html/.test(r.headers.get('content-type') ?? '')) return null;
    return await r.json();
  } catch (e) { console.warn(`[audio] ${url}: ${e.message}`); return null; }
}

/** Reads manifest.json. While developing it also reads every <part>.json, which wins, so a specialist hears a change without a merge. */
export async function loadManifest(base, bank) {
  const out = { sounds: new Map(), impulses: {}, parts: [] };
  const take = (m, part) => {
    if (!m) return;
    if (part) out.parts.push(part);
    for (const [id, raw] of Object.entries(m.sounds ?? {})) { try { out.sounds.set(id, normalise(id, raw, bank)); } catch (e) { console.warn(`[audio] bad entry "${id}":`, e.message); } }
    Object.assign(out.impulses, m.impulses);
  };
  const main = await json(base + 'manifest.json'); take(main); out.parts.push(...(main?.parts ?? []));
  if (import.meta.env?.DEV) { const all = await Promise.all(PARTS.map((p) => json(`${base}${p}.json`))); all.forEach((m, i) => take(m, PARTS[i])); }
  out.parts = [...new Set(out.parts)];
  return out;
}
