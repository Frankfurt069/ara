// One smoke cloud as a grid of cells, worked out on the processor. No three.js in here, so it runs in node tests.
// Smoke flows from cell to cell like water: a cell is filled only through an open side, therefore it goes around corners and
// through doors but not through walls, and a small room is filled to the ceiling because the amount of smoke is fixed.
//   data (4 bytes per cell, goes into a 3D texture)
//     R density   G sun left after the smoke above it   B open sky left   A direct sun, 0 behind a building
export const NX = 40, NY = 20, NZ = 40, COUNT = NX * NY * NZ;
const NXY = NX * NY, BX = NX / 2, BY = NY / 2, BZ = NZ / 2, STEP = [1, NX, NXY], SIZE = [NX, NY, NZ];
const SOLID = 64, SCANNED = 8, NEVER = 1e9, SPREAD = 1.45, SKY = [[0.45, 0.45], [-0.45, 0.45], [-0.45, -0.45], [0.45, -0.45]];
export const TIMES = { swell: 2.1, thin: 14.5, fade: 6 };
const clamp = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const value = (x, y, z) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1440662683); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** Smooth random field, 0..1, one bump per unit. */
function lumps(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let u = x - i, v = y - j, w = z - k; u *= u * (3 - 2 * u); v *= v * (3 - 2 * v); w *= w * (3 - 2 * w);
  const l = (b, c) => value(i, j + b, k + c) * (1 - u) + value(i + 1, j + b, k + c) * u; return (l(0, 0) * (1 - v) + l(1, 0) * v) * (1 - w) + (l(0, 1) * (1 - v) + l(1, 1) * v) * w;
}

export class SmokeField {
  constructor() {
    const f = () => new Float32Array(COUNT); this.data = new Uint8Array(COUNT * 4);
    this.reach = f(); this.lobe = f(); this.density = f(); this.hole = f(); this.open = f(); this.cap = f(); this.sunIn = f(); this.sky = SKY.map(f); this.sunOut = f(); this.skyOut = f();
    this.state = new Uint8Array(COUNT); this.wall = new Uint8Array(COUNT); this.order = new Int32Array(COUNT); this.skinTo = new Int32Array(COUNT); this.skinFrom = new Int32Array(COUNT);
    this.heap = new Int32Array(COUNT * 4); this.heapT = new Float32Array(COUNT * 4);
    const b = BX * BY * BZ; this.probeSun = new Float32Array(b); this.probeSky = new Float32Array(b); this.queue = new Int32Array(b); this.fade = new Float32Array(257); this.fadeSky = new Float32Array(257);
    this.min = [0, 0, 0]; this.lo = [0, 0, 0]; this.hi = [0, 0, 0]; this.o = { x: 0, y: 0, z: 0 }; this.v = { x: 0, y: 0, z: 0 }; this.sun = { x: 0.6, y: 0.5, z: 0.4 }; this.alive = false; this.rays = 0;
  }
  /** cast(origin, dir, max) -> { distance, back? } | null. floorY: ground below the pot. */
  start(pos, radius, floorY, sun, cast, seed = 0, thick = TIMES.thin) {
    this.thin = thick; this.end = thick + TIMES.fade;
    const c = (this.cell = radius * 0.074), m = this.min; this.cast = cast; this.time = 0; this.alive = true; this.radius = radius; this.seed = seed; this.rays = 0;
    m[0] = pos.x - NX * c / 2; m[2] = pos.z - NZ * c / 2; m[1] = floorY > pos.y - 1.5 ? floorY - 4 * c : pos.y - 8 * c; // cell sides lie on the floor
    const l = Math.hypot(sun.x, sun.y, sun.z) || 1; this.sun.x = sun.x / l; this.sun.y = sun.y / l; this.sun.z = sun.z / l;
    this.reach.fill(NEVER); for (const a of [this.density, this.hole, this.open, this.state, this.wall, this.data]) a.fill(0); this.probeSun.fill(-1); this.probeSky.fill(-1);
    this.count = this.skins = this.heapN = this.asked = this.probed = 0; this.slice = this.turn = 0; this.first = true; this.torn = this.rest = false; this.owed = 0;
    this.full = Math.round(2 / 3 * Math.PI * 0.94 * 0.94 * 0.8 * radius ** 3 / c ** 3); this.most = Math.min(COUNT, Math.round(this.full * 1.35));
    for (let i = 0; i <= 256; i++) { this.fade[i] = Math.exp(-3.7 / radius * i / 255); this.fadeSky[i] = Math.exp(-2.7 / radius * i / 255); } // per metre, softened by light that is scattered on
    const x = NX >> 1, z = NZ >> 1, y = Math.max(0, Math.min(NY - 1, Math.floor((pos.y - m[1]) / c + 0.15))); this.px = pos.x; this.py = pos.y; this.pz = pos.z; this.from = x + y * NX + z * NXY; this.push(this.from, 0);
    this.o.x = pos.x; this.o.y = pos.y + 0.1; this.o.z = pos.z; const s = this.probe(this.sun, 60), k = this.probe(UP, 25) ? 1 : 0.42; this.sunOut.fill(s); this.skyOut.fill(k); this.sunIn.fill(1); for (const a of this.sky) a.fill(1);
  }
  stop() { this.alive = false; this.cast = null; }
  probe(dir, max) { this.rays++; return this.cast(this.o, dir, max) ? 0 : 1; }

