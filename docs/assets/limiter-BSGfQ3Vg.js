// Look-ahead brickwall limiter, stereo linked. Runs on the audio thread; loaded by engine/graph.js.
// The gain curve is a sliding minimum over the look-ahead window, then a box average of the same length,
// so the gain has always arrived at the needed value when the peak leaves the delay line.
class AraLimiter extends AudioWorkletProcessor {
  constructor(o) {
    super();
    const p = o.processorOptions ?? {};
    this.ceil = p.ceiling ?? 0.891; // -1 dBFS
    this.n = Math.max(8, Math.round(sampleRate * (p.lookahead ?? 0.002)));
    this.rel = 1 - Math.exp(-1 / (sampleRate * (p.release ?? 0.09)));
    this.dl = new Float32Array(this.n); this.dr = new Float32Array(this.n);
    this.box = new Float32Array(this.n).fill(1); this.sum = this.n;
    this.qv = new Float32Array(this.n + 1); this.qt = new Float64Array(this.n + 1); this.qh = 0; this.ql = 0; // monotonic queue
    this.env = 1; this.i = 0; this.t = 0;
  }
  process(inputs, outputs) {
    const inp = inputs[0], out = outputs[0], L = out[0], R = out[1] ?? out[0], a = inp[0], b = inp[1] ?? inp[0], n = this.n, cap = n + 1;
    for (let k = 0; k < L.length; k++) {
      let l = a ? a[k] : 0, r = b ? b[k] : 0;
      if (l !== l || r !== r) l = r = 0; // a broken filter upstream must not silence the game
      const pk = Math.max(Math.abs(l), Math.abs(r)), need = pk > this.ceil ? this.ceil / pk : 1;
      while (this.ql && this.qv[(this.qh + this.ql - 1) % cap] >= need) this.ql--;
      const at = (this.qh + this.ql) % cap; this.qv[at] = need; this.qt[at] = this.t; this.ql++;
      if (this.qt[this.qh] <= this.t - n) { this.qh = (this.qh + 1) % cap; this.ql--; }
      const m = this.qv[this.qh];
      this.env = m < this.env ? m : this.env + (m - this.env) * this.rel;
      const i = this.i; this.sum += this.env - this.box[i]; this.box[i] = this.env;
      this.dl[i] = l; this.dr[i] = r; this.i = i + 1 === n ? 0 : i + 1; this.t++;
      const g = this.sum / n; L[k] = this.dl[this.i] * g; if (R !== L) R[k] = this.dr[this.i] * g;
    }
    // Running sum drifts by rounding; refresh it once per block.
    let s = 0; for (let k = 0; k < n; k++) s += this.box[k]; this.sum = s;
    return true;
  }
}
registerProcessor('ara-limiter', AraLimiter);
