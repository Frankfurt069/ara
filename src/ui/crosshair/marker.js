import { shard, grain } from './shapes.js';
import { glyph } from './reticle.js';
// Hit confirmation. Four splinters on the diagonals: short = limb, long = torso, with a grain at each end = head.
// A kill switches them to the enemy colour and throws them outwards; a kill by headshot keeps the grains, which fly further.
// Hits of one frame (pellets, penetration) are collected and shown as one mark, in the same frame in which the shot was fired.
const RANK = { limb: 1, torso: 2, head: 3 }, KINDS = ['', 'limb', 'torso', 'head', 'kill', 'headkill'];
//             in: seconds of the snap, hold, out: fade; from/rest/to: distance from the aim point in rem
const MOTION = [null, { in: 0.05, hold: 0.09, out: 0.12, from: 0.7, rest: 0.45, to: 0.45 }, { in: 0.05, hold: 0.11, out: 0.14, from: 0.8, rest: 0.45, to: 0.45 }, { in: 0.07, hold: 0.18, out: 0.18, from: 1.1, rest: 0.5, to: 0.5 },
  { in: 0.07, hold: 0.26, out: 0.24, from: 1.35, rest: 0.55, to: 1.05 }, { in: 0.08, hold: 0.32, out: 0.3, from: 1.6, rest: 0.55, to: 1.3 }];
const SIDE = [[1, -1], [1, 1], [-1, 1], [-1, -1]], out3 = (x) => 1 - (1 - x) ** 3;
export class HitMarker {
  constructor(host) {
    host.classList.add('hitmarker'); this.host = host; this.shards = [0, 1, 2, 3].map(() => glyph('hitmarker__shard', 3)); host.append(...this.shards.map((g) => g.el));
    this.kind = 0; this.t = 9; this.next = 0; this.queued = false; this.calm = false; this.px = 16; this.punch = 0; this.alpha = -1; this.at = -1; this.flush = () => { this.queued = false; if (this.next) this.start(this.next); this.next = 0; };
  }
  layout(m, strong) {
    const px = m.rem * m.dpr, x = (Math.round(m.w * m.dpr) / 2 / m.dpr), y = (Math.round(m.h * m.dpr) / 2 / m.dpr), line = Math.max(1, px * 0.05) * (strong ? 2 : 1); this.px = px; this.dpr = m.dpr; this.at = -1;
    this.shards.forEach((g, i) => { g.place(x, y, m.dpr); g.draw(shard(i, 0.5 * px, 0.14 * px), line, 0); g.draw(shard(i, 0.78 * px, 0.17 * px), line, 1); g.draw(shard(i, 0.78 * px, 0.2 * px) + grain(i, 0.98 * px, 0.26 * px), line, 2); });
  }
  hit(part, killed) { const k = killed ? (part === 'head' ? 5 : 4) : RANK[part] ?? 2; if (k > this.next) this.next = k; if (!this.queued) { this.queued = true; queueMicrotask(this.flush); } }
  start(k) {
    // A running kill mark is not wiped out by the next bullet into somebody else; it only gets a push.
    if (this.kind >= 4 && k < 4 && this.t < MOTION[this.kind].in + MOTION[this.kind].hold) { this.punch = 1; return; }
    this.punch = this.kind && this.t < 0.2 ? 1 : 0; this.t = 0; if (k !== this.kind) { this.kind = k; this.host.dataset.kind = KINDS[k]; } this.draw();
  }
  clear() { this.kind = 0; this.t = 9; this.next = 0; this.fade(0); }
  update(dt) { if (!this.kind) return; this.t += dt; this.punch *= Math.exp(-dt * 22); this.draw(); }
  fade(a) { a = Math.round(a * 50) / 50; if (a === this.alpha) return; if (a === 0 || this.alpha <= 0) this.host.style.visibility = a === 0 ? 'hidden' : 'visible'; this.alpha = a; this.host.style.opacity = a; }
  draw() {
    const m = MOTION[this.kind], t = this.t, end = Math.max(0, t - m.in - m.hold) / m.out; if (end >= 1) { this.kind = 0; this.fade(0); return; }
    const snap = out3(Math.min(1, t / m.in)), r = this.calm ? m.rest : m.from + (m.rest - m.from) * snap + (m.to - m.rest) * out3(end) + this.punch * 0.12;
    const d = Math.round(r * Math.SQRT1_2 * this.px * 2) / 2; if (d !== this.at) { this.at = d; for (let i = 0; i < 4; i++) this.shards[i].el.style.transform = `translate(${(SIDE[i][0] * d) / this.dpr}px,${(SIDE[i][1] * d) / this.dpr}px)`; }
    this.fade((this.calm ? 1 : 0.55 + 0.45 * snap) * (1 - end * end));
  }
}
