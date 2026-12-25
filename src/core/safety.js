// Protects the player from a lost graphics context: picks a sensible first quality, and offers a stable restart instead of a white page.
import { saveSettings } from './settings.js';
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
  const chrome = /Chrome\//.test(navigator.userAgent), address = /Edg\//.test(navigator.userAgent) ? 'edge://restart' : 'chrome://restart';
  panel('Dein Browser sperrt gerade die 3D-Grafik', chrome ? `Das passiert nach einem Grafikabbruch. Fenster schließen reicht oft nicht, weil der Browser im Hintergrund weiterläuft. Gib ${address} in die Adresszeile ein und drück Enter. Der Browser startet dann richtig neu, deine Tabs kommen zurück.` : 'Beende den Browser vollständig und öffne ihn neu. Hilft das nicht, schalte in den Einstellungen die Hardwarebeschleunigung ein.', `Meldung des Browsers: ${String(reason || 'keine').slice(0, 240)}`, 'Noch einmal versuchen');
  if (chrome) { const b = document.createElement('button'); b.textContent = `${address} kopieren`; b.style.cssText = 'padding:12px 20px;border:2px solid #a9c0bf;background:none;color:#f2f4f1;font:600 16px system-ui,sans-serif;cursor:pointer'; b.onclick = () => navigator.clipboard?.writeText(address).then(() => { b.textContent = 'Kopiert, jetzt in die Adresszeile einfügen'; }, () => { b.textContent = `Bitte abtippen: ${address}`; }); document.getElementById('ara-safety').append(b); }
}
export function guard(ctx, name) {
  ctx.canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault(); ctx.renderer.setAnimationLoop(null); const was = ctx.settings.quality, next = ORDER[Math.max(0, ORDER.indexOf(was) - 1)];
    ctx.settings.quality = next; saveSettings(ctx.settings); write(CRASH, String(+(read(CRASH) || 0) + 1)); ctx.graphicsLost = true;
    const c = ctx.canvas; panel('Die Grafik wurde unterbrochen', 'Dein Browser hat die 3D-Grafik beendet. Mach bitte einen Screenshot von dieser Seite: Der kleine Text unten zeigt, welcher Schritt schuld war. Beim Neustart prüft ARA jeden Schritt einzeln und überspringt den schuldigen. Das Laden dauert dann länger.', `Grafikkarte: ${name} | Stufe: ${was} → ${next} | Bild: ${c.width}×${c.height} | Zustand: ${ctx.state}, ${ctx.time.toFixed(1)} s | ${ctx.renderer.recorder?.report() ?? ''}`, 'Stabil neu starten');
  });
}
