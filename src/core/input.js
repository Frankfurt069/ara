// Actions, not keys: systems read input.down('fire') / input.pressed('jump').
const DEFAULT_BINDS = {
  forward: ['KeyW'], back: ['KeyS'], left: ['KeyA'], right: ['KeyD'], jump: ['Space'], sprint: ['ShiftLeft'], crouch: ['KeyC', 'ControlLeft'], prone: ['KeyZ'],
  fire: ['Mouse0'], ads: ['Mouse2'], reload: ['KeyR'], melee: ['KeyV'], grenade: ['KeyG'], tactical: ['KeyQ'], interact: ['KeyE'], inspect: ['KeyT'],
  weapon1: ['Digit1'], weapon2: ['Digit2'], scoreboard: ['Tab'], pause: ['Escape'], leanL: [], leanR: [],
};
export class Input {
  constructor(el) {
    this.el = el; this.binds = structuredClone(DEFAULT_BINDS); this.held = new Set(); this.just = new Set(); this.up = new Set();
    this.mouse = { dx: 0, dy: 0 }; this.wheel = 0; this.locked = false; this.enabled = true;
    addEventListener('keydown', (e) => { if (!this.enabled) return; if (this.locked && e.code !== 'F11' && e.code !== 'F12') e.preventDefault(); if (!e.repeat) { this.held.add(e.code); this.just.add(e.code); } });
    addEventListener('keyup', (e) => { this.held.delete(e.code); this.up.add(e.code); });
    addEventListener('mousedown', (e) => { if (!this.locked) return; this.held.add('Mouse' + e.button); this.just.add('Mouse' + e.button); });
    addEventListener('mouseup', (e) => { this.held.delete('Mouse' + e.button); this.up.add('Mouse' + e.button); });
    addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('wheel', (e) => { this.wheel += Math.sign(e.deltaY); }, { passive: true });
    addEventListener('mousemove', (e) => { if (this.locked) { this.mouse.dx += e.movementX; this.mouse.dy += e.movementY; } });
    addEventListener('blur', () => this.held.clear());
    document.addEventListener('pointerlockchange', () => { this.locked = document.pointerLockElement === el; if (!this.locked) this.held.clear(); });
  }
  lock() { const p = this.el.requestPointerLock?.({ unadjustedMovement: true }); p?.catch?.(() => this.el.requestPointerLock()?.catch?.(() => {})); }
  unlock() { if (document.pointerLockElement) document.exitPointerLock(); }
  down(a) { return this.binds[a]?.some((k) => this.held.has(k)) ?? false; }
  pressed(a) { return this.binds[a]?.some((k) => this.just.has(k)) ?? false; }
  released(a) { return this.binds[a]?.some((k) => this.up.has(k)) ?? false; }
  endFrame() { this.just.clear(); this.up.clear(); this.mouse.dx = this.mouse.dy = 0; this.wheel = 0; }
}
