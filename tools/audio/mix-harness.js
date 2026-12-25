// The real audio engine on an OfflineAudioContext: every run is the same, however busy the machine is. Driven by mix-render.mjs.
import * as THREE from 'three';
import { Events } from '/src/core/events.js';
const SR = 48000, STEP = 768 / SR, seconds = +new URLSearchParams(location.search).get('s') || 20; // 768 = 6 blocks, one "frame" of 16 ms
const ac = new OfflineAudioContext(2, Math.ceil(seconds / STEP) * 768, SR); Object.defineProperty(ac, 'state', { get: () => 'running' }); const suspend = OfflineAudioContext.prototype.suspend.bind(ac), go = OfflineAudioContext.prototype.resume.bind(ac);
ac.resume = () => Promise.resolve(); window.AudioContext = function () { return ac; };
// Timers of the engine follow the rendered time, not the clock on the wall.
const timers = new Map(); let ticket = 0; const wall = { setTimeout: window.setTimeout.bind(window) };
const add = (fn, ms, every) => { timers.set(++ticket, { fn, at: ac.currentTime + (ms || 0) / 1000, every }); return ticket; };
window.setTimeout = (fn, ms) => add(fn, ms, 0); window.setInterval = (fn, ms) => add(fn, ms, ms / 1000); window.clearTimeout = window.clearInterval = (id) => timers.delete(id);
let seed = 7; Math.random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const camera = new THREE.PerspectiveCamera(); camera.position.set(0, 1.7, 0); camera.updateMatrixWorld();
const world = { zone: 'Kristallhof', zoneAt() { return this.zone; }, raycast(o, d) { return d.y < -0.9 ? { point: o.clone(), normal: new THREE.Vector3(0, 1, 0), distance: o.y, surface: 'concrete' } : null; } };
const ctx = window.ctx = { THREE, camera, world, events: new Events(), uiRoot: document.getElementById('ui'), settings: { quality: 'high', volume: { master: 1, sfx: 1, music: 0.5, voice: 1 } }, state: 'menu', errors: [], params: new URLSearchParams(),
  player: { pos: new THREE.Vector3(), adsAmount: 0, health: 100, alive: true, surface: 'concrete' }, weapons: { current: 'falk7' }, ai: { enemies: [] }, fx: { impact() {}, shell() {}, blood() {}, smoke() {} } };
window.stage = 'import'; const { create } = await import('/src/audio/index.js'); window.stage = 'create'; const audio = ctx.audio = window.audio = await create(ctx); window.stage = 'load'; await audio.ready; ctx.ready = true;
await Promise.all([...audio.sounds.values()].map((d) => audio.bank.loadDef(d, 0))); await new Promise((r) => wall.setTimeout(r, 300));
/** script(at, every, V) books actions on the rendered time; the result has the samples and one line of numbers per 48 ms. */
window.render = async (code) => {
  const V = (x, y, z) => new THREE.Vector3(x, y, z), jobs = [], at = (t, fn) => jobs.push({ t, fn }), every = (from, to, step, fn) => { for (let t = from, i = 0; t < to; t += step, i++) at(t, () => fn(i)); }, marks = [], log = [], set = (state) => { ctx.state = state; ctx.events.emit('state', { state }); };
  new Function('audio', 'ctx', 'V', 'at', 'every', 'set', 'mark', code)(audio, ctx, V, at, every, set, (t, name) => marks.push({ t, name })); jobs.sort((a, b) => a.t - b.t);
  const n = Math.floor(seconds / STEP); let j = 0;
  const frame = async (i) => {
    const t = ac.currentTime; while (j < jobs.length && jobs[j].t <= t) { try { jobs[j].fn(); } catch (e) { console.error(e); } j++; }
    for (const [id, x] of [...timers]) if (x.at <= t) { if (x.every) x.at = t + x.every; else timers.delete(id); x.fn(); }
    audio.update(STEP, t); if (i % 3 === 0) { const l = await Promise.race([audio.graph.mixer?.levels() ?? null, new Promise((r) => wall.setTimeout(r, 1000, null))]); log.push({ t: +t.toFixed(3), active: audio.stats.active, ...l }); }
  };
  for (let i = 0; i < n; i++) suspend(i * STEP).then(() => frame(i)).catch((e) => console.error(e)).then(() => go());
  const b = await ac.startRendering(), L = b.getChannelData(0), R = b.getChannelData(1), pcm = new Int16Array(L.length * 2); let peak = 0;
  for (let i = 0; i < L.length; i++) { peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i])); pcm[2 * i] = Math.max(-1, Math.min(1, L[i])) * 32767; pcm[2 * i + 1] = Math.max(-1, Math.min(1, R[i])) * 32767; }
  let s = ''; const u = new Uint8Array(pcm.buffer); for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return { wav: btoa(s), peak, marks, log, stats: audio.stats };
};
window.harness = true;
