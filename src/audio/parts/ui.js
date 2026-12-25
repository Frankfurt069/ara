// Menu sounds hang on the DOM, so the UI team has nothing to call: any button, link, input or [data-sfx] in ctx.uiRoot.
// data-sfx="back" plays ui.back, data-sfx="none" is silent.
export default (audio, ctx) => {
  const { events, uiRoot } = ctx, ui = (n, o) => { if (audio.has('ui.' + n)) audio.play('ui.' + n, o); }, HIT = 'button,a,select,input,[role=button],[role=tab],[data-sfx]'; let over = null;
  uiRoot?.addEventListener('pointerover', (e) => { const el = e.target.closest?.(HIT); if (el && el !== over && !el.disabled && el.dataset.sfx !== 'none') ui('hover'); over = el; }, { passive: true });
  uiRoot?.addEventListener('click', (e) => { const el = e.target.closest?.(HIT), k = el?.dataset.sfx; if (el && k !== 'none') ui(k && audio.has('ui.' + k) ? k : 'click'); }, { passive: true });
  events.on('hit', (e) => { if (e?.part === 'head') ui(audio.has('ui.headshot') ? 'headshot' : 'hitmarker'); else ui('hitmarker'); });
  events.on('kill', () => ui('kill', { delay: 0.05 }));
  events.on('round:start', () => ui('round_start')); events.on('round:end', () => ui('round_end'));
};
