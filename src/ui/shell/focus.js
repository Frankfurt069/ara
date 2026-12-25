// Arrow keys move between controls of the open screen. Controls that use arrows themselves (sliders, selects, text) keep them.
const FOCUSABLE = 'button:not(:disabled),a[href],input:not(:disabled),select:not(:disabled),[tabindex="0"]';
const DIR = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
export function moveFocus(screen, code) {
  const dir = DIR[code], from = document.activeElement; if (!dir || !screen) return false;
  if (from?.matches?.('select,textarea,input:not([type=checkbox]):not([type=radio]):not([type=button])') && !(from.type === 'range' && dir[1])) return false;
  const all = [...screen.querySelectorAll(FOCUSABLE)].filter((e) => e.offsetParent); if (!all.length) return false;
  if (!screen.contains(from) || from === screen) { (screen.querySelector('[data-first]') ?? all[0]).focus(); return true; }
  const a = from.getBoundingClientRect(), ax = a.x + a.width / 2, ay = a.y + a.height / 2; let best = null, score = Infinity;
  for (const e of all) { if (e === from) continue; const b = e.getBoundingClientRect(), dx = b.x + b.width / 2 - ax, dy = b.y + b.height / 2 - ay, along = dx * dir[0] + dy * dir[1], across = Math.abs(dx * dir[1]) + Math.abs(dy * dir[0]); if (along > 2 && along + across * 2.2 < score) { score = along + across * 2.2; best = e; } }
  best?.focus(); best?.scrollIntoView({ block: 'nearest' }); return true;
}
