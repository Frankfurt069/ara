// Menu controls and the sounds of a match that only the player hears. Files and levels: tools/audio/ui.py -> public/audio/ui.json.
// Elements with data-sfx are played by the menu shell itself (src/ui/shell/sound.js, ids ui_hover, ui_click, ui_back, ui_open, ui_error).
const HIT = 'button,a,select,input,[role=button],[role=tab]', RANK = { limb: 1, torso: 2, head: 3 }, COUNTDOWN = 3;

export default (audio, ctx) => {
  const { events, uiRoot } = ctx, ui = (n, o) => (audio.has('ui.' + n) ? audio.play('ui.' + n, o) : 0);

  // Plain controls without data-sfx.
  let over = null;
  const plain = (e) => { const el = e.target.closest?.(HIT); return el && !el.disabled && !el.closest('[data-sfx]') ? el : null; };
  uiRoot?.addEventListener('pointerover', (e) => { const el = plain(e); if (el && el !== over) ui('hover', { volume: 0.5 }); over = el; }, { passive: true });
  uiRoot?.addEventListener('click', (e) => { if (plain(e)) ui('click'); }, { passive: true });

  // Hits of one shot (pellets, penetration) are collected and answered once, by the best of them, like the mark on the screen.
  let best = 0, killed = 0, queued = false;
  const LIMB = { volume: 0.72, rate: 1.06 }, LATER = { delay: 0.045 };
  const answer = () => {
    queued = false;
    if (best === 3 && audio.has('ui.headshot')) ui('headshot'); else if (best) ui('hitmarker', best === 1 && !killed ? LIMB : undefined);
    if (killed) ui(killed === 2 && audio.has('ui.kill_head') ? 'kill_head' : 'kill', LATER);
    best = killed = 0;
  };
  const note = () => { if (!queued) { queued = true; queueMicrotask(answer); } };
  events.on('hit', (e) => { best = Math.max(best, RANK[e?.part] ?? 2); note(); });
  events.on('kill', (e) => { killed = Math.max(killed, e?.headshot ? 2 : 1); note(); });

  // Shift change. A hard shift (kind other than normal) has its own signal.
  events.on('round:start', (e) => ui(e?.kind && e.kind !== 'normal' && audio.has('ui.round_alarm') ? 'round_alarm' : 'round_start'));
  events.on('round:end', (e) => { ui('round_end'); if (e?.flawless) ui('flawless', { delay: 0.95 }); });
  events.on('mode:end', () => ui('match_end'));

  // The last seconds before a shift tick down.
  let left = 0;
  return { update() {
    const hud = ctx.mode?.hud, t = ctx.state === 'playing' && hud && (hud.phase === 'prep' || hud.phase === 'break') ? hud.timer : null, n = t > 0 ? Math.ceil(t) : 0;
    if (n !== left) { if (n && n < left && n <= COUNTDOWN) ui('tick', { rate: n === 1 ? 1.122 : 1 }); left = n; }
  } };
};
