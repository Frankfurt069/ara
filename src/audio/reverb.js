// Zone reverb: two convolvers, one heard, one waiting; a zone change loads the waiting one and cross-fades.
// OWNER after the foundation: specialist "reverb". Keep the returned shape: { input, update(dt, zone) }.
// Impulses come from manifest.impulses[zone] = { file, gain }; without one, a plain decaying noise is made here.
import { db } from './engine/util.js';
import { ZONES, zoneInfo } from './zones.js';

function synth(ac, z) {
  const len = Math.ceil(ac.sampleRate * (z.pre + z.rt)), buf = ac.createBuffer(2, len, ac.sampleRate), pre = Math.floor(z.pre * ac.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c); let lp = 0;
    for (let i = pre; i < len; i++) {
      const t = (i - pre) / ac.sampleRate, k = 1 - Math.exp((-2 * Math.PI * z.damp * (1 - 0.6 * (t / z.rt))) / ac.sampleRate);
      lp += ((Math.random() * 2 - 1) - lp) * k; d[i] = lp * 10 ** ((-3 * t) / z.rt) * Math.min(1, (len - i) / 2000);
    }
  }
  return buf;
}

export function createReverb({ ac, output, bank, impulses }) {
  const input = ac.createGain(), hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 110; input.connect(hp);
  const slots = [0, 1].map(() => { const feed = ac.createGain(), conv = ac.createConvolver(), wet = ac.createGain(); feed.gain.value = 0; wet.gain.value = 0; hp.connect(feed).connect(conv).connect(wet).connect(output); return { feed, conv, wet, zone: null }; });
  const buffers = new Map(); let cur = 0, zone = null, busyUntil = 0, loading = false;
  async function buffer(key) {
    if (!buffers.has(key)) { const im = impulses[key], b = im?.file ? await bank.load(bank.file(im.file), 1) : null; buffers.set(key, { buffer: b ?? synth(ac, zoneInfo(key)), level: zoneInfo(key).wet * db(im?.gain ?? 0) }); }
    return buffers.get(key);
  }
  async function change(key) {
    loading = true;
    try {
      const b = await buffer(key), next = slots[1 - cur], old = slots[cur], t = ac.currentTime;
      if (next.conv.buffer !== b.buffer) next.conv.buffer = b.buffer;
      next.feed.gain.setTargetAtTime(1, t, 0.12); next.wet.gain.setTargetAtTime(b.level, t, 0.15); // the old tail rings out: its feed closes first
      old.feed.gain.setTargetAtTime(0, t, 0.12); old.wet.gain.setTargetAtTime(0, t + 0.5, 0.35);
      cur = 1 - cur; zone = key; busyUntil = t + 1.6;
    } catch (e) { console.warn('[audio] reverb:', e.message); busyUntil = ac.currentTime + 5; } finally { loading = false; }
  }
  return { input, get zone() { return zone; }, update(dt, want) { const key = ZONES[want] ? want : 'kristallhof'; if (key !== zone && !loading && ac.currentTime >= busyUntil) change(key); } };
}
