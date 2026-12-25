// How the HUD moves without layout work: every moving part is a paused animation, and a new value only sets its time.
// That is a plain number per change: no style strings, no inherited variables, no layout reads, and rem units follow the window by themselves.

/** const set = scrub(el, { transform: 'scaleX(0)' }, { transform: 'none' }); set(0..1) */
export function scrub(el, from, to) {
  const a = el.animate([from, to], { duration: 1000, fill: 'both' }); a.pause(); let last = -1;
  return (v) => { v = v > 0 ? (v < 1 ? v : 1) : 0; if (v !== last) { last = v; a.currentTime = v * 1000; } };
}
/** Fill level for a bar with a fixed outline: the fill slides under the clipped frame, so the notch keeps its shape. */
export function level(el) { const set = scrub(el, { transform: 'translate3d(-100%,0,0)' }, { transform: 'translate3d(0,0,0)' }); return (v) => set(Math.round(v * 1000) / 1000); }
/** const go = kick(el, keyframes, ms, ui); go() replays one stored animation. Silent when the player wants reduced motion. */
export function kick(el, frames, ms, ui) {
  const a = el.animate(frames, { duration: ms, easing: 'cubic-bezier(.2,.8,.2,1)' }); a.cancel();
  return () => { if (ui.prefs.ui.reducedMotion) return; a.currentTime = 0; a.play(); };
}
/** Text that is only built when the number behind it changes. */
export function numberSlot(el, format = String) { const node = document.createTextNode(''); el.replaceChildren(node); let last = NaN; return (v) => { if (v !== last) { last = v; node.data = format(v); } }; }
