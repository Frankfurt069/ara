import { h, s, textSlot } from '../shell/dom.js';
// Frame times: ring buffer, the small counter in the game, the panel in the settings, and the search for a fitting quality.
const N = 240, GRAPH = 120;
export function createPerf(ctx) {
  const ring = new Float32Array(N), sorted = new Float32Array(N); let head = 0, count = 0;
  const out = { ring, fps: 0, ms: 0, low: 0, gpu: 0, worst: 0,
    sample() { const ms = ctx.frameMs; if (!(ms > 0) || ms > 1000) return; ring[head] = ms; head = (head + 1) % N; if (count < N) count++; },
    /** Average and the slowest hundredth over the last 240 frames. */
    read() {
      if (!count) return out; let sum = 0; for (let i = 0; i < count; i++) { sorted[i] = ring[i]; sum += ring[i]; } const view = count === N ? sorted : sorted.subarray(0, count); view.sort();
      const n = Math.max(1, Math.round(count / 100)); let slow = 0; for (let i = 0; i < n; i++) slow += view[count - 1 - i]; out.ms = sum / count; out.fps = 1000 / out.ms; out.low = 1000 / (slow / n); out.worst = view[count - 1]; out.gpu = ctx.render?.gpu?.available ? ctx.render.gpu.ms : 0; return out;
    },
    at: (i) => ring[(head - 1 - i + N * 2) % N], get count() { return count; } };
  return out;
}

const ms = (v) => `${v.toFixed(1).replace('.', ',')} ms`;
export function fpsWidget(ui, perf) {
  let fps, time, box; const shown = () => { if (box) box.hidden = !ui.ctx.settings.showFps; };
  ui.widget('fps', { slot: 'full', hz: 4, mount(el) { const a = h('b', { class: 'num' }), b = h('span', { class: 'num' }); fps = textSlot(a); time = textSlot(b); box = h('div', { class: 'fps' }, a, h('span', {}, 'FPS'), b); el.append(box); shown(); }, update() { if (box.hidden) return; perf.read(); fps(Math.round(perf.fps)); time(ms(perf.ms)); } });
  ui.on('settings:changed', shown);
}

export function perfPanel(ui, perf) {
  const { ctx } = ui, W = 400, H = 90, line = s('polyline', { class: 'perf__line' }), goal = s('line', { class: 'perf__goal', x1: 0, x2: W }), goalText = h('span', { class: 'perf__goaltext num' }), pts = new Array(GRAPH);
  const cell = (label) => { const b = h('b', { class: 'num' }); return [h('div', { class: 'perf__cell' }, b, h('span', {}, label)), textSlot(b)]; };
  const [c1, fps] = cell('FPS im Schnitt'), [c2, low] = cell('FPS in schweren Momenten'), [c3, gpu] = cell('Grafikkarte'), [c4, size] = cell('Spielbild jetzt'); let acc = 1; const px = ctx.THREE ? new ctx.THREE.Vector2() : null;
  const el = h('div', { class: 'perf plate' }, h('div', { class: 'perf__cells' }, c1, c2, c3, c4), h('div', { class: 'perf__graph' }, s('svg', { viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: 'none', 'aria-hidden': 'true' }, goal, line), goalText));
  return { el, update(dt) {
    acc += dt; if (acc < 0.2) return; acc = 0; perf.read(); fps(Math.round(perf.fps)); low(Math.round(perf.low)); gpu(perf.gpu ? ms(perf.gpu) : 'unbekannt'); ctx.renderer.getDrawingBufferSize(px); size(`${px.x} × ${px.y}`);
    const target = 1000 / (ctx.settings.targetFps || 120), top = Math.max(target * 2.5, Math.min(perf.worst * 1.1, target * 6)), n = Math.min(GRAPH, perf.count), y = (v) => (H - (Math.min(v, top) / top) * H).toFixed(1);
    pts.length = n; for (let i = 0; i < n; i++) pts[i] = `${(W - (i / (GRAPH - 1)) * W).toFixed(1)},${y(perf.at(i))}`; line.setAttribute('points', pts.join(' ')); const g = y(target); goal.setAttribute('y1', g); goal.setAttribute('y2', g); goalText.textContent = `Ziel ${ctx.settings.targetFps}`; goalText.style.setProperty('--y', g / H);
  } };
}

const pause = (sec) => new Promise((r) => setTimeout(r, sec * 1000)), median = (a) => a.sort((x, y) => x - y)[a.length >> 1] ?? Infinity;
/** Tries the levels with the picture behind the menu and keeps the best one that reaches the target. report(text) runs along; alive() = false stops it. */
export async function autotune(ui, report, alive) {
  const { ctx } = ui, { settings } = ctx, before = { quality: settings.quality, dyn: settings.dynamicResolution }, gpu = ctx.render?.gpu, names = { low: 'Niedrig', medium: 'Mittel', high: 'Hoch' };
  const put = (quality, dyn) => ui.prefs.commit((x) => { x.quality = quality; x.dynamicResolution = dyn; });
  const measure = async (quality) => {
    report(`${names[quality]} wird gemessen`); if (settings.quality !== quality || settings.dynamicResolution) put(quality, false); await ctx.assets?.settled?.(20000); await pause(0.7);
    const list = [], seen = gpu?.ms, end = performance.now() + 1600; let useGpu = false; while (performance.now() < end && alive()) { await new Promise((r) => requestAnimationFrame(r)); if (gpu?.available && gpu.ms > 0 && gpu.ms !== seen) useGpu = true; list.push(useGpu ? gpu.ms : ctx.frameMs); } return { ms: median(useGpu ? list.slice(list.length >> 2) : list), useGpu };
  };
  const target = 1000 / (settings.targetFps || 120); let pick = 'low';
  try {
    // Without a clock on the graphics card a frame never seems shorter than one refresh of the screen, so the lowest level gives the floor.
    const base = gpu?.available ? null : (await measure('low')).ms, limit = base ? Math.max(target, base) * 1.12 : target * 0.88, fits = async (q, slack = 1) => alive() && (await measure(q)).ms <= limit * slack;
    if (base > 20) pick = 'low'; /* no screen is that slow, so the computer is */ else if (await fits('high', 1.5)) pick = 'high'; else if (await fits('medium', 1.5)) pick = 'medium'; // up to half more is covered by the dynamic resolution. Ultra stays a choice of the player: its textures can exceed the memory of the card.
    if (!alive()) { put(before.quality, before.dyn); return null; }
    put(pick, true); return names[pick];
  } catch (e) { put(before.quality, before.dyn); throw e; }
}
