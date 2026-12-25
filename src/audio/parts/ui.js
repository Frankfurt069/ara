// Elements with data-sfx are played by the menu shell itself (src/ui/shell/sound.js, ids ui_hover, ui_click, ui_back, ui_open, ui_error).
// This file covers plain controls without data-sfx, and the sounds of the match.
export default (audio, ctx) => {
  const { events, uiRoot } = ctx, ui = (n, o) => { if (audio.has('ui.' + n)) audio.play('ui.' + n, o); }, HIT = 'button,a,select,input,[role=button],[role=tab]'; let over = null;
  const plain = (e) => { const el = e.target.closest?.(HIT); return el && !el.disabled && !el.closest('[data-sfx]') ? el : null; };
  uiRoot?.addEventListener('pointerover', (e) => { const el = plain(e); if (el && el !== over) ui('hover', { volume: 0.5 }); over = el; }, { passive: true });
  uiRoot?.addEventListener('click', (e) => { if (plain(e)) ui('click'); }, { passive: true });
  events.on('hit', (e) => { if (e?.part === 'head') ui(audio.has('ui.headshot') ? 'headshot' : 'hitmarker'); else ui('hitmarker'); });
  events.on('kill', () => ui('kill', { delay: 0.05 }));
  events.on('round:start', () => ui('round_start')); events.on('round:end', () => ui('round_end'));
};