  // ---- filling order
  push(i, t) { let n = this.heapN++; const h = this.heap, k = this.heapT; if (n >= h.length) { this.heapN--; return; } while (n > 0) { const p = (n - 1) >> 1; if (k[p] <= t) break; h[n] = h[p]; k[n] = k[p]; n = p; } h[n] = i; k[n] = t; }
  pop() {
    const h = this.heap, k = this.heapT, top = h[0], n = --this.heapN, i = h[n], t = k[n]; let p = 0;
    for (;;) { let c = p * 2 + 1; if (c >= n) break; if (c + 1 < n && k[c + 1] < k[c]) c++; if (k[c] >= t) break; h[p] = h[c]; k[p] = k[c]; p = c; } h[p] = i; k[p] = t; return top;
  }
  /** Finds every wall that crosses one row of cells along axis a. */
  scan(i, a) {
    const s = STEP[a], n = SIZE[a], c = this.cell, at = Math.floor(i / s) % n, first = i - at * s, m = this.min, o = this.o, long = (n - 1) * c, w = this.wall; let d = 0, inside = -1;
    o.x = m[0] + (first % NX + 0.5) * c; o.y = m[1] + (Math.floor(first / NX) % NY + 0.5) * c; o.z = m[2] + (Math.floor(first / NXY) + 0.5) * c;
    for (let k = 0; k < 24; k++) {
      this.rays++; const h = this.cast(o, AXIS[a], long - d); if (!h) break; d += h.distance; const e = Math.floor(d / c); if (e < n - 1) w[first + e * s] |= 1 << a;
      if (h.back) { const from = inside < 0 ? (k ? d : -9) : inside; if (d - from > 0.6) for (let q = Math.max(0, Math.ceil(from / c)); q <= e && q < n; q++) w[first + q * s] |= SOLID; inside = -1; } else inside = d;
      d += 0.004; o.x += AXIS[a].x * (h.distance + 0.004); o.y += AXIS[a].y * (h.distance + 0.004); o.z += AXIS[a].z * (h.distance + 0.004); if (d >= long) break;
    }
    for (let q = 0; q < n; q++) w[first + q * s] |= SCANNED << a;
  }
  /** Works on the filling order until about `budget` rays are used up. */
  flow(budget) {
    const { reach, state, wall, order, cell: c, min: m } = this, end = this.rays + budget, late = performance.now() + 3;
    while (this.heapN && this.count < this.most && this.rays < end && performance.now() < late) {
      const i = this.heap[0]; if (state[i] === 2) { this.pop(); continue; } for (let a = 0; a < 3; a++) if (!(wall[i] & (SCANNED << a))) this.scan(i, a);
      const t = this.heapT[0]; this.pop(); state[i] = 2; reach[i] = t; order[this.count++] = i;
      const x = i % NX, y = Math.floor(i / NX) % NY, z = Math.floor(i / NXY); const u = m[0] + x * c, v = m[1] + y * c, w = m[2] + z * c, s = this.seed;
      this.lobe[i] = ((lumps(u * 0.62 + s, v * 0.62, w * 0.62 + 9) - 0.5) * 2.1 + (lumps(u * 1.5, v * 1.5 + s, w * 1.5) - 0.5) * 0.8) * clamp(t / 2.2); // heads and hollows, metres in front of or behind the front
      this.cap[i] = clamp(Math.min(x, NX - 1 - x, z, NZ - 1 - z, NY - 1 - y) / 3);
      const b = (x >> 1) + BX * ((y >> 1) + BY * (z >> 1)); if (this.probeSun[b] === -1) { this.probeSun[b] = -2; this.queue[this.asked++] = i; }
      for (let a = 0; a < 3; a++) for (let side = -1; side < 2; side += 2) {
        const at = a === 0 ? x : a === 1 ? y : z; if (at + side < 0 || at + side >= SIZE[a]) continue; const j = i + side * STEP[a];
        if (wall[side < 0 ? j : i] & (1 << a)) { if (wall[j] & SOLID && this.skins < COUNT) { this.skinTo[this.skins] = j; this.skinFrom[this.skins++] = i; } continue; } // the outer layer of a thick wall is filled too, so that no gap shows
        if (state[j] !== 2) this.arrive(j, a === 0 ? x + side : x, a === 1 ? y + side : y, a === 2 ? z + side : z);
      }
    }
  }
  /** Arrival "time" of the smoke in a cell, from its filled neighbours (an eikonal step: rounder than counting cells). */
  arrive(j, x, y, z) {
    const { reach: r, state: s, wall: w, cell: c, min: m } = this; let sum = 0, a2 = 0, b2 = 0, best = NEVER;
    for (let a = 0; a < 3; a++) {
      const k = STEP[a], at = a === 0 ? x : a === 1 ? y : z; let t = NEVER; if (at > 0 && s[j - k] === 2 && !(w[j - k] & (1 << a))) t = r[j - k]; if (at < SIZE[a] - 1 && s[j + k] === 2 && !(w[j] & (1 << a)) && r[j + k] < t) t = r[j + k];
      if (t >= NEVER) continue; const h = a === 1 ? 1.16 : 1; T3[sum] = t; H3[sum++] = 1 / (h * h); if (t + h * c < best) best = t + h * c;
    }
    const f = c * (0.45 + 1.15 * lumps((m[0] + x * c) * 0.55 + this.seed, (m[1] + y * c) * 0.7, (m[2] + z * c) * 0.55)); let t = NEVER; // uneven speed: no perfect ball
    for (let n = 0; n < sum; n++) { a2 += H3[n]; b2 += H3[n] * T3[n]; } let q = 0; for (let n = 0; n < sum; n++) q += H3[n] * T3[n] * T3[n]; const root = b2 * b2 - a2 * (q - f * f);
    if (root >= 0) { t = (b2 + Math.sqrt(root)) / a2; for (let n = 0; n < sum; n++) if (T3[n] > t) t = NEVER; } if (t >= NEVER) for (let n = 0; n < sum; n++) t = Math.min(t, T3[n] + f / Math.sqrt(H3[n]));
    if (s[j] === 0 || t < r[j] - 1e-5) { r[j] = t; s[j] = 1; this.push(j, t); }
  }

