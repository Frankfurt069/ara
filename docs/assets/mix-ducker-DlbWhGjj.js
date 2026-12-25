// Side-chain for the whole game, on the audio thread. Loaded by ../mix.js, which owns the numbers (../mix-table.json).
// Input k = one key bus (own weapon, other weapons, explosions, ...). Output channel t = gain of target bus t, minus one,
// so that it can be added to a gain that rests at 1; when this node is missing or stops, nothing is turned down.
// Because it listens to the sound and not to game events, a blast 170 m away ducks half a second later, when it arrives,
// a suppressed shot ducks little and a shot behind a wall hardly at all.
const OFF = 1e-9;
class AraDucker extends AudioWorkletProcessor {
  constructor(o) {
    super();
    const p = o.processorOptions, dt = 128 / sampleRate, coef = (s) => 1 - Math.exp(-dt / s);
    this.keys = p.keys; this.count = p.targets.length; // keys: [{ floor, full, fall }] in dB and dB per second
    this.depth = new Float32Array(p.depth); // [target * keys + key] in dB, positive
    this.level = new Float32Array(p.keys.length).fill(-120); this.want = new Float32Array(p.keys.length);
    this.now = new Float32Array(this.count); this.gain = new Float32Array(this.count).fill(1); this.held = new Float32Array(this.count);
    this.attack = coef(p.attack); this.hold = p.targets.map((t) => t.hold / dt); this.release = p.targets.map((t) => coef(t.release)); this.max = p.targets.map((t) => t.max);
    this.tick = 0; this.port.onmessage = () => this.port.postMessage({ level: [...this.level], duck: [...this.now] });
  }
  process(inputs, outputs) {
    const keys = this.keys, n = keys.length, out = outputs[0], dt = 128 / sampleRate;
    for (let k = 0; k < n; k++) {
      const inp = inputs[k]; let e = 0;
      for (let c = 0; c < inp.length; c++) { const x = inp[c]; let s = 0; for (let i = 0; i < x.length; i++) s += x[i] * x[i]; if (s > e) e = s; }
      const l = e > OFF ? 10 * Math.log10(e / 128) : -120, was = this.level[k]; // a broken signal (NaN) fails the test and counts as silence
      this.level[k] = l > was ? l : Math.max(l, was - keys[k].fall * dt);
      const x = Math.min(1, Math.max(0, (this.level[k] - keys[k].floor) / (keys[k].full - keys[k].floor))); this.want[k] = x * x * (3 - 2 * x);
    }
    for (let t = 0; t < this.count; t++) {
      // The strongest key counts fully, the others add a third: a blast during a burst is a little deeper than the blast alone.
      let top = 0, sum = 0; for (let k = 0; k < n; k++) { const d = this.want[k] * this.depth[t * n + k]; sum += d; if (d > top) top = d; }
      const want = Math.min(this.max[t], top + (sum - top) * 0.33); let d = this.now[t];
      if (want >= d - 0.05) { d += (want - d) * this.attack; if (want > 0.05) this.held[t] = this.hold[t]; }
      else if (this.held[t] > 0) this.held[t]--; else d += (want - d) * this.release[t];
      this.now[t] = d; const g = d < 0.01 ? 1 : 10 ** (-d / 20), from = this.gain[t], ch = out[t]; this.gain[t] = g; if (!ch) continue;
      const step = (g - from) / ch.length; if (step === 0) ch.fill(g - 1); else for (let i = 0; i < ch.length; i++) ch[i] = from + step * (i + 1) - 1;
    }
    return true;
  }
}
registerProcessor('ara-mix-ducker', AraDucker);
