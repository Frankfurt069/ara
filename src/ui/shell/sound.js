// UI sounds go through ctx.audio with ids "ui_hover", "ui_click", "ui_back", "ui_open", "ui_error". Silent until the audio system has them.
export function createSound(ctx, root) {
  let lastHover = null;
  const play = (id, opts) => { try { ctx.audio?.play?.('ui_' + id, opts); } catch { /* a missing sound must not break a click */ } };
  root.addEventListener('click', (e) => { const el = e.target.closest?.('[data-sfx]'); if (el && !el.disabled) play(el.dataset.sfx); });
  root.addEventListener('pointerover', (e) => { const el = e.target.closest?.('[data-sfx]') ?? null; if (el && el !== lastHover) play('hover', { volume: 0.5 }); lastHover = el; });
  return play;
}
