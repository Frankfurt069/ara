// Actions, not keys: systems read input.down('fire') / input.pressed('jump').
// On a phone (src/mobile/touch.js) buttons arrive as '@fire' and the stick as numbers in input.axis: down('forward') is then 0..1 instead of true.
const DEFAULT_BINDS = {
  forward: ['KeyW'], back: ['KeyS'], left: ['KeyA'], right: ['KeyD'], jump: ['Space'], sprint: ['ShiftLeft'], crouch: ['KeyC', 'ControlLeft'], prone: ['KeyZ'],
  fire: ['Mouse0'], ads: ['Mouse2'], reload: ['KeyR'], melee: ['KeyV'], grenade: ['KeyG', 'Digit3'], tactical: ['KeyH', 'Digit4'], interact: ['KeyF'], inspect: ['KeyT'], light: ['KeyN', 'KeyL'], sight: ['KeyB', 'Mouse1'],
  weapon1: ['Digit1'], weapon2: ['Digit2'], scoreboard: ['Tab'], pause: ['Escape'], leanL: ['KeyQ'], leanR: ['KeyE'],
};
export class Input {
  constructor(el) {
    this.el = el; this.binds = structuredClone(DEFAULT_BINDS); this.held = new Set(); this.just = new Set(); this.up = new Set();
    this.mouse = { dx: 0, dy: 0 }; this.wheel = 0; this.locked = false; this.enabled = true; this.touch = false; this.axis = {}; this.fingers = new Map();
    addEventListener('keydown', (e) => { if (!this.enabled) return; if (this.locked && !['F11', 'F12', 'Escape'].includes(e.code)) e.preventDefault(); /* Escape: the menus listen for it, in full screen it does not release the mouse */ if (!e.repeat) { this.held.add(e.code); this.just.add(e.code); } });
    addEventListener('keyup', (e) => { this.held.delete(e.code); this.up.add(e.code); });
    addEventListener('mousedown', (e) => { if (!this.locked || this.touch) return; this.held.add('Mouse' + e.button); this.just.add('Mouse' + e.button); });
    addEventListener('mouseup', (e) => { this.held.delete('Mouse' + e.button); this.up.add('Mouse' + e.button); });
    addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('wheel', (e) => { this.wheel += Math.sign(e.deltaY); }, { passive: true });
    addEventListener('mousemove', (e) => { if (this.locked && !this.touch) { this.mouse.dx += e.movementX; this.mouse.dy += e.movementY; } });
    addEventListener('blur', () => this.held.clear());
    document.addEventListener('pointerlockchange', () => { if (this.touch) return; this.locked = document.pointerLockElement === el; if (!this.locked) this.held.clear(); });
  }
  /** Touch controls: no pointer lock, `locked` then only means that the view follows the finger. */
  setTouch() { this.touch = true; }
  tap(a) { this.just.add('@' + a); this.up.add('@' + a); }
  /** One finger on a button; the action ends when the last finger on it is gone. */
  press(a, on, id = 0) { const k = '@' + a, f = this.fingers.get(k) ?? new Set(); this.fingers.set(k, f); if (on) { f.add(id); if (!this.held.has(k)) this.just.add(k); this.held.add(k); } else if (f.delete(id) && !f.size) { this.held.delete(k); this.up.add(k); } }
  release() { for (const [k, f] of this.fingers) { f.clear(); if (this.held.delete(k)) this.up.add(k); } this.axis = {}; }
  lock() { if (this.touch) { this.locked = true; return; } const p = this.el.requestPointerLock?.({ unadjustedMovement: true }); p?.catch?.(() => this.el.requestPointerLock()?.catch?.(() => {})); }
  unlock() { if (this.touch) { this.locked = false; this.release(); return; } if (document.pointerLockElement) document.exitPointerLock(); }
  down(a) { if (this.binds[a]?.some((k) => this.held.has(k))) return true; return this.touch ? (this.axis[a] > 0 ? this.axis[a] : this.held.has('@' + a)) : false; }
  pressed(a) { return (this.binds[a]?.some((k) => this.just.has(k)) ?? false) || (this.touch && this.just.has('@' + a)); }
  released(a) { return (this.binds[a]?.some((k) => this.up.has(k)) ?? false) || (this.touch && this.up.has('@' + a)); }
  endFrame() { this.just.clear(); this.up.clear(); this.mouse.dx = this.mouse.dy = 0; this.wheel = 0; }
}
