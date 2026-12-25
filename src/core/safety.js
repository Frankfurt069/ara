// Protects the player from a lost graphics context: picks a sensible first quality, and offers a stable restart instead of a white page.
import { saveSettings } from './settings.js';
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
export function noGraphics(error) { panel('3D-Grafik ist nicht verfügbar', 'Schließe den Browser ganz und öffne ihn neu. Hilft das nicht, schalte in den Browser-Einstellungen unter „System“ die Hardwarebeschleunigung ein.', String(error?.message ?? error).slice(0, 200), 'Noch einmal versuchen'); }
export function guard(ctx, name) {
  ctx.canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault(); ctx.renderer.setAnimationLoop(null); const was = ctx.settings.quality, next = ORDER[Math.max(0, ORDER.indexOf(was) - 1)];
    ctx.settings.quality = next; saveSettings(ctx.settings); write(CRASH, String(+(read(CRASH) || 0) + 1)); ctx.graphicsLost = true;
    const c = ctx.canvas; panel('Die Grafik wurde unterbrochen', 'Dein Browser hat die 3D-Grafik beendet. Der Neustart lädt das Spiel mit einer sparsameren Stufe. In den Einstellungen kannst du sie wieder erhöhen.', `Grafikkarte: ${name} | Stufe: ${was} → ${next} | Bild: ${c.width}×${c.height} | Zeit im Spiel: ${ctx.time.toFixed(1)} s`, 'Stabil neu starten');
  });
}
