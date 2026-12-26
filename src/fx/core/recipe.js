import * as THREE from 'three';
import { rnd, range, basis, inCone } from './random.js';
// A recipe describes one kind of puff, spark or flash. Build it once at load; burst() never allocates.
const DEFAULTS = {
  sheet: 'smoke',        // sheet name, or 'glow' for an untextured spark
  layer: 'soft',         // soft = smoke resolution, sharp = full resolution, view = in the viewmodel scene, distort = heat haze
  count: [4, 6], life: [0.6, 1], speed: [1, 2], cone: 0.4, // half-angle in radians
  along: [0, 0], radius: 0,                    // spawn offset along the direction, and random offset around it (m)
  size0: [0.1, 0.15], size1: [0.4, 0.6], grow: 2, // grow > 1: quick at first, then slow
  spin: [-0.5, 0.5], turned: true,             // random start rotation
  color: [1, 1, 1], tint: 0.08, alpha: [0.6, 0.8], // linear colour, may exceed 1 for glow
  drag: [2, 3], gravity: 0, wind: 0.5, turbulence: 0, floor: false, // floor: rest and bounce on the ground below
  frames: 'variants', fps: 0,                  // 'variants' = one random still per particle, 'play' = whole flipbook over life, or [first, count]
  stretch: 0,                                  // seconds of motion a streak covers
  fadeIn: 0.05, fadeOut: 0.6, additive: 0, heat: 0, lit: 1, inherit: 0,
  instant: false,                              // born with the next picture, so the first frame shows it at full strength
  shade: 0,                                    // 1: unlit specks of earth or water get darker under a roof
};
const T = new THREE.Vector3(), B = new THREE.Vector3(), D = new THREE.Vector3(), DOWN = new THREE.Vector3(0, -1, 0), UP = new THREE.Vector3(0, 1, 0), O = new THREE.Vector3();
const pair = (v) => (Array.isArray(v) ? v : [v, v]);