  // ---- holes
  /** A round tears a tunnel that closes again. strength 1 = open for a moment, 2 = longer. */
  tunnel(a, dir, length, width = 0.5, strength = 1.3) {
    const c = this.cell, m = this.min, box = BOX; for (let k = 0; k < 3; k++) { const p = k === 0 ? a.x : k === 1 ? a.y : a.z, d = k === 0 ? dir.x : k === 1 ? dir.y : dir.z, u = m[k], v = u + SIZE[k] * c; box[k] = u; box[k + 3] = v; const i = Math.abs(d) < 1e-6 ? 1e6 : 1 / d, s = (u - p) * i, e = (v - p) * i; T3[k] = Math.min(s, e); H3[k] = Math.max(s, e); if (Math.abs(d) < 1e-6 && (p < u || p > v)) return false; }
    const from = Math.max(0, T3[0], T3[1], T3[2]), to = Math.min(length, H3[0], H3[1], H3[2]); if (!(to > from)) return false; const wide = width + c * 0.9, n = Math.ceil(wide / c); let hit = false;
    for (let s = from; s <= to; s += c) {
      const px = (a.x + dir.x * s - m[0]) / c - 0.5, py = (a.y + dir.y * s - m[1]) / c - 0.5, pz = (a.z + dir.z * s - m[2]) / c - 0.5, X = Math.round(px), Y = Math.round(py), Z = Math.round(pz);
      for (let z = Math.max(0, Z - n); z <= Math.min(NZ - 1, Z + n); z++) for (let y = Math.max(0, Y - n); y <= Math.min(NY - 1, Y + n); y++) for (let x = Math.max(0, X - n); x <= Math.min(NX - 1, X + n); x++) {
        const dx = x - px, dy = y - py, dz = z - pz, l = dx * dir.x + dy * dir.y + dz * dir.z, r = Math.sqrt(Math.max(0, dx * dx + dy * dy + dz * dz - l * l)) * c * (0.72 + 0.62 * lumps(x * 0.45 + this.time, y * 0.45, z * 0.45)), h = strength * clamp((wide - r) / (wide - width * 0.62)), i = x + y * NX + z * NXY; if (h > this.hole[i]) { this.hole[i] = h; this.torn = true; hit ||= this.density[i] > 0.05; }
      }
    }
    return hit;
  }
  /** An explosion throws the smoke apart. */
  blast(p, radius, strength = 2.6) {
    const c = this.cell, m = this.min; let hit = false;
    for (let n = 0; n < this.count; n++) {
      const i = this.order[n], x = m[0] + (i % NX + 0.5) * c, y = m[1] + (Math.floor(i / NX) % NY + 0.5) * c, z = m[2] + (Math.floor(i / NXY) + 0.5) * c, d = Math.hypot(x - p.x, (y - p.y) * 1.15, z - p.z), r = radius * (0.72 + 0.56 * lumps(x * 0.9 + 7, y * 0.9, z * 0.9)); if (d > r) continue;
      const h = strength * Math.min(1, (r - d) / (radius * 0.45)); if (h > this.hole[i]) { this.hole[i] = h; hit = this.torn = true; }
    } return hit;
  }
  /** Metres of thick smoke between two points. */
  between(a, b) {
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, l = Math.hypot(dx, dy, dz), n = Math.ceil(l / 0.3), c = this.cell, m = this.min; let sum = 0;
    for (let k = 0; k < n; k++) { const s = (k + 0.5) / n, x = Math.floor((a.x + dx * s - m[0]) / c), y = Math.floor((a.y + dy * s - m[1]) / c), z = Math.floor((a.z + dz * s - m[2]) / c); if (x >= 0 && y >= 0 && z >= 0 && x < NX && y < NY && z < NZ) sum += Math.max(0, this.density[x + y * NX + z * NXY] * (1 - this.open[x + y * NX + z * NXY]) - 0.25) * 1.33 * l / n; }
    return sum * this.strength;
  }
  /** How thick the smoke is at one point, 0..1. Holes of bullets do not count. For what the soldiers can see. */
  at(x, y, z) {
    const c = this.cell, m = this.min, i = Math.floor((x - m[0]) / c), j = Math.floor((y - m[1]) / c), k = Math.floor((z - m[2]) / c);
    return this.alive && i >= 0 && j >= 0 && k >= 0 && i < NX && j < NY && k < NZ ? clamp(this.density[i + j * NX + k * NXY] * 1.33 - 0.33) * this.strength : 0;
  }
  /** 1 while the smoke is thick, falls to 0 at the end. */
  get strength() { return 1 - clamp((this.time - this.thin) / TIMES.fade); }

