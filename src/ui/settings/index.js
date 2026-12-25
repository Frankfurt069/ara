import './style.css';
import { TABS, itemsOf, get, set, clean } from './schema.js';
import { createBinds } from './binds.js';
import { createPerf, fpsWidget } from './perf.js';
import { createPage } from './page.js';
const safety = Object.values(import.meta.glob('../../core/safety.js', { eager: true }))[0];
// ui.modules.settings. The options are data in schema.js, this file keeps them valid and applies those no other system applies.
//   open(tab)            tabs: grafik maus tasten ton spiel fadenkreuz zugang
//   add(tab, item, group) further option of another module, same fields as in schema.js; call it in create(ui). Values land in ctx.settings[item.path].
//   perf                 { fps, ms, low, gpu } after perf.read()
//   binds                label(action), of(action), assign, clear, reset
export function create(ui) {
  const { ctx } = ui, { settings } = ctx, calm = settings.ui.reducedMotion, first = settings.viewBob === undefined;
  if (first && Number.isFinite(settings.cameraShake)) settings.viewBob = settings.cameraShake; // the camera used one value for both before
  const adopt = (item) => { if (!item.path || item.live) return; if (item.system) item.def = matchMedia('(prefers-reduced-motion: reduce)').matches; set(settings, item.path, clean(item, get(settings, item.path) ?? item.def)); };
  const gl = ctx.renderer?.getContext?.(), rec = safety?.suggestQuality?.(safety.gpuName?.(gl) ?? ''); for (const item of itemsOf(TABS[0])) if (item.path === 'quality' && item.options.some(([v]) => v === rec)) item.def = rec; // the core knows what the graphics card can bear
  for (const tab of TABS) itemsOf(tab).forEach(adopt); settings.ui.reducedMotion = !!calm;
  const binds = createBinds(ui), perf = createPerf(ctx), page = createPage(ui, { binds, perf, adopt });

  // What only this module applies: resolution limit, brightness, mono sound, key bindings.
  let scale = 0, light = 1, limit = settings.maxPixelRatio;
  function apply() {
    binds.apply();
    const dpr = devicePixelRatio || 1, want = settings.renderScale < 0.995 ? dpr * settings.renderScale : Math.max(2, dpr); settings.maxPixelRatio = want; if (settings.renderScale !== scale || want !== limit) { scale = settings.renderScale; limit = want; ctx.dynres?.refresh?.(); }
    if (ctx.renderer && settings.brightness !== light) { ctx.renderer.toneMappingExposure *= settings.brightness / light; light = settings.brightness; } // a factor, so an exposure set by the picture team stays
    const out = ctx.audio?.graph?.master; if (out && out.channelCountMode !== (settings.monoAudio ? 'explicit' : 'max')) { out.channelCount = settings.monoAudio ? 1 : 2; out.channelCountMode = settings.monoAudio ? 'explicit' : 'max'; }
  }
  apply(); ctx.events.on('settings:changed', apply); addEventListener('resize', () => { if (settings.renderScale < 0.995) apply(); });
  fpsWidget(ui, perf); ui.screen('settings', page);
  return { open: (tab) => ui.open('settings', { tab }), perf, binds, tabs: TABS,
    add(tabId, item, groupTitle = 'Weitere') { const tab = TABS.find((t) => t.id === tabId); if (!tab || itemsOf(tab).some((i) => i.path === item.path)) return; let g = tab.groups.find((x) => x.title === groupTitle); if (!g) tab.groups.push((g = { title: groupTitle, items: [] })); if (item.type === 'switch') item.options ??= [[false, 'Aus'], [true, 'An']]; g.items.push(item); adopt(item); page.rebuild(); },
    update() { perf.sample(); } };
}