export class Recipe {
  constructor(core, o) {
    const r = { ...DEFAULTS, ...o }; this.core = core; this.system = core.system(r.sheet, r.layer);
    for (const k of ['count', 'life', 'speed', 'along', 'size0', 'size1', 'spin', 'alpha', 'drag']) this[k] = pair(r[k]);
    for (const k of ['cone', 'radius', 'grow', 'turned', 'tint', 'gravity', 'wind', 'turbulence', 'floor', 'fps', 'stretch', 'fadeIn', 'fadeOut', 'additive', 'heat', 'lit', 'inherit', 'shade', 'instant']) this[k] = r[k];
    this.color = Array.isArray(r.color) ? new THREE.Color(...r.color) : new THREE.Color(r.color);
    const s = this.system.sheet, all = s ? s.frames ?? s.cols * s.rows : 1, variants = s?.variants ?? 1, len = Math.max(1, Math.floor(all / variants));
    if (Array.isArray(r.frames)) [this.first, this.length, this.variants] = [r.frames[0], r.frames[1], 1];
    else if (r.still) [this.first, this.length, this.variants] = [r.still[0], 1, r.still[1]]; // one random picture out of a part of the sheet
    else if (r.frames === 'play' || (variants < all && r.frames === 'variants')) [this.first, this.length, this.variants] = [0, len, variants]; // an animated sheet always plays
    else [this.first, this.length, this.variants] = [0, 1, all];
  }
  /** Spawns particles at pos along dir. scale multiplies sizes and speeds, amount multiplies the count. system.last is the place of the newest one in system.data. */
  burst(pos, dir = UP, scale = 1, amount = 1, velocity = null) {
    const c = this.core, want = range(this.count) * amount * c.countScale, n = Math.floor(want) + (rnd() < want % 1 ? 1 : 0); if (n < 1) return;
    const sys = this.system, d = sys.data, now = c.uniforms.uTime.value, floor = this.floor ? c.floorBelow(pos) : -1e4, lit = this.lit > 0 ? Math.max(0.01, this.lit * c.openness(sys.layer === 'view' ? c.ctx.camera.position : pos)) : 0;
    const dim = this.shade ? 1 - this.shade * 0.85 * (1 - c.openness(pos)) : 1; basis(dir, T, B);
    for (let i = 0; i < n; i++) {
      const life = range(this.life), v = range(this.speed) * scale, along = range(this.along) * scale, o = sys.next(now + life); inCone(dir, T, B, this.cone, D);
      const a = rnd() * 6.2832, r = Math.sqrt(rnd()) * this.radius * scale, x = Math.cos(a) * r, y = Math.sin(a) * r, h = dim * (1 + (rnd() - 0.5) * 2 * this.tint);
      d[o] = pos.x + D.x * along + T.x * x + B.x * y; d[o + 1] = pos.y + D.y * along + T.y * x + B.y * y; d[o + 2] = pos.z + D.z * along + T.z * x + B.z * y; d[o + 3] = now;
      d[o + 4] = D.x * v; d[o + 5] = D.y * v; d[o + 6] = D.z * v; d[o + 7] = life;
      if (velocity && this.inherit) { d[o + 4] += velocity.x * this.inherit; d[o + 5] += velocity.y * this.inherit; d[o + 6] += velocity.z * this.inherit; }
      d[o + 8] = range(this.size0) * scale; d[o + 9] = range(this.size1) * scale; d[o + 10] = this.turned ? rnd() * 6.2832 : 0; d[o + 11] = range(this.spin);
      d[o + 12] = this.color.r * h; d[o + 13] = this.color.g * h; d[o + 14] = this.color.b * h; d[o + 15] = range(this.alpha);
      d[o + 16] = range(this.drag); d[o + 17] = this.gravity; d[o + 18] = floor; d[o + 19] = this.turbulence * scale;
      d[o + 20] = this.first + ((rnd() * this.variants) | 0) * this.length; d[o + 21] = this.length; d[o + 22] = this.fps; d[o + 23] = this.stretch;
      d[o + 24] = this.fadeIn; d[o + 25] = this.fadeOut; d[o + 26] = this.grow; d[o + 27] = rnd();
      d[o + 28] = this.additive; d[o + 29] = this.heat; d[o + 30] = lit; d[o + 31] = this.wind; if (this.instant) sys.hold(o);
    }
  }
}

/** Continuous emission (smoke columns, steam). Pooled: start() returns a handle with stop(), or null when all are busy. */
export class Emitters {
  constructor(size = 32) { this.items = Array.from({ length: size }, () => ({ recipe: null, pos: new THREE.Vector3(), dir: new THREE.Vector3(), rate: 0, left: 0, total: 0, due: 0, scale: 1, taper: false, stop() { this.recipe = null; } })); }
  /** seconds may be Infinity; taper reduces the rate towards the end. */
  start(recipe, pos, dir, { rate = 10, seconds = 1, scale = 1, taper = true } = {}) { const e = this.items.find((x) => !x.recipe); if (!e) return null; e.recipe = recipe; e.pos.copy(pos); e.dir.copy(dir); e.rate = rate; e.left = e.total = seconds; e.due = 0; e.scale = scale; e.taper = taper; return e; }
  update(dt) {
    for (const e of this.items) { if (!e.recipe) continue; e.left -= dt; if (e.left <= 0) { e.recipe = null; continue; }
      e.due = Math.min(e.due + dt * e.rate * (e.taper && e.total < 1e6 ? e.left / e.total : 1), 8); const n = Math.floor(e.due); if (n) { e.due -= n; const avg = (e.recipe.count[0] + e.recipe.count[1]) / 2; e.recipe.burst(e.pos, e.dir, e.scale, n / Math.max(avg, 1e-3)); } }
  }
  clear() { for (const e of this.items) e.recipe = null; }
}
export { O as scratch, DOWN, UP };
