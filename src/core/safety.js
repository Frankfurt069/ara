// Protects the player from a lost graphics context: creates the renderer, restarts by itself in a simpler form, and runs the careful climb of startup.js.
import { trace } from './trace.js';
import { Climb, classify } from './startup.js';
import { saveSettings, setAutoQuality, storedSettings } from './settings.js';
import { keyOf } from './assets/textureManifest.js';
import { isPhone } from '../mobile/detect.js';
const CRASH = 'ara.gpuLost', START = 'ara.start.v2', PAUSE = 130000, CALM = 20, MENU = 35, PACKED = 'textures-gpu/';
// Storage can be blocked. Then the notes travel in the name of the window, which survives a reload: enough for a simpler restart, too little for the climb.
const carried = () => { try { return JSON.parse(window.name) ?? {}; } catch { return {}; } };
const read = (k) => { try { return localStorage.getItem(k); } catch { return carried()[k] ?? null; } };
const write = (k, v) => { try { localStorage.setItem(k, v); return localStorage.getItem(k) === v; } catch { try { window.name = JSON.stringify({ ...carried(), [k]: v }); } catch { /* nothing left to try */ } return false; } };
const query = new URLSearchParams(location.search); let climb = null, bc7 = true;
export function gpuName(gl) { try { const x = gl.getExtension('WEBGL_debug_renderer_info'); return String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); } catch { return 'unbekannt'; } }
/** The best quality ARA would choose by itself for this card, also shown as the default in the settings. */
export const suggestQuality = (name) => classify(name, navigator.deviceMemory).top;
const older = () => { try { return JSON.parse(read(START)) ?? {}; } catch { return {}; } };
/** Sets the quality of this start. A quality the player picked by hand always wins. */
export function firstQuality(settings, name) {
  const saved = storedSettings(), card = classify(name, navigator.deviceMemory), s = older(), losses = +(read(CRASH) || 0), lostBefore = losses > 0 || !!s.at; let hand = saved.qualityBy === 'hand' ? saved.quality : null;
  // Settings from before the climb do not tell who chose. Old versions wrote "medium" by themselves, and lower ones after every loss.
  if (saved.quality && !saved.qualityBy && read('ara.safety.v1') && !(lostBefore ? ['low', 'medium'] : [card.group === 'software' ? 'low' : 'medium']).includes(saved.quality)) { hand = saved.quality; settings.qualityBy = 'hand'; }
  let tab; try { tab = sessionStorage.getItem('ara.tab'); if (!tab) sessionStorage.setItem('ara.tab', (tab = String(Math.random()).slice(2))); } catch { tab = 'one'; }
  const wanted = query.get('quality'), forced = ['low', 'medium', 'high', 'ultra'].includes(wanted) ? wanted : null;
  climb = new Climb({ get: read, set: write }, { gpu: name, memory: navigator.deviceMemory, packed: bc7, tab, now: Date.now, hand, locked: isPhone || !!forced || query.get('safe') !== null || query.get('climb') === '0',
    build: document.querySelector('script[type=module][src]')?.src.split(/[/?]/).findLast((x) => x.endsWith('.js')) ?? 'dev', old: { level: s.level ?? (losses > 0 ? 1 : 0), quality: lostBefore ? saved.quality ?? 'low' : undefined } }).begin();
  if (isPhone) setAutoQuality(settings, 'low', true); else if (forced) setAutoQuality(settings, forced, true); else if (!hand) setAutoQuality(settings, climb.quality); else settings.quality = hand;
}
function panel(title, text, detail, button) {
  document.getElementById('ara-safety')?.remove(); const box = document.createElement('div'); box.id = 'ara-safety'; box.setAttribute('role', 'alertdialog');
  box.style.cssText = 'position:fixed;inset:0;z-index:9999;display:grid;place-content:center;justify-items:start;gap:16px;padding:32px;background:#0f2226;color:#f2f4f1;font:18px/1.5 system-ui,sans-serif;pointer-events:auto';
  const add = (tag, value, css) => { const e = document.createElement(tag); e.textContent = value; e.style.cssText = css; box.append(e); return e; };
  add('h1', title, 'margin:0;font-size:34px;line-height:1.1'); add('p', text, 'margin:0;max-width:56ch'); add('p', detail, 'margin:0;max-width:70ch;font-size:14px;color:#a9c0bf');
  if (button) { const b = add('button', button, 'padding:14px 22px;border:0;background:#f2f4f1;color:#0f2226;font:600 18px system-ui,sans-serif;cursor:pointer'); b.onclick = () => location.reload(); b.focus(); }
  document.body.append(box); if (document.pointerLockElement) document.exitPointerLock(); return box;
}
/** Creates the renderer; asks for less when the browser refuses the first request. */
export function createRenderer(THREE, canvas) {
  let reason = ''; const note = (e) => { reason = e.statusMessage || reason; }; canvas.addEventListener('webglcontextcreationerror', note);
  try {
    for (const powerPreference of ['high-performance', 'default', 'low-power']) {
      const options = { alpha: true, depth: true, stencil: false, antialias: isPhone, premultipliedAlpha: true, preserveDrawingBuffer: false, powerPreference, failIfMajorPerformanceCaveat: false };
      const context = canvas.getContext('webgl2', options); if (context && !context.isContextLost()) { bc7 = !!context.getExtension('EXT_texture_compression_bptc'); const recorder = trace(context), renderer = new THREE.WebGLRenderer({ canvas, context, ...options }); renderer.recorder = recorder; return renderer; }
    }
  } catch (e) { reason ||= e.message; } finally { canvas.removeEventListener('webglcontextcreationerror', note); }
  noGraphics(reason); throw new Error(`WebGL 2 is not available: ${reason}`);
}
export function noGraphics(reason) {
  const blocked = /block/i.test(String(reason)), box = panel('Dein Browser macht gerade eine Grafikpause', blocked ? '' : isPhone ? 'Schließ andere Tabs und Apps und lade die Seite neu. Auf einem iPhone braucht ARA mindestens iOS 16.' : 'Drück die Taste F5. Meist geht es dann sofort weiter. Wenn nicht, warte zwei Minuten und drück noch einmal F5.', `Meldung des Browsers: ${String(reason || 'keine').slice(0, 240)}`); if (!blocked) return;
  // After a loss Chrome refuses 3D for about two minutes. F5 lifts that at once; otherwise a tiny canvas finds out when it is over.
  const end = Date.now() + PAUSE; let n = 0; const tick = () => {
    const left = Math.max(0, Math.ceil((end - Date.now()) / 1000)); box.querySelector('p').textContent = `ARA startet in ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')} von selbst neu. Schneller geht es mit der Taste F5.`;
    if (++n % 5 || document.hidden) return; const c = document.createElement('canvas'); c.width = c.height = 1; if (c.getContext('webgl2')) { clearInterval(timer); location.reload(); } else if (!left) { clearInterval(timer); box.querySelector('p').textContent = 'Drück die Taste F5, dann startet ARA neu.'; }
  }, timer = setInterval(tick, 1000); tick();
}
// Start levels: 0 everything   1 no soldier scene in the menu, no GPU timer   2 direct picture without post-processing   3 also without shadows
// startup.js climbs them one step per start. A loss takes back the last step; without one the next start is one level simpler. Neither needs a click.
export function startLevel() { const forced = query.get('safe'); if (forced !== null) return Math.max(0, Math.min(3, +forced || 0)); if (isPhone) return Date.now() - (older().at ?? 0) < 600000 ? 3 : 2; /* phones never climb: the simple picture, without shadows for ten minutes after a loss */ return climb?.level ?? 0; }
export function guard(ctx, name) {
  ctx.climb = climb; const { events, canvas } = ctx; packedTextures(ctx); watch(ctx);
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault(); ctx.renderer.setAnimationLoop(null); if (ctx.graphicsLost) return; ctx.graphicsLost = true; const now = Date.now(), again = now - (older().at ?? 0) < PAUSE, step = climb.lost(), text = (c) => `${c.quality}/${c.level}`; write(START, JSON.stringify({ level: step.now.level, at: now }));
    const detail = `${name} | Stufe ${ctx.settings.quality}, Start ${ctx.safeLevel} | ${text(step.was)} → ${text(step.now)}${step.undone ? ', letzter Schritt zurück' : ''} | ${canvas.width}×${canvas.height} | ${ctx.state}, ${ctx.time.toFixed(1)} s | ${ctx.renderer.recorder?.report() ?? ''} | ${/(?:Chrome|Firefox|Version)\/[\d.]+/.exec(navigator.userAgent)?.[0] ?? ''}`;
    const form = step.undone ? 'wieder mit der Darstellung, die vorher gut lief' : 'in einer einfacheren Darstellung';
    if (again && isPhone) panel('ARA braucht einen Neustart', 'Die Grafik ist noch einmal ausgefallen. Schließ andere Apps und Tabs, dann starte ARA neu.', detail, 'Neu starten');
    else if (again) panel('Bitte drück F5', `Die Grafik ist noch einmal ausgefallen. Mit F5 startet ARA ${form}.`, detail);
    else { panel('ARA startet neu', `Die Grafik ist kurz ausgefallen. ARA startet gleich von selbst, ${form}.`, detail); setTimeout(() => location.reload(), 4000); }
  });
  events.on('settings:changed', (s) => { if (s?.qualityBy === 'hand') climb.picked(s.quality); });
}
/** Watches the run once a second: calm time proves the picture, and after a while in the menu one step up is taken at once. */
function watch(ctx) {
  const test = +query.get('climb') || 0, calmTime = test || CALM, menuTime = test ? test * 1.5 : MENU, { events, settings } = ctx; let good = 0, played = 0, menu = 0, frame = 0, slow = 0, beat = 0, up = false, calm = false, slowBefore = false, quality = settings.quality;
  const reset = () => { good = played = slow = 0; calm = slowBefore = false; quality = settings.quality; }, open = (on) => { if (!ctx.graphicsLost) climb.beat(on); };
  addEventListener('pagehide', () => open(false)); addEventListener('pageshow', (e) => { if (e.persisted) open(true); }); document.addEventListener('visibilitychange', () => open(!document.hidden));
  events.on('state', ({ state }) => { if (state !== 'menu') menu = 0; });
  const timer = setInterval(() => {
    if (ctx.graphicsLost) { clearInterval(timer); return; } if (document.hidden) return; if (++beat % 10 === 0) climb.beat(); if (!ctx.ready) return;
    if (!up && ctx.renderer.recorder?.frame > 2) { up = true; climb.ready(); } if (settings.quality !== quality) reset();
    const drawn = ctx.renderer.recorder?.frame ?? 0, moved = drawn > frame; frame = drawn; if (!up || !moved || (ctx.assets?.progress ?? 1) < 1) return;
    if (ctx.errors.some((e) => /^core\/pipeline/.test(e.name)) || ctx.renderer.recorder?.bad.some((n) => /EffectMaterial|N8AO|Luminance|sampling/i.test(n)) || (ctx.packed?.failed && !ctx.packed.ok)) { climb.fault(); return; }
    good++; if (ctx.state === 'playing') played++; if (ctx.state === 'menu') menu++; if (!test && ctx.dynres?.struggling) slow++;
    if (good >= calmTime) { const isSlow = slow > good * 0.6; climb.calm({ room: !!ctx.dynres?.spare(), slow: isSlow && slowBefore, played: played >= calmTime * 0.6 }); calm = !isSlow; slowBefore = isSlow; good = slow = 0; if (ctx.state !== 'playing') played = 0; }
    if (!calm || ctx.state !== 'menu' || menu < menuTime) return; const next = climb.menuStep(); if (!next) return;
    setAutoQuality(settings, next); saveSettings(settings); reset(); events.emit('settings:changed', settings); ctx.ui?.notice?.('Deine Grafikkarte hat Reserven: ARA zeigt jetzt mehr Details.', 'info', 6);
  }, 1000);
}
/**
 * From 2K on the map textures come as KTX2 files, which stay compressed on the card: 1 byte per pixel instead of 4. The library asks for a made-up file name,
 * so the list of compressed files may arrive late; a texture without such a file, or a transcoder that does not run, leads to the WebP file as before.
 */
function packedTextures(ctx) {
  const off = ctx.events.on('load:progress', () => {
    const library = ctx.assets?.library; if (!library) return; off(); const { manifest, ktx2 } = library, plain = ktx2.loadAsync.bind(ktx2), count = (ctx.packed = { ok: 0, failed: 0 });
    library.manifest = { files: manifest.files, candidates: (url, size) => [...(size >= 2048 && url.startsWith('textures/') ? [`${PACKED}?${keyOf(url)}@${size}.ktx2`] : []), ...manifest.candidates(url, size)] };
    ktx2.loadAsync = async (url, progress) => {
      const at = url.indexOf(PACKED + '?'); if (at < 0) return plain(url, progress); const [key, size] = url.slice(at + PACKED.length + 1, -5).split('@'), { loadPacked, NOT_PACKED } = await import('./compressed.js');
      try { const t = await loadPacked(key, ctx.renderer, { size: +size, flipY: true }); count.ok++; return t; } catch (e) { if (e.message !== NOT_PACKED) { if (!count.failed++) console.warn('[textures] compressed files do not work here:', e.message); } throw e; }
    };
  });
}