  // ---- once per frame
  /** Returns true when `data` changed. A cloud that has grown is worked out every second frame. */
  advance(step, windX = 0, windZ = 0, budget = 60) {
    this.time += step; this.owed += step; const t = this.time; if (t >= this.end) { this.alive = false; return false; }
    this.flow(this.first ? 180 : budget); this.first = false; if (t > 3 && !this.torn && this.owed < 0.03 && (this.rest = !this.rest)) return false; const dt = this.owed; this.owed = 0; this.torn = false;
    for (let n = 0; n < 14 && this.probed < this.asked; n++) { const i = this.queue[this.probed++], b = (i % NX >> 1) + BX * ((Math.floor(i / NX) % NY >> 1) + BY * (Math.floor(i / NXY) >> 1)), c = this.cell, m = this.min; this.o.x = m[0] + (i % NX + 0.5) * c; this.o.y = m[1] + (Math.floor(i / NX) % NY + 0.5) * c; this.o.z = m[2] + (Math.floor(i / NXY) + 0.5) * c; this.probeSun[b] = this.probe(this.sun, 60); this.probeSky[b] = this.probe(UP, 25) ? 1 : 0.42; }
    // How far the front has come. The cloud's radius grows quickly at first, then slows down and keeps creeping a little.
    const s = clamp((t - 0.22) / TIMES.swell), grown = (0.05 + 0.95 * (1 - (1 - s) ** 2.2)) * 0.95 + 0.05 * clamp(t / 9), want = Math.max(1, Math.round(this.full * grown ** 3)), { order, reach, lobe, density: D, hole, open, cap, cell: c } = this; if (!this.count) return false;
    const front = reach[order[Math.min(want, this.count) - 1]], edge = Math.min(SPREAD, 0.35 + front * 0.4), away = clamp((t - 2) / 14) * 2.2, ox = windX * away, oz = windZ * away, k = 1 - Math.exp(-dt * 7), heal = dt * 0.8, tear = 1 - Math.exp(-dt * 26), close = 1 - Math.exp(-dt * 5);
    const lo = this.lo, hi = this.hi; let x0 = NX, y0 = NY, z0 = NZ, x1 = -1, y1 = -1, z1 = -1;
    for (let n = 0; n < this.count; n++) {
      const i = order[n], x = i % NX, y = ((i / NX) | 0) % NY, z = (i / NXY) | 0, dx = (x + 0.5 - NX / 2) * c, dz = (z + 0.5 - NZ / 2) * c, r = reach[i] + lobe[i] - (ox * dx + oz * dz) / (Math.sqrt(dx * dx + dz * dz) + 1.2);
      const d = (D[i] += (clamp((front + edge * 0.35 - r) / edge) * cap[i] - D[i]) * k); if (hole[i] > 0) hole[i] = Math.max(0, hole[i] - heal); const g = hole[i] > 1 ? 1 : hole[i]; open[i] += (g - open[i]) * (g > open[i] ? tear : close);
      if (d > 0.01) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z; }
    }
    for (let n = 0; n < this.skins; n++) { const i = this.skinTo[n], j = this.skinFrom[n]; D[i] = D[j]; open[i] = open[j]; }
    const m = this.min; lo[0] = m[0] + (x0 - 1) * c; lo[1] = m[1] + (y0 - 1) * c; lo[2] = m[2] + (z0 - 1) * c; hi[0] = m[0] + (x1 + 2) * c; hi[1] = m[1] + (y1 + 2) * c; hi[2] = m[2] + (z1 + 2) * c; if (x1 < 0) for (let a = 0; a < 3; a++) hi[a] = lo[a] = this.from && m[a];
    this.write(); return true;
  }
  write() {
    const { data, density: D, open, sunIn, sunOut, skyOut, sky } = this, thin = this.strength;
    for (let i = 0, j = 0; i < COUNT; i++, j += 4) data[j] = D[i] > 0 ? D[i] * (1 - open[i]) * 255 : 0;
    this.beam(this.sun, sunIn, 0.4 + 0.6 * thin); const q = this.turn++ & 3; this.light(SKY[q][0], 0.77, SKY[q][1], sky[q], this.fadeSky, 0.4 + 0.6 * thin); this.outside();
    const [a, b, c, d] = sky; for (let i = 0, j = 0; i < COUNT; i++, j += 4) { data[j + 1] = sunIn[i] * 255; data[j + 2] = (a[i] + b[i] + c[i] + d[i]) * skyOut[i] * 63.75; data[j + 3] = sunOut[i] * 255; }
  }
  /** Sunlight left in every cell: layer by layer away from the sun, four samples of the layer before. Keeps the shape of the shadow. */
  beam(sun, out, amount) {
    const { data } = this, S = [sun.x, sun.y, sun.z], A = Math.abs(S[0]) >= Math.abs(S[1]) && Math.abs(S[0]) >= Math.abs(S[2]) ? 0 : Math.abs(S[1]) >= Math.abs(S[2]) ? 1 : 2, B = A === 0 ? 1 : 0, C = A === 2 ? 1 : 2;
    const main = Math.abs(S[A]), fb = Math.abs(S[B]) / main, fc = Math.abs(S[C]) / main, da = S[A] > 0 ? 1 : -1, db = S[B] > 0 ? 1 : -1, dc = S[C] > 0 ? 1 : -1, nA = SIZE[A], nB = SIZE[B], nC = SIZE[C], sa = STEP[A], sb = STEP[B], sc = STEP[C], w0 = (1 - fb) * (1 - fc), w1 = fb * (1 - fc), w2 = (1 - fb) * fc, w3 = fb * fc;
    for (let i = 0; i < 256; i++) TABLE[i] = Math.pow(this.fade[i], this.cell / main * amount);
    for (let n = 0; n < nA; n++) { const a = da > 0 ? nA - 1 - n : n;
      for (let c = 0; c < nC; c++) { const c2 = c + dc >= 0 && c + dc < nC;
        for (let b = 0; b < nB; b++) { const i = a * sa + b * sb + c * sc; if (!n) { out[i] = 1; continue; } const b2 = b + db >= 0 && b + db < nB, p = i + da * sa, q = p + db * sb, r = p + dc * sc, t = q + dc * sc;
          out[i] = w0 * out[p] * TABLE[data[p * 4]] + (b2 ? w1 * out[q] * TABLE[data[q * 4]] : w1) + (c2 ? w2 * out[r] * TABLE[data[r * 4]] : w2) + (b2 && c2 ? w3 * out[t] * TABLE[data[t * 4]] : w3); }
      } }
  }
  /** Light from one side of the sky, swept once through the grid along (x, y, z); spreads on its way, as sky light does. */
  light(x, y, z, out, fade, amount) {
    const { data } = this, sum = Math.abs(x) + Math.abs(y) + Math.abs(z), wx = Math.abs(x) / sum, wy = Math.abs(y) / sum, wz = Math.abs(z) / sum, h = Math.ceil(this.cell / sum * 64), ax = x > 0 ? 1 : -1, ay = y > 0 ? 1 : -1, az = z > 0 ? 1 : -1;
    for (let i = 0; i < 256; i++) TABLE[i] = Math.pow(fade[i], h / 64 * amount);
    for (let c = 0; c < NZ; c++) { const k = az > 0 ? NZ - 1 - c : c;
      for (let b = 0; b < NY; b++) { const j = ay > 0 ? NY - 1 - b : b, row = j * NX + k * NXY;
        for (let a = 0; a < NX; a++) { const i = row + (ax > 0 ? NX - 1 - a : a), p = i + ax, q = i + ay * NX, r = i + az * NXY; out[i] = (a ? wx * out[p] * TABLE[data[p * 4]] : wx) + (b ? wy * out[q] * TABLE[data[q * 4]] : wy) + (c ? wz * out[r] * TABLE[data[r * 4]] : wz); }
      }
    }
  }
  /** Shadow of the buildings on the cloud: blends the rays that were cast from every second cell. A few layers per frame. */
  outside() {
    const { probeSun: S, probeSky: K, sunOut, skyOut } = this; if (!this.probed) return;
    for (let n = 0; n < 5; n++) { const z = this.slice; this.slice = (z + 1) % NZ; const bz = (z - 0.5) / 2, z0 = Math.floor(bz), fz = bz - z0;
      for (let y = 0; y < NY; y++) { const by = (y - 0.5) / 2, y0 = Math.floor(by), fy = by - y0;
        for (let x = 0; x < NX; x++) { const bx = (x - 0.5) / 2, x0 = Math.floor(bx), fx = bx - x0; let w = 0, s = 0, k = 0;
          for (let q = 0; q < 8; q++) { const X = x0 + (q & 1), Y = y0 + ((q >> 1) & 1), Z = z0 + (q >> 2); if (X < 0 || Y < 0 || Z < 0 || X >= BX || Y >= BY || Z >= BZ) continue; const b = X + BX * (Y + BY * Z); if (S[b] < 0) continue; const g = (q & 1 ? fx : 1 - fx) * (q & 2 ? fy : 1 - fy) * (q & 4 ? fz : 1 - fz); w += g; s += S[b] * g; k += K[b] * g; }
          if (w > 1e-3) { const i = x + y * NX + z * NXY; sunOut[i] += (s / w - sunOut[i]) * 0.6; skyOut[i] += (k / w - skyOut[i]) * 0.6; }
        } } }
  }
}
const UP = { x: 0, y: 1, z: 0 }, AXIS = [{ x: 1, y: 0, z: 0 }, UP, { x: 0, y: 0, z: 1 }], T3 = new Float64Array(3), H3 = new Float64Array(3), BOX = new Float64Array(6), TABLE = new Float32Array(257);
