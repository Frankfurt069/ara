// Balance of the whole game: levels, priorities, ducking and scenes. All numbers live in mix-table.json;
// tools/audio/mix.py checks every sound against the same table, so change a level there, not here.
//   bus.input -> duck (graph.duck) -> side (worklet, follows the sound) -> scene (menu, playing, dead, wounded, aiming) -> trim
import TABLE from './mix-table.json';
import duckerUrl from './worklets/mix-ducker.js?url&no-inline';
import { db, clamp } from './engine/util.js';

const { buses: TRIM, duck: DUCK, scenes: SCENES } = TABLE, LOW_HEALTH = 35;
/** 'step.*.walk' -> RegExp */
const pattern = (glob) => new RegExp('^' + glob.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$');
const rules = (table) => Object.entries(table).filter(([k]) => k[0] !== '_').map(([k, v]) => { const [glob, view] = k.split('@'); return [pattern(glob), v, view]; });

export function createMix({ ac, graph, ctx }) {
  const { events } = ctx, nodes = {}, mixer = { table: TABLE, sidechain: false, scene: {}, levels: () => Promise.resolve(null) };
  for (const [name, b] of Object.entries(graph.buses)) {
    const side = ac.createGain(), scene = ac.createGain();
    b.duckNode.disconnect(); b.duckNode.connect(side).connect(scene).connect(b.trim); nodes[name] = { side, scene, shown: 0 }; graph.setTrim(name, TRIM[name] ?? 0);
  }

  // Levels and priorities of single sounds. The list belongs to ctx.audio, which exists a moment after this function returns.
  const trims = rules(TABLE.trims), priorities = rules(TABLE.priority);
  function dress(sounds) {
    for (const [id, def] of sounds) {
      if (def.mixed) continue; def.mixed = true;
      for (const [re, v, view] of trims) if (re.test(id)) { if (!view) def.gain *= db(v); else for (const l of def.layers) if (l.view === view) l.gain *= db(v); }
      for (const [re, v] of priorities) if (re.test(id)) def.priority = v;
    }
  }

  // Side-chain: the audio thread measures the key buses and writes the gain curves of the others.
  const keys = Object.keys(DUCK.keys), targets = Object.keys(DUCK.targets).filter((t) => nodes[t]);
  (ac.audioWorklet ? ac.audioWorklet.addModule(duckerUrl) : Promise.reject(new Error('no worklet'))).then(() => {
    const node = new AudioWorkletNode(ac, 'ara-mix-ducker', { numberOfInputs: keys.length, numberOfOutputs: 1, outputChannelCount: [targets.length], processorOptions: {
      attack: DUCK.attack, keys: keys.map((k) => DUCK.keys[k]), targets: targets.map((t) => DUCK.targets[t]), depth: targets.flatMap((t) => keys.map((k) => DUCK.targets[t].by[k] ?? 0)) } });
    const split = ac.createChannelSplitter(targets.length); node.connect(split);
    keys.forEach((k, i) => graph.buses[k].input.connect(node, 0, i)); targets.forEach((t, i) => split.connect(nodes[t].side.gain, i)); // added to the resting 1
    mixer.sidechain = true;
    /** For tools: level of each key and dB taken off each target right now. */
    mixer.levels = () => new Promise((res) => { node.port.onmessage = (e) => res({ level: Object.fromEntries(keys.map((k, i) => [k, e.data.level[i]])), duck: Object.fromEntries(targets.map((t, i) => [t, e.data.duck[i]])) }); node.port.postMessage(0); });
  }).catch((e) => { console.warn('[audio] side-chain not available, ducking by events:', e?.message); byEvents(); });

  /** Rougher stand-in where worklets are blocked. */
  function byEvents() {
    const push = (key, k, delay = 0) => { const go = () => { for (const t of targets) { const c = DUCK.targets[t], d = (c.by[key] ?? 0) * k; if (d > 0.4) graph.duck(t, d, 0.008, c.hold + 0.06 + (key === 'explosions' ? 0.25 : 0), c.release * 1.6); } }; if (delay > 0.02) setTimeout(go, delay * 1000); else go(); };
    const far = (p) => { const me = ctx.player?.pos; return me && p ? Math.hypot(p.x - me.x, p.y - me.y, p.z - me.z) : 30; };
    events.on('weapon:fire', (e) => push('own', e?.suppressed ? 0.35 : 1));
    events.on('enemy:fire', (e) => { const d = far(e?.pos); push('weapons', clamp(1 - d / 45, 0, 1) * 0.8, d / 343); });
    events.on('explosion', (e) => { const d = far(e?.pos); push('explosions', clamp(1 - d / 60, 0, 1), d / 343); });
  }

  // Scenes: slow offsets per bus.
  let base = SCENES[ctx.state] ?? {}, slow = 0.3; mixer.scene = { base: ctx.state, dead: 0, wounded: 0, aiming: 0 };
  function scenes() {
    if (ctx.audio?.sounds) dress(ctx.audio.sounds);
    const s = mixer.scene, p = ctx.player, playing = ctx.state === 'playing' && p; if (ctx.state !== s.base) { s.base = ctx.state; base = SCENES[ctx.state] ?? {}; }
    s.dead = playing && p.alive === false ? 1 : 0; s.wounded = playing && !s.dead ? clamp((LOW_HEALTH - (p.health ?? 100)) / (LOW_HEALTH - 5), 0, 1) : 0; s.aiming = playing && !s.dead ? clamp(p.adsAmount ?? 0, 0, 1) : 0;
    for (const name in nodes) {
      const n = nodes[name], want = (base[name] ?? 0) + s.dead * (SCENES.dead[name] ?? 0) + s.wounded * (SCENES.wounded[name] ?? 0) + s.aiming * (SCENES.aiming[name] ?? 0);
      if (Math.abs(want - n.shown) < 0.1) continue; n.shown = want; n.scene.gain.setTargetAtTime(db(want), ac.currentTime, slow);
    }
    slow = 0.12;
  }
  setInterval(scenes, 60); scenes();
  events.on('state', (e) => { graph.setPaused(e?.state === 'paused'); slow = 0.3; });
  events.on('settings:changed', () => graph.applySettings());
  graph.mixer = mixer; return mixer;
}
