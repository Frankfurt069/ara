// Key labels for the player's real keyboard layout (on a German keyboard the code "KeyZ" is labelled Y).
const NAMED = { Space: 'Leertaste', ShiftLeft: 'Umschalt', ShiftRight: 'Umschalt rechts', ControlLeft: 'Strg', ControlRight: 'Strg rechts', AltLeft: 'Alt', AltRight: 'Alt Gr', Tab: 'Tab', Escape: 'Esc', Enter: 'Eingabe', Backspace: 'Rücktaste', CapsLock: 'Feststell',
  ArrowUp: 'Pfeil oben', ArrowDown: 'Pfeil unten', ArrowLeft: 'Pfeil links', ArrowRight: 'Pfeil rechts', Mouse0: 'Maus links', Mouse1: 'Mausrad', Mouse2: 'Maus rechts', Mouse3: 'Maus 4', Mouse4: 'Maus 5' };
export const ACTIONS = { forward: 'Vorwärts', back: 'Rückwärts', left: 'Links', right: 'Rechts', jump: 'Springen und klettern', sprint: 'Sprinten', crouch: 'Ducken und rutschen', prone: 'Hinlegen', fire: 'Schießen', ads: 'Zielen', reload: 'Nachladen', melee: 'Nahkampf', grenade: 'Granate', tactical: 'Taktische Ausrüstung', interact: 'Benutzen', inspect: 'Waffe ansehen', light: 'Lampe oder Laser an und aus', sight: 'Visier wechseln', weapon1: 'Primärwaffe', weapon2: 'Sekundärwaffe', scoreboard: 'Punktetafel', pause: 'Pause', leanL: 'Nach links lehnen', leanR: 'Nach rechts lehnen' };
export function createKeys(ctx) {
  let layout = null; const waiting = new Set();
  navigator.keyboard?.getLayoutMap?.().then((m) => { layout = m; for (const fn of waiting) fn(); }).catch(() => {});
  const name = (code) => { if (!code) return 'nicht belegt'; if (NAMED[code]) return NAMED[code]; const l = layout?.get(code); if (l) return l === 'ß' ? l : l.toUpperCase(); return code.replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'Num '); };
  return { name, action: (a) => ACTIONS[a] ?? a, forAction: (a) => name(ctx.input?.binds?.[a]?.[0]),
    /** Runs fn again when the layout becomes known or a binding changes. Returns an unsubscribe function. */
    watch(fn) { waiting.add(fn); const off = ctx.events.on('settings:changed', fn); return () => { waiting.delete(fn); off(); }; } };
}
