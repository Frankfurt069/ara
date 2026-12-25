// Keeps the frame rate at settings.targetFps by scaling the internal resolution.
export class DynamicResolution {
  constructor(settings, apply) { this.s = settings; this.apply = apply; this.scale = 1; this.avg = 0; this.cool = 0; }
  update(ms, dt) {
    this.avg = this.avg ? this.avg * 0.95 + ms * 0.05 : ms; this.cool -= dt;
    if (!this.s.dynamicResolution || this.cool > 0) return;
    const budget = 1000 / this.s.targetFps; let next = this.scale;
    if (this.avg > budget * 1.12) next = Math.max(0.5, this.scale * 0.92); else if (this.avg < budget * 1.03) next = Math.min(1, this.scale * 1.04);
    if (Math.abs(next - this.scale) > 0.01) { this.scale = next; this.apply(next); }
    this.cool = 0.5;
  }
}
