// Animation clips of the soldiers: public/animations/soldier.bin, made by tools/animations/build.mjs. Sampling allocates nothing.
//   const lib = await loadAnimations(url);  const pose = lib.pose();
//   pose.clear(); pose.add(lib.clips.walk_f, phase, weight); pose.finish();      phase 0..1 over the whole clip, any number of clips
// Afterwards: pose.q local bone rotations (lib.bones order, 4 numbers each), pose.hips offset of the pelvis from its rest place, pose.feet per foot (l, r)
// ankle position (3) and sole rotation relative to rest (4), both in model space. Loops: phase 0 = left foot touches down, about 0.5 = right foot.
const TO_ONE = 1 / 32767;

export async function loadAnimations(url) {
  const r = await fetch(url); if (!r.ok) throw new Error(`${url}: ${r.status}`);
  return parseAnimations(await r.arrayBuffer());
}

export function parseAnimations(buffer) {
  const view = new DataView(buffer); if (view.byteLength < 8 || view.getUint32(0, false) !== 0x4152414e) throw new Error('animations: not an ARAN file');
  const length = view.getUint32(4, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 8, length))), base = 8 + length, count = head.bones.length, clips = {};
  for (const [id, c] of Object.entries(head.clips)) {
    const frames = c.n + 1; clips[id] = { id, ...c, loop: !!c.loop, additive: !!c.additive, hips: new Float32Array(buffer, base + c.hips, frames * 3), rot: new Int16Array(buffer, base + c.rot, frames * count * 4), feet: c.additive ? null : new Float32Array(buffer, base + c.feet, frames * 14) };
  }
  return { bones: head.bones, index: Object.fromEntries(head.bones.map((b, i) => [b, i])), clips, pose: () => new Pose(count) };
}

export class Pose {
  constructor(count) { this.count = count; this.q = new Float32Array(count * 4); this.hips = new Float32Array(3); this.feet = new Float32Array(14); this.weight = 0; }
  clear() { this.q.fill(0); this.hips.fill(0); this.feet.fill(0); this.weight = 0; }
  /** turnPath / turnHips: angles (about Y) by which this clip's foot paths and its hips are turned; reach: factor on the step length; see graph.js. */
  add(clip, phase, w, turnPath = 0, turnHips = 0, reach = 1) {
    if (!(w > 1e-4)) return; this.weight += w;
    const x = Math.min(1, Math.max(0, phase)) * clip.n, i = Math.min(clip.n - 1, Math.floor(x)), k = x - i, k0 = (1 - k) * w * TO_ONE, k1 = k * w * TO_ONE, { rot, hips, feet } = clip, { q } = this, a = i * this.count * 4, b = a + this.count * 4;
    for (let j = 0; j < q.length; j += 4) {
      const x0 = rot[a + j] * k0 + rot[b + j] * k1, y0 = rot[a + j + 1] * k0 + rot[b + j + 1] * k1, z0 = rot[a + j + 2] * k0 + rot[b + j + 2] * k1, w0 = rot[a + j + 3] * k0 + rot[b + j + 3] * k1;
      const s = q[j] * x0 + q[j + 1] * y0 + q[j + 2] * z0 + q[j + 3] * w0 < 0 ? -1 : 1; q[j] += x0 * s; q[j + 1] += y0 * s; q[j + 2] += z0 * s; q[j + 3] += w0 * s;
    }
    for (let j = 0; j < 3; j++) this.hips[j] += (hips[i * 3 + j] * (1 - k) + hips[i * 3 + 3 + j] * k) * w;
    if (!feet) return;
    const cp = Math.cos(turnPath), sp = Math.sin(turnPath), ch = Math.cos(turnHips), sh = Math.sin(turnHips), qy = Math.sin(turnHips / 2), qw = Math.cos(turnHips / 2);
    for (let f = 0; f < 14; f += 7) {
      const o = i * 14 + f, at = (j) => feet[o + j] * (1 - k) + feet[o + 14 + j] * k, side = f ? STAND : -STAND;
      // The step is taken around the place under the hip: the place turns with the hips, the step with the direction of travel.
      const dx = (at(0) - side) * (clip.way ? 1 : 0), dz = at(2) * (clip.way ? 1 : 0), sx = clip.way ? side : at(0), sz = clip.way ? 0 : at(2), ax = clip.way ? Math.abs(clip.way[0]) : 0, lx = dx * (1 + (reach - 1) * ax), lz = dz * (1 + (reach - 1) * (1 - ax));
      this.feet[f] += (sx * ch + sz * sh + lx * cp + lz * sp) * w; this.feet[f + 1] += at(1) * w; this.feet[f + 2] += (-sx * sh + sz * ch - lx * sp + lz * cp) * w;
      const x1 = at(3), y1 = at(4), z1 = at(5), w1 = at(6), X = qw * x1 + qy * z1, Y = qw * y1 + qy * w1, Z = qw * z1 - qy * x1, W = qw * w1 - qy * y1, F = this.feet, s = F[f + 3] * X + F[f + 4] * Y + F[f + 5] * Z + F[f + 6] * W < 0 ? -w : w;
      F[f + 3] += X * s; F[f + 4] += Y * s; F[f + 5] += Z * s; F[f + 6] += W * s;
    }
  }
  finish() {
    const { q, feet } = this, iw = this.weight > 0 ? 1 / this.weight : 0; for (let j = 0; j < q.length; j += 4) unit(q, j); for (let j = 0; j < 3; j++) this.hips[j] *= iw;
    for (let f = 0; f < 14; f += 7) { for (let j = 0; j < 3; j++) feet[f + j] *= iw; unit(feet, f + 3); }
    return this;
  }
}
const STAND = 0.1;                                                                        // metres from the middle line to the ankle while walking
function unit(q, j) { const l = Math.hypot(q[j], q[j + 1], q[j + 2], q[j + 3]); if (l < 1e-6) { q[j] = q[j + 1] = q[j + 2] = 0; q[j + 3] = 1; return; } const i = 1 / l; q[j] *= i; q[j + 1] *= i; q[j + 2] *= i; q[j + 3] *= i; }
