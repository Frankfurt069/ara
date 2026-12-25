// Protects the player from a lost graphics context: picks a sensible first quality and restarts by itself in a simpler form.
import { trace } from './trace.js';
const ORDER = ['low', 'medium', 'high', 'ultra'], KEY = 'ara.settings.v1', CRASH = 'ara.gpuLost';
const read = (k) => { try { return localStorage.getItem(k); } catch { return null; } }, write = (k, v) => { try { localStorage.setItem(k, v); } catch { /* storage can be blocked */ } };
export function gpuName(gl) { try { const x = gl.getExtension('WEBGL_debug_renderer_info'); return String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); } catch { return 'unbekannt'; } }
export function suggestQuality(name) {
  if (/swiftshader|llvmpipe|software|basic render/i.test(name)) return 'low';
  return 'medium'; // "high" needs about 1.4 GB until the textures ship GPU-compressed; then strong cards can start higher
}
/** Sets the quality on the very first start; a choice the player saved is kept. */
export function firstQuality(settings, name) {
  let saved = {}; try { saved = JSON.parse(read(KEY) || '{}'); } catch { /* unreadable settings count as none */ }
  const checked = read('ara.safety.v1'), best = suggestQuality(name); write('ara.safety.v1', '1');
  if (!saved.quality || (!checked && ORDER.indexOf(saved.quality) > ORDER.indexOf(best))) settings.quality = best; // once for players from before this check
  const lost = +(read(CRASH) || 0); if (lost && !saved.quality) settings.quality = ORDER[Math.max(0, ORDER.indexOf(settings.quality) - lost)];
}
function panel(title, text, detail, button) {
  document.getElementById('ara-safety')?.remove(); const box = document.createElement('div'); box.id = 'ara-safety'; box.setAttribute('role', 'alertdialog');
  box.style.cssText = 'position:fixed;inset:0;z-index:9999;display:grid;place-content:center;justify-items:start;gap:16px;padding:32px;background:#0f2226;color:#f2f4f1;font:18px/1.5 system-ui,sans-serif;pointer-events:auto';
  const add = (tag, value, css) => { const e = document.createElement(tag); e.textContent = value; e.style.cssText = css; box.append(e); return e; };
  add('h1', title, 'margin:0;font-size:34px;line-height:1.1'); add('p', text, 'margin:0;max-width:56ch'); add('p', detail, 'margin:0;max-width:70ch;font-size:14px;color:#a9c0bf');
  if (button) { const b = add('button', button, 'padding:14px 22px;border:0;background:#f2f4f1;color:#0f2226;font:600 18px system-ui,sans-serif;cursor:pointer'); b.onclick = () => location.reload(); b.focus(); }
  document.body.append(box); if (document.pointerLockElement) document.exitPointerLock();
}
/** Creates the renderer; asks for less when the browser refuses the first request. */
export function createRenderer(THREE, canvas) {
  let reason = ''; const note = (e) => { reason = e.statusMessage || reason; }; canvas.addEventListener('webglcontextcreationerror', note);
  try {
    for (const powerPreference of ['high-performance', 'default', 'low-power']) {
      const options = { alpha: true, depth: true, stencil: false, antialias: false, premultipliedAlpha: true, preserveDrawingBuffer: false, powerPreference, failIfMajorPerformanceCaveat: false };
      const context = canvas.getContext('webgl2', options); if (context && !context.isContextLost()) { const recorder = trace(context), renderer = new THREE.WebGLRenderer({ canvas, context, ...options }); renderer.recorder = recorder; return renderer; }
    }
  } catch (e) { reason ||= e.message; } finally { canvas.removeEventListener('webglcontextcreationerror', note); }
  noGraphics(reason); throw new Error(`WebGL 2 is not available: ${reason}`);
}
export function noGraphics(reason) {
  panel('Dein Browser macht gerade eine Grafikpause', 'Drück die Taste F5. Meist geht es dann sofort weiter. Wenn nicht, warte zwei Minuten und drück noch einmal F5.', `Meldung des Browsers: ${String(reason || 'keine').slice(0, 240)}`);
}
// Start levels. Every loss makes the next start one level simpler, without a click:
//   0 everything   1 no soldier scene in the menu, no GPU timer   2 direct picture without post-processing   3 also without shadows
// Chrome forgives one loss per site in two minutes. After a second one only F5 (not a reload from the page) opens the site again.
const START = 'ara.start.v2', TOP = 3, PAUSE = 130000;
const stored = () => { try { return JSON.parse(read(START)) ?? {}; } catch { return {}; } };
export function startLevel() { const s = stored(), forced = new URLSearchParams(location.search).get('safe'); if (forced !== null) return Math.max(0, Math.min(TOP, +forced || 0)); return s.level ?? (+(read(CRASH) || 0) > 0 ? 1 : 0); }
export function guard(ctx, name) {
  ctx.canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault(); ctx.renderer.setAnimationLoop(null); ctx.graphicsLost = true; const s = stored(), now = Date.now(), again = now - (s.at ?? 0) < PAUSE, level = Math.min(TOP, ctx.safeLevel + 1); write(START, JSON.stringify({ level, at: now }));
    const c = ctx.canvas, detail = `${name} | Stufe ${ctx.settings.quality}, Start ${ctx.safeLevel} → ${level} | ${c.width}×${c.height} | ${ctx.state}, ${ctx.time.toFixed(1)} s | ${ctx.renderer.recorder?.report() ?? ''} | ${/(?:Chrome|Firefox|Version)\/[\d.]+/.exec(navigator.userAgent)?.[0] ?? ''}`;
    if (again) panel('Bitte drück F5', 'Die Grafik ist noch einmal ausgefallen. Mit F5 startet ARA in einer einfacheren Darstellung.', detail);
    else { panel('ARA startet neu', 'Die Grafik ist kurz ausgefallen. ARA startet gleich von selbst in einer einfacheren Darstellung.', detail); setTimeout(() => location.reload(), 4000); }
  });
}
