// node src/fx/smoke/tools/noise.mjs   Writes public/fx/smoke/noise.bin: 64 x 64 x 64 texels, 4 bytes each, tiles in every direction.
//   R  large billows (cauliflower heads), G  small billows, B and A  two soft fields that bend the small ones
import fs from 'node:fs'; import { fileURLToPath } from 'node:url';
const N = 64, out = new Uint8Array(N * N * N * 4), chan = Array.from({ length: 4 }, () => new Float32Array(N * N * N));
const hash = (x, y, z, s) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647) ^ Math.imul(s, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); h = Math.imul(h ^ (h >>> 16), 2246822519); return ((h ^ (h >>> 15)) >>> 0) / 4294967296; };
const wrap = (i, f) => ((i % f) + f) % f, fade = (t) => t * t * t * (t * (t * 6 - 15) + 10), mix = (a, b, t) => a + (b - a) * t;
/** 1 in the middle of a cell, 0 far from all: round heads with sharp valleys between them. */
function heads(x, y, z, f, s) {
  x *= f; y *= f; z *= f; const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let best = 9;
  for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) { const u = wrap(i + a, f), v = wrap(j + b, f), w = wrap(k + c, f), dx = i + a + hash(u, v, w, s) - x, dy = j + b + hash(u, v, w, s + 1) - y, dz = k + c + hash(u, v, w, s + 2) - z; best = Math.min(best, dx * dx + dy * dy + dz * dz); }
  return Math.max(0, 1 - best * 0.95);
}
function soft(x, y, z, f, s) {
  x *= f; y *= f; z *= f; const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), u = fade(x - i), v = fade(y - j), w = fade(z - k);
  const g = (a, b, c) => { const p = wrap(i + a, f), q = wrap(j + b, f), r = wrap(k + c, f), t = hash(p, q, r, s) * 6.2832, h = hash(p, q, r, s + 1) * 2 - 1, m = Math.sqrt(1 - h * h); return m * Math.cos(t) * (x - i - a) + m * Math.sin(t) * (y - j - b) + h * (z - k - c); };
  return mix(mix(mix(g(0, 0, 0), g(1, 0, 0), u), mix(g(0, 1, 0), g(1, 1, 0), u), v), mix(mix(g(0, 0, 1), g(1, 0, 1), u), mix(g(0, 1, 1), g(1, 1, 1), u), v), w);
}
let i = 0;
for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++, i++) {
  const u = (x + 0.5) / N, v = (y + 0.5) / N, w = (z + 0.5) / N, bend = soft(u, v, w, 4, 90) * 0.05, a = u + bend, b = v - bend, c = w + soft(u, v, w, 4, 95) * 0.05;
  chan[0][i] = heads(a, b, c, 3, 1) * 0.62 + heads(a, b, c, 6, 11) * 0.26 + heads(a, b, c, 12, 21) * 0.12 + soft(u, v, w, 2, 31) * 0.35;
  chan[1][i] = heads(a, b, c, 5, 41) * 0.5 + heads(a, b, c, 10, 51) * 0.3 + heads(a, b, c, 20, 61) * 0.2;
  chan[2][i] = soft(u, v, w, 3, 71) + 0.5 * soft(u, v, w, 6, 73) + 0.25 * soft(u, v, w, 12, 75); chan[3][i] = soft(u, v, w, 3, 81) + 0.5 * soft(u, v, w, 6, 83) + 0.25 * soft(u, v, w, 12, 85);
}
// Every channel is stretched so that 1 % of the texels are clipped on each side.
chan.forEach((c, k) => { const s = Float32Array.from(c).sort(), lo = s[Math.floor(s.length * 0.01)], hi = s[Math.floor(s.length * 0.99)]; for (let n = 0; n < c.length; n++) out[n * 4 + k] = Math.max(0, Math.min(255, Math.round((c[n] - lo) / (hi - lo) * 255))); });
const file = fileURLToPath(new URL('../../../../public/fx/smoke/noise.bin', import.meta.url)); fs.writeFileSync(file, out); console.log(file, out.length);
