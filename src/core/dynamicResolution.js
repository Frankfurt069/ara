import { TIERS, TIER_NAMES, tierOf } from './tiers.js';
// Internal resolution. `scale` multiplies the device pixel ratio in main.js: it holds the pixel limit of the tier and,
// below that, a factor that keeps the frame at settings.targetFps. The tier "ultra" always renders at native resolution.
// With GPU timings (render.js calls addGpuSample) only GPU load lowers the resolution. Without them the frame time is
// used, and drops that do not make frames faster (60 Hz display, slow CPU) are taken back.
// A tier with `holdFps` (high) keeps every pixel, true 4K on a 4K screen, for as long as the frame rate stays above that number. A target frame rate
// other than the usual one was set by the player and comes first. `struggling` and `spare()` tell startup.js whether this picture is too much or a richer one would fit.
const STEP = 1 / 32, SETTLE = 10, USUAL_FPS = 120;
export class DynamicResolution {
  constructor(settings, apply) {
    this.s = settings; this.apply = apply; this.factor = 1; this.avg = 0; this.gpuAvg = 0; this.gpuSeen = 0;
    this.cool = 1; this.skip = SETTLE; this.upWait = 2; this.sinceUp = 99; this.sinceDown = 99; this.before = 0; this.floorMs = 0; this.origin = 1; this.probes = 0; this.long = 0; this.mean = 0; this.gpuMean = 0;
  }
  get tier() { return tierOf(this.s); }
  /** Factor that maps the pixel ratio used by main.js to the limit of the tier. */
  get base() {
    const dpr = globalThis.devicePixelRatio || 1, used = Math.min(dpr, this.s.maxPixelRatio ?? 2), t = this.tier;
    const pixels = innerWidth * innerHeight * used * used, limit = Math.sqrt(t.maxPixels / Math.max(1, pixels));
    return Math.min(t.native ? dpr / used : 1, limit);
  }
  get scale() { return this.base * this.factor; }
  addGpuSample(ms) { this.gpuSeen = 60; this.gpuMean = this.gpuMean ? this.gpuMean * 0.95 + ms * 0.05 : ms; if (this.skip <= 0) this.gpuAvg = this.gpuAvg ? this.gpuAvg * 0.9 + ms * 0.1 : ms; }
  /** Applies the limits of a new tier or new settings. */
  refresh() { this.factor = 1; this.mean = this.gpuMean = 0; this.floorMs = 0; this.before = 0; this.upWait = 2; this.#settle(1); this.apply(this.scale); }
  /** The resolution cannot go lower and the frame rate is still poor because of the graphics card. */
  get struggling() { const gpuFine = this.gpuSeen > 0 && this.gpuMean > 0 && this.gpuMean < this.mean * 0.6; return this.mean > 1000 / 35 && !gpuFine && (!this.s.dynamicResolution || this.factor <= this.tier.minScale + STEP); }
  /** True when the next tier would fit into 60 frames a second. Only a clock on the graphics card can tell; without one the answer is no. */
  spare() {
    const next = TIERS[TIER_NAMES[TIER_NAMES.indexOf(this.tier.name) + 1]]; if (!next || !(this.gpuSeen > 0) || !this.gpuMean || this.factor < 1) return false;
    const screen = innerWidth * innerHeight * Math.min(devicePixelRatio || 1, this.s.maxPixelRatio ?? 2) ** 2, more = Math.min(screen, next.maxPixels) / Math.min(screen, this.tier.maxPixels); return this.gpuMean * more * 1.6 < 1000 / 60;
  }
  #budget() { const { holdFps } = this.tier, target = this.s.targetFps || USUAL_FPS; return 1000 / (holdFps && target === USUAL_FPS ? Math.min(holdFps, target) : target); }
  #settle(seconds) { this.cool = seconds; this.skip = SETTLE; this.avg = 0; this.gpuAvg = 0; }
  #set(next) {
    const min = this.tier.minScale; next = Math.max(min, Math.min(1, Math.floor(next / STEP + 1e-6) * STEP));
    if (next === this.factor) return false; this.factor = next; this.#settle(0.6); this.apply(this.scale); return true;
  }
  update(ms, dt) {
    if (ms > 250) { if (++this.long < 4) return; ms = 250; } else this.long = 0; // one long frame: the tab was hidden or something loaded. Many: the machine is that slow
    this.mean = this.mean ? this.mean * 0.97 + ms * 0.03 : ms;
    this.gpuSeen--; this.sinceUp += dt; this.sinceDown += dt;
    if (!this.s.dynamicResolution || this.tier.minScale >= 1) { if (this.factor !== 1) this.refresh(); return; }
    if (this.skip > 0) { this.skip--; return; }
    this.avg = this.avg ? this.avg * 0.95 + ms * 0.05 : ms; this.cool -= dt; if (this.cool > 0) return;
    const budget = this.#budget(); this.gpuSeen > 0 ? this.#byGpu(budget) : this.#byFrame(budget);
  }
  #byGpu(budget) {
    if (!this.gpuAvg) return; const room = (budget * 0.9) / this.gpuAvg;
    if (room < 0.97) this.#down(this.factor * Math.max(0.7, Math.sqrt(room)));
    else if (room > 1.12 && this.factor < 1 && this.sinceDown > this.upWait) this.#up(this.factor * Math.min(1.1, Math.sqrt(room)));
  }
  #byFrame(budget) {
    if (this.before) { // judge the last drop; with vsync it can take a few steps before a frame fits the next interval
      if (this.avg < this.before * 0.97) this.before = 0;
      else if (this.probes++ < 4 && this.#set(this.factor * 0.9)) return;
      else { this.before = 0; this.floorMs = this.avg * 1.1; this.#set(this.origin); return; }
    }
    if (this.avg > Math.max(budget * 1.12, this.floorMs)) { const was = this.factor, ms = this.avg; if (this.#down(was * 0.9)) { this.before = ms; this.origin = was; this.probes = 0; } }
    else if (this.avg < budget * 1.04 && this.factor < 1 && this.sinceDown > this.upWait) this.#up(this.factor * 1.05);
  }
  // A rise that had to be taken back soon doubles the wait before the next one, so the picture does not pump.
  #down(next) { if (this.sinceUp < 6) this.upWait = Math.min(60, this.upWait * 2); const done = this.#set(Math.min(next, this.factor - STEP)); if (done) this.sinceDown = 0; return done; }
  #up(next) { if (this.#set(Math.max(next, this.factor + STEP))) this.sinceUp = 0; }
}
