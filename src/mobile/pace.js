// Even pictures instead of many: a 120 Hz phone would otherwise draw twice as often as asked, get hot and slow down. Every second (third, ...) beat of the screen is skipped.
// main.js starts the loop through renderer.setAnimationLoop, that is where this sits.
export function createPace(ctx) {
  const { renderer, settings } = ctx, own = renderer.setAnimationLoop.bind(renderer), gaps = new Float32Array(48); let n = 0, beat = 1000 / 60, prev = 0, last = 0, poor = 0, sum = 0, count = 0;
  const pace = { get beat() { return beat; }, get every() { return Math.max(1, Math.floor(1000 / beat / (settings.targetFps || 60) + 0.15)); } };
  function measure(gap) { gaps[n++] = gap; if (n < gaps.length) return; n = 0; gaps.sort(); const g = gaps[6]; if (g > 3 && g < 60) beat = g; } // the short gaps show the screen, the long ones the work
  renderer.setAnimationLoop = (fn) => own(fn && ((now, frame) => {
    const gap = now - prev; prev = now; if (gap > 0 && gap < 250) measure(gap); const every = pace.every; if (every > 1 && now - last < (every - 0.5) * beat) return;
    if (ctx.state === 'playing' && now - last < 250) { sum += now - last; count++; if (sum > 5000) { judge(sum / count); sum = count = 0; } } last = now; fn(now, frame);
  }));
  // Twenty seconds in a row under 42 pictures although the resolution is already low: 30 even ones feel better than 38 uneven ones. Asked once, the player can go back.
  function judge(ms) {
    poor = ms > 1000 / 42 && (settings.targetFps ?? 60) > 30 && (ctx.dynres?.factor ?? 0) <= (ctx.tier?.minScale ?? 0.6) + 0.04 ? poor + 1 : 0; if (poor < 4 || settings.phone.calm) return;
    settings.phone.calm = true; ctx.ui.prefs.commit((s) => { s.targetFps = 30; }); ctx.ui.notice('ARA läuft jetzt mit gleichmäßigen 30 Bildern. Ändern kannst du das unter Einstellungen, Grafik.', 'info', 7);
  }
  return pace;
}
