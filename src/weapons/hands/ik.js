// Hands as numbers: skeleton, thickness of the fingers, contact with a surface, two-bone arms. Used by grips.js.
//   new Hand(bones, meshes, 'r')     reads joints and finger thickness from any skinned arm mesh (bone names of src/characters/rig.js: hand_r, index_01_r ...)
//   new Surface(spacing).add(...)    skin of a weapon as a dense cloud of points with normals, sorted into a grid
//   hand.close(...)                  closes one finger joint by joint until it lies on the surface
//   descend(cost, x, step, ...)      small optimiser for thumb and trigger finger
//   solveArm(...)                    shoulder, elbow and forearm twist for a wrist in camera space
//   smooth                           easing shared by the poses
// Hand frame, metres: origin = wrist joint, -Z along the fingers, +Y out of the back of the hand. Thumb at -X on the right hand, at +X on the left hand.
// Angles in radians; bending is positive. "Capsule" = line with a radius at each end.
import * as THREE from 'three';
const V = THREE.Vector3, Q = THREE.Quaternion, M = THREE.Matrix4;
export const FINGERS = ['thumb', 'index', 'middle', 'ring', 'pinky'];
export const smooth = (x) => { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); };
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x), UP = new V(0, 1, 0), RIGHT = new V(1, 0, 0);
const v1 = new V(), v2 = new V(), v3 = new V(), q1 = new Q(), q2 = new Q(), q3 = new Q(), m1 = new M();
/** Quaternion of the hand frame whose -Z is `along` and whose +Y is closest to `back`. */
export function frame(along, back, out = new Q()) { const z = v1.copy(along).normalize().negate(), x = v2.crossVectors(back, z).normalize(), y = v3.crossVectors(z, x); return out.setFromRotationMatrix(m1.makeBasis(x, y, z)); }

// ---------------------------------------------------------------- surface
/** Points on triangles, nearest distance to a capsule. Everything in one space (weapon model space or the space of a part). */
export class Surface {
  constructor(spacing = 0.0021) { this.spacing = spacing; this.p = []; this.n = []; this.seen = new Set(); }
  get size() { return this.p.length / 3; }
  // One point per direction in every small cube: weapons have many tiny triangles and hidden layers.
  point(x, y, z, nx, ny, nz) { const s = this.spacing * 0.85, k = ((Math.round(x / s) + 512) * 1024 + Math.round(y / s) + 512) * 1024 + Math.round(z / s) + 512, d = Math.abs(nx) > Math.abs(ny) ? (Math.abs(nx) > Math.abs(nz) ? (nx > 0 ? 0 : 1) : nz > 0 ? 4 : 5) : Math.abs(ny) > Math.abs(nz) ? (ny > 0 ? 2 : 3) : nz > 0 ? 4 : 5, key = k * 6 + d; if (this.seen.has(key)) return; this.seen.add(key); this.p.push(x, y, z); this.n.push(nx, ny, nz); }
  /** mesh in the space given by `inverse` (world to target space); box: only this part of it. */
  add(mesh, inverse, box) {
    const g = mesh.geometry, pos = g.attributes.position, idx = g.index, m = new M().multiplyMatrices(inverse, mesh.matrixWorld), n = pos.count, w = new Float32Array(n * 3), e = m.elements, s = this.spacing, flip = m.determinant() < 0 ? -1 : 1;
    const bb = (g.boundingBox ?? (g.computeBoundingBox(), g.boundingBox)).clone().applyMatrix4(m); if (!bb.intersectsBox(box)) return this;
    for (let i = 0; i < n; i++) { const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i); w[i * 3] = e[0] * x + e[4] * y + e[8] * z + e[12]; w[i * 3 + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; w[i * 3 + 2] = e[2] * x + e[6] * y + e[10] * z + e[14]; }
    const { min, max } = box, count = Math.min(g.drawRange.count, idx ? idx.count : n); // behind the drawn part lies the lighter shape for shadows
    for (let t = 0; t < count; t += 3) {
      const a = (idx ? idx.getX(t) : t) * 3, b = (idx ? idx.getX(t + 1) : t + 1) * 3, c = (idx ? idx.getX(t + 2) : t + 2) * 3, ax = w[a], ay = w[a + 1], az = w[a + 2], bx = w[b], by = w[b + 1], bz = w[b + 2], cx = w[c], cy = w[c + 1], cz = w[c + 2];
      if (Math.min(ax, bx, cx) > max.x || Math.max(ax, bx, cx) < min.x || Math.min(ay, by, cy) > max.y || Math.max(ay, by, cy) < min.y || Math.min(az, bz, cz) > max.z || Math.max(az, bz, cz) < min.z) continue;
      const ux = bx - ax, uy = by - ay, uz = bz - az, vx = cx - ax, vy = cy - ay, vz = cz - az; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const len = Math.hypot(nx, ny, nz); if (len < 1e-12) continue; nx *= flip / len; ny *= flip / len; nz *= flip / len;
      const long = Math.max(Math.hypot(ux, uy, uz), Math.hypot(vx, vy, vz), Math.hypot(ux - vx, uy - vy, uz - vz)), high = len / long, k = Math.max(1, Math.min(200, Math.ceil(long / s))), kj = Math.max(1, Math.ceil(high / s)); if (long * high < s * s * 0.02 && (t / 3) % 3) continue; // crumbs: every third is enough
      for (let i = 0; i < k; i++) for (let j = 0; j < k - i; j++) { if (kj === 1 && j && k > 2 && j !== k - i - 1 && k > 12) continue; const f = (i + 0.33) / k, h = (j + 0.33) / k, x = ax + ux * f + vx * h, y = ay + uy * f + vy * h, z = az + uz * f + vz * h; if (x < min.x || x > max.x || y < min.y || y > max.y || z < min.z || z > max.z) continue; this.point(x, y, z, nx, ny, nz); }
    }
    return this;
  }
  /** The skin of a capsule, so that one hand can lie on the other one. */
  capsule(a, b, ra, rb) {
    const d = v1.subVectors(b, a), len = d.length(); if (len < 1e-5) return this; d.divideScalar(len); const x = v2.crossVectors(Math.abs(d.y) < 0.9 ? UP : RIGHT, d).normalize().clone(), y = v3.crossVectors(d, x).clone(), step = this.spacing * 1.3, rows = Math.ceil((len + ra + rb) / step);
    for (let i = 0; i <= rows; i++) { const t = -ra + ((len + ra + rb) * i) / rows, k = clamp(t / len, 0, 1), r = ra + (rb - ra) * k, o = t < 0 ? -t : t > len ? t - len : 0, c = Math.sqrt(Math.max(0, r * r - o * o)), n = Math.max(1, Math.ceil((c * 6.28) / step)); for (let j = 0; j < n; j++) { const w = (j / n) * 6.2832, s = Math.sin(w), co = Math.cos(w), nx = x.x * co + y.x * s, ny = x.y * co + y.y * s, nz = x.z * co + y.z * s; this.point(a.x + d.x * t + nx * c, a.y + d.y * t + ny * c, a.z + d.z * t + nz * c, nx, ny, nz); } }
    return this;
  }
  build(cell = 0.007) {
    const p = this.p, n = this.p.length / 3, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < n * 3; i++) { const k = i % 3; if (p[i] < lo[k]) lo[k] = p[i]; if (p[i] > hi[k]) hi[k] = p[i]; } if (!n) { lo.fill(0); hi.fill(0); }
    const dim = lo.map((l, k) => Math.floor((hi[k] - l) / cell) + 1), at = (i) => Math.floor((p[i * 3] - lo[0]) / cell) + dim[0] * (Math.floor((p[i * 3 + 1] - lo[1]) / cell) + dim[1] * Math.floor((p[i * 3 + 2] - lo[2]) / cell)), start = new Uint32Array(dim[0] * dim[1] * dim[2] + 1);
    for (let i = 0; i < n; i++) start[at(i) + 1]++; for (let i = 1; i < start.length; i++) start[i] += start[i - 1]; const next = start.slice(), P = new Float32Array(n * 3), N = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const o = next[at(i)]++ * 3; for (let k = 0; k < 3; k++) { P[o + k] = p[i * 3 + k]; N[o + k] = this.n[i * 3 + k]; } } this.P = P; this.N = N; this.lo = lo; this.dim = dim; this.start = start; this.cell = cell; this.count = n; this.seen = null; return this;
  }
  /** Gap between capsule and surface, at most `reach`. Negative: that deep inside. */
  gap(a, b, ra, rb, reach = 0.006) {
    const { P, N, lo, dim, start, cell } = this, R = Math.max(ra, rb) + reach, dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, l2 = dx * dx + dy * dy + dz * dz || 1e-12; let best = reach, side = 1;
    const x0 = Math.max(0, Math.floor((Math.min(a.x, b.x) - R - lo[0]) / cell)), x1 = Math.min(dim[0] - 1, Math.floor((Math.max(a.x, b.x) + R - lo[0]) / cell)), y0 = Math.max(0, Math.floor((Math.min(a.y, b.y) - R - lo[1]) / cell)), y1 = Math.min(dim[1] - 1, Math.floor((Math.max(a.y, b.y) + R - lo[1]) / cell)), z0 = Math.max(0, Math.floor((Math.min(a.z, b.z) - R - lo[2]) / cell)), z1 = Math.min(dim[2] - 1, Math.floor((Math.max(a.z, b.z) + R - lo[2]) / cell));
    const rm = Math.max(ra, rb), near = (R + cell * 0.87) ** 2, half = cell / 2; let far = R * R;
    for (let z = z0; z <= z1; z++) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const k = x + dim[0] * (y + dim[1] * z), e = start[k + 1] * 3; let i = start[k] * 3; if (i === e) continue;
      const cx = lo[0] + x * cell + half - a.x, cy = lo[1] + y * cell + half - a.y, cz = lo[2] + z * cell + half - a.z, c = clamp((cx * dx + cy * dy + cz * dz) / l2, 0, 1); if ((cx - dx * c) ** 2 + (cy - dy * c) ** 2 + (cz - dz * c) ** 2 > near) continue;
      for (; i < e; i += 3) {
        const px = P[i] - a.x, py = P[i + 1] - a.y, pz = P[i + 2] - a.z; let t = (px * dx + py * dy + pz * dz) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t; const qx = px - dx * t, qy = py - dy * t, qz = pz - dz * t, d2 = qx * qx + qy * qy + qz * qz; if (d2 >= far) continue;
        const d = Math.sqrt(d2), g = d - (ra + (rb - ra) * t); if (g < best) { best = g; far = Math.max(0, rm + g) ** 2; side = qx * N[i] + qy * N[i + 1] + qz * N[i + 2] > d * 0.75 ? -1 : 1; }
      }
    }
    return side > 0 ? best : Math.min(0, best) - ra - rb; // the middle line itself is inside
  }
  /** Points of the surface inside a box: fn(x, y, z, nx, ny, nz). */
  each(fn) { const { P, N } = this; for (let i = 0; i < P.length; i += 3) fn(P[i], P[i + 1], P[i + 2], N[i], N[i + 1], N[i + 2]); }
}

// ---------------------------------------------------------------- hand
// Ways out for a finger that starts inside of something: stretch, pre-bend (a magazine right in front of it), move aside.
const START = [[0, 0, 0], [-0.15, 0, 0], [0.1, 0.5, 0], [-0.3, 0, 0], [0.1, 0.9, 0], [-0.1, 0.9, 0], [0.25, 1.3, 0], [0, 1.3, 0], [-0.25, 1.3, 0], [-0.4, 0.4, 0], [-0.4, 1, 0], [0, 0.4, -0.12], [0, 0.4, 0.12], [-0.3, 1.5, 0], [0, 0, 0]];
/** Shape of one hand and the way its joints turn. Poses are arrays: fingers [side, base, middle, tip], thumb [out, across, twist, middle, tip]. */
export class Hand {
  constructor(bones, meshes, side) {
    this.side = side; this.m = side === 'r' ? 1 : -1; this.bones = bones; const at = (n) => { const o = bones[`${n}_${side}`]; if (!o) throw new Error(`hand bone ${n}_${side} missing`); return o; };
    // Bind pose, whatever pose the skeleton is in at the moment.
    const bind = new Map(); for (const mesh of meshes) { const s = mesh.skeleton; mesh.updateWorldMatrix(true, false); s.bones.forEach((b, i) => { if (!bind.has(b)) bind.set(b, s.boneInverses[i].clone().invert()); }); }
    const mat = (o) => { if (!bind.has(o)) { const p = o.parent && bind.has(o.parent) ? bind.get(o.parent) : new M(); bind.set(o, p.clone().multiply(m1.compose(o.position, o.quaternion, o.scale))); } return bind.get(o); }, pos = (n) => new V().setFromMatrixPosition(mat(at(n)));
    const wrist = pos('hand'), along = pos('middle_01').sub(wrist), scale = new V().setFromMatrixScale(mat(at('hand'))).x; this.scale = scale; const across = pos('pinky_01').sub(pos('index_01')).multiplyScalar(this.m), z = along.clone().normalize().negate(), y = new V().crossVectors(z, across).normalize(), x = new V().crossVectors(y, z), F = new M().makeBasis(x, y, z).setPosition(wrist), I = F.clone().invert();
    const local = (o) => { const p = new V(), q = new Q(); new M().multiplyMatrices(I, mat(o)).decompose(p, q, new V()); return { p, q }; };
    this.hand = local(at('hand')).q; this.handInv = this.hand.clone().invert(); this.tips = {}; this.joints = {}; this.rest = {}; this.fingers = {};
    // Thickness: skin that hangs mostly on one bone, measured towards the palm and the back.
    const cloud = new Map(), t = new V(); for (const mesh of meshes) { const g = mesh.geometry, P = g.attributes.position, S = g.attributes.skinIndex, W = g.attributes.skinWeight, mm = new M().multiplyMatrices(I, mesh.bindMatrix), list = mesh.skeleton.bones; for (let i = 0; i < P.count; i++) { let k = 0; for (let j = 1; j < 4; j++) if (W.getComponent(i, j) > W.getComponent(i, k)) k = j; const b = list[S.getComponent(i, k)]; if (W.getComponent(i, k) < 0.4) continue; let c = cloud.get(b); if (!c) cloud.set(b, (c = [])); t.fromBufferAttribute(P, i).applyMatrix4(mm); c.push(t.x, t.y, t.z); } }
    const part = (list, f) => { if (!list.length) return 0; list.sort((a, b) => a - b); return list[Math.min(list.length - 1, Math.floor(list.length * f))]; };
    for (const f of FINGERS) {
      const o = [1, 2, 3].map((i) => at(`${f}_0${i}`)), r = o.map(local), d = [r[1].p.clone().sub(r[0].p), r[2].p.clone().sub(r[1].p)]; let end = d[1].clone().multiplyScalar(0.85); const skin3 = cloud.get(o[2]) ?? [];
      if (skin3.length > 30) { const dir = d[1].clone().normalize(), far = new V(), list = []; for (let i = 0; i < skin3.length; i += 3) list.push(t.set(skin3[i], skin3[i + 1], skin3[i + 2]).sub(r[2].p).dot(dir)); const L = part(list.slice(), 0.985); let c = 0; for (let i = 0; i < list.length; i++) if (list[i] > L * 0.8) { far.add(t.set(skin3[i * 3], skin3[i * 3 + 1], skin3[i * 3 + 2])); c++; } far.divideScalar(c).sub(r[2].p); end = far.normalize().multiplyScalar(L * 1.02); }
      const thumb = f === 'thumb', dir0 = d[0].clone().normalize(), pulp = thumb ? new V(this.m * 0.86, -0.5, -0.1) : new V(0, -1, 0), axis = new V().crossVectors(d[1], pulp).normalize(), yaw = Math.atan2(-dir0.x, -dir0.z), bend = thumb ? axis : new V(-1, 0, 0).applyAxisAngle(UP, yaw), seg = [];
      const next = [r[1].p, r[2].p, r[2].p.clone().add(end)];
      for (let i = 0; i < 3; i++) {
        const a = r[i].p, b = next[i], u = new V().subVectors(b, a), L = u.length(); u.divideScalar(L); const face = new V().crossVectors(bend, u).normalize(), wide = new V().crossVectors(u, face), S = cloud.get(o[i]) ?? [], bins = [[[], []], [[], []]], lat = [[], []]; // face: from the bone to the pulp
        for (let k = 0; k < S.length; k += 3) { t.set(S[k], S[k + 1], S[k + 2]).sub(a); const s = t.dot(u) / L; if (s < 0.05 || s > (i === 2 ? 0.86 : 1)) continue; const h = s < 0.5 ? 0 : 1, y0 = t.dot(face); if (Math.abs(t.dot(wide)) < 0.007) bins[h][y0 > 0 ? 0 : 1].push(Math.abs(y0)); lat[h].push(Math.abs(t.dot(wide))); }
        const size = (h) => { const p = part(bins[h][0], 0.6) || 0.0085, back = Math.min(p * 1.25, part(bins[h][1], 0.6) || 0.0085), r0 = clamp((p + back) / 2, 0.005, 0.02); return { r: r0, off: clamp(p - r0, -0.006, 0.008) }; }, s0 = size(0), s1 = size(1);
        // The tip is round: its line ends one radius before the end of the finger.
        const e1 = b.clone(); if (i === 2) e1.addScaledVector(u, -Math.min(L * 0.6, s1.r * 0.92)); seg.push({ a: a.clone().addScaledVector(face, s0.off), b: e1.addScaledVector(face, s1.off), ra: s0.r, rb: i === 2 ? s1.r * 0.94 : s1.r, pulp: face, dir: u, len: L });
      }
      // Models are bound with more or less bent fingers. Angles of a pose count from a hand that is almost flat, whatever the model does.
      const lean = seg.map((e) => Math.asin(clamp(-e.dir.y, -1, 1))), bias = thumb ? null : [lean[0] - 0.28, seg[0].dir.angleTo(seg[1].dir) - 0.16, seg[1].dir.angleTo(seg[2].dir) - 0.06];
      this.fingers[f] = { name: f, bones: o, rest: r, joints: r.map((e) => e.p), tip: next[2], seg, bend, yaw, bias, first: local(o[0].parent).q, thumb };
    }
    // Palm: four lines from the wrist to the knuckles, the ball of the thumb belongs to the thumb.
    const S = cloud.get(at('hand')) ?? []; this.palm = FINGERS.slice(1).map((f) => { const k = this.fingers[f].joints[0], a = new V(k.x * 0.72, 0, k.z * 0.3), b = new V(k.x, k.y, k.z * 0.95), under = [], over = []; for (let i = 0; i < S.length; i += 3) if (Math.abs(S[i] - k.x) < 0.009 && S[i + 2] < k.z * 0.45 && S[i + 2] > k.z * 0.9) (S[i + 1] < 0 ? under : over).push(Math.abs(S[i + 1])); const p = part(under, 0.6) || 0.014, o = part(over, 0.6) || 0.012, r = clamp((p + o) / 2, 0.009, 0.018); a.y = b.y = clamp(r - p, -0.008, 0.008); return { a, b, ra: r, rb: r * 0.95 }; });
    this.length = along.length(); this.thick = this.palm[1].ra - this.palm[1].a.y; this.palmPoint = new V(this.fingers.middle.joints[0].x * 0.5, -this.thick, -this.length * 0.72); // where a held thing touches the palm
    this.pose = { thumb: [0, 0, 0, 0.1, 0.1], index: [0, 0.2, 0.25, 0.1], middle: [0, 0.2, 0.25, 0.1], ring: [0, 0.2, 0.25, 0.1], pinky: [0, 0.2, 0.25, 0.1] };
    this.R = [new Q(), new Q(), new Q()]; this.line = [0, 1, 2].map(() => ({ a: new V(), b: new V(), ra: 0, rb: 0 }));
  }
  /** Turns of the three joints of finger f in the pose p, about the hand frame at rest. Result in this.R. */
  turns(f, p) {
    const F = this.fingers[f], [A, B, C] = this.R; // side 0 = all fingers parallel; a positive value spreads towards the thumb
    if (F.thumb) { A.setFromAxisAngle(v1.set(0, 1, 0), p[0] * this.m).multiply(q1.setFromAxisAngle(v1.set(0, 0, 1), p[1] * this.m)).multiply(q1.setFromAxisAngle(F.seg[0].dir, p[2] * this.m)); B.copy(A).multiply(q1.setFromAxisAngle(F.bend, p[3])); C.copy(B).multiply(q1.setFromAxisAngle(F.bend, p[4])); }
    else { A.setFromAxisAngle(UP, p[0] * this.m - F.yaw).multiply(q1.setFromAxisAngle(F.bend, p[1] - F.bias[0])); B.copy(A).multiply(q1.setFromAxisAngle(F.bend, p[2] - F.bias[1])); C.copy(B).multiply(q1.setFromAxisAngle(F.bend, p[3] - F.bias[2])); }
    return this.R;
  }
  /** Capsules of finger f in the pose p, placed by the wrist { pos, quat } (none: hand frame). Result in this.line, tip pulp in this.pad, its direction in this.padDir. */
  lines(f, p, wrist) {
    const F = this.fingers[f], R = this.turns(f, p); v2.copy(F.joints[0]);
    for (let i = 0; i < 3; i++) { const L = this.line[i], s = F.seg[i], j = F.joints[i]; L.a.subVectors(s.a, j).applyQuaternion(R[i]).add(v2); L.b.subVectors(s.b, j).applyQuaternion(R[i]).add(v2); L.ra = s.ra; L.rb = s.rb; if (i < 2) v2.add(v1.subVectors(F.joints[i + 1], j).applyQuaternion(R[i])); }
    const s = F.seg[2]; (this.padDir ??= new V()).copy(s.pulp).applyQuaternion(R[2]); (this.tipDir ??= new V()).copy(s.dir).applyQuaternion(R[2]); if (wrist) { for (const L of this.line) { L.a.applyQuaternion(wrist.quat).add(wrist.pos); L.b.applyQuaternion(wrist.quat).add(wrist.pos); } this.padDir.applyQuaternion(wrist.quat); this.tipDir.applyQuaternion(wrist.quat); }
    (this.pad ??= new V()).lerpVectors(this.line[2].a, this.line[2].b, 0.72).addScaledVector(this.padDir, s.ra * 0.4 + s.rb * 0.6); return this.line;
  }
  /** Smallest gap of the palm. */
  palmGap(surface, wrist, from = 0, reach = 0.006) { let g = reach; for (let i = from; i < 4; i++) { const c = this.palm[i]; g = Math.min(g, surface.gap(v1.copy(c.a).applyQuaternion(wrist.quat).add(wrist.pos), v2.copy(c.b).applyQuaternion(wrist.quat).add(wrist.pos), c.ra, c.rb, reach)); } return g; }
  /** Moves the wrist along dir (weapon space) from `back` metres before the start until `test` reports contact. */
  seat(wrist, dir, test, { back = 0.03, travel = 0.06, squash = 0.0015 } = {}) {
    const o = wrist.pos.clone(); let free = -back, hit = null; for (let s = -back; s <= travel; s += 0.0015) { wrist.pos.copy(o).addScaledVector(dir, s); if (test() < -squash) { hit = s; break; } free = s; }
    if (hit === null) { wrist.pos.copy(o); return false; } for (let i = 0; i < 5; i++) { const m = (free + hit) / 2; wrist.pos.copy(o).addScaledVector(dir, m); if (test() < -squash) hit = m; else free = m; } wrist.pos.copy(o).addScaledVector(dir, free); return true;
  }
  /** Closes finger f from the open pose until its segments rest on the surface. max = limits of the three joints. */
  close(f, surface, wrist, { side = 0, open = [-0.1, 0.12, 0.05], max = [1.5, 1.85, 1.15], squash = 0.0011, others = null, ratio = 0.35 } = {}) {
    let room = 0.0045; const p = [side, ...open], gap = (from) => { const L = this.lines(f, p, wrist); let g = 1; for (let i = from; i < 3; i++) { g = Math.min(g, surface.gap(L[i].a, L[i].b, L[i].ra, L[i].rb, 0.004)); if (others) g = Math.min(g, others(L[i]) + room); } return g; };
    const run = (from, set, lim) => { const step = 0.045; let a = 0; for (; a < lim; a += step) { set(Math.min(lim, a + step)); if (gap(from) < -squash) { let lo = a, hi = Math.min(lim, a + step); for (let i = 0; i < 5; i++) { const m = (lo + hi) / 2; set(m); if (gap(from) < -squash) hi = m; else lo = m; } set(lo); this.free = false; return true; } } set(lim); return false; };
    for (const [x, y, z] of START) { p[0] = side + z; p[1] = open[0] + x; p[2] = open[1] + y; p[3] = open[2] + y * 0.4; if (gap(0) > -squash) break; }
    if (others && gap(0) < -squash) { let g = 1; for (const L of this.lines(f, p, wrist)) g = Math.min(g, others(L)); room = clamp(0.001 - g, room, 0.0095); } // thick gloves already touch at the knuckles
    const [o1, o2, o3] = p.slice(1); this.free = true; this.blocked = gap(0) < -squash * 2; run(0, (a) => { p[1] = o1 + a; p[2] = o2 + a * ratio; p[3] = o3 + a * ratio * 0.4; }, max[0] - o1); const b = p[2], c = p[3];
    run(1, (a) => { p[2] = b + a; p[3] = c + a * 0.45; }, Math.max(0, max[1] - b)); const d = p[3]; run(2, (a) => { p[3] = d + a; }, Math.max(0, Math.min(max[2], 0.3 + p[2] * 0.75) - d)); return p;
  }
  /** Writes a pose into 15 quaternions for the bones, thumb first. */
  bake(pose, out = Array.from({ length: 15 }, () => new Q())) {
    let n = 0; for (const f of FINGERS) { const F = this.fingers[f], R = this.turns(f, pose[f]); for (let i = 0; i < 3; i++) { if (i) q1.copy(R[i - 1]).multiply(F.rest[i - 1].q); else q1.copy(F.first); out[n++].copy(q1.invert()).multiply(R[i]).multiply(F.rest[i].q); } } return out;
  }
}
/** Distance between two capsules, minus their radii. */
export function between(p, q) {
  const d1 = v1.subVectors(p.b, p.a), d2 = v2.subVectors(q.b, q.a), r = v3.subVectors(p.a, q.a), a = d1.dot(d1) || 1e-12, e = d2.dot(d2) || 1e-12, f = d2.dot(r), c = d1.dot(r), b = d1.dot(d2), den = a * e - b * b; let s = den > 1e-12 ? clamp((b * f - c * e) / den, 0, 1) : 0, t = (b * s + f) / e;
  if (t < 0) { t = 0; s = clamp(-c / a, 0, 1); } else if (t > 1) { t = 1; s = clamp((b - c) / a, 0, 1); } const x = r.x + d1.x * s - d2.x * t, y = r.y + d1.y * s - d2.y * t, z = r.z + d1.z * s - d2.z * t; return Math.sqrt(x * x + y * y + z * z) - (p.ra + (p.rb - p.ra) * s) - (q.ra + (q.rb - q.ra) * t);
}
/** Pattern search: lowers cost(x) by changing one number at a time, with limits. */
export function descend(cost, x, step, min, max, rounds = 60) {
  let best = cost(x); const s = step.slice(); for (let r = 0; r < rounds; r++) { let any = false; for (let i = 0; i < x.length; i++) for (const d of [1, -1]) { const old = x[i]; x[i] = clamp(old + s[i] * d, min[i], max[i]); if (x[i] === old) continue; const c = cost(x); if (c < best - 1e-9) { best = c; any = true; break; } x[i] = old; } if (!any) { let small = true; for (let i = 0; i < s.length; i++) { s[i] *= 0.5; if (s[i] > 0.004) small = false; } if (small) break; } } return best;
}

// ---------------------------------------------------------------- arms
const sh = new V(), el = new V(), wr = new V(), dir = new V(), pole = new V(), w1 = new V(), w2 = new V(), p1 = new Q(), p2 = new Q(), p3 = new Q(), mm = new M(), pi = new M();
/** Bones of one arm: hand_x, and lowerarm_x, upperarm_x, lowerarm_twist_01_x when the mesh has them. */
export class Arm {
  constructor(bones, side, hand) {
    this.side = side; this.m = side === 'r' ? 1 : -1; this.hand = hand; this.H = bones[`hand_${side}`]; this.L = bones[`lowerarm_${side}`] ?? null; this.U = bones[`upperarm_${side}`] ?? null; this.twist = Object.keys(bones).filter((n) => n.startsWith('lowerarm_twist') && n.endsWith(`_${side}`)).map((n) => ({ o: bones[n], q: bones[n].quaternion.clone(), s: 0 }));
    const len = (o) => o.position.length() * (this.unit = 1); this.l2 = this.L ? len(this.H) : 0.265; this.l1 = this.U ? len(this.L) : 0.29; for (const t of this.twist) t.s = clamp(t.o.position.length() / this.l2, 0.2, 1);
    this.rest = { H: this.H.quaternion.clone(), L: this.L?.quaternion.clone(), Lp: this.L?.position.clone(), Up: this.U?.position.clone(), Hp: this.H.position.clone() };
    this.axisL = this.H.position.clone().normalize(); this.axisU = this.L ? this.L.position.clone().normalize() : null;                                 // direction of the bones in their own space
    // The elbow is a hinge: its axis in the space of both bones, from the bind pose.
    if (this.L) { const palm = new V(0, 1, 0).applyQuaternion(hand.handInv).applyQuaternion(this.rest.H); this.backL = palm.addScaledVector(this.axisL, -palm.dot(this.axisL)).normalize(); }
    this.stretch = 0; this.elbow = new V();
  }
}
/** Points a bone in world space: its own axis `a` along `to`, its own direction `b` close to `side`. */
function point(bone, a, b, to, side) { // both pairs become orthonormal frames; the bone turns one into the other
  w1.copy(b).addScaledVector(a, -b.dot(a)).normalize(); w2.crossVectors(a, w1); mm.makeBasis(a, w1, w2); p1.setFromRotationMatrix(mm).invert(); w1.copy(side).addScaledVector(to, -side.dot(to)).normalize(); w2.crossVectors(to, w1); mm.makeBasis(to, w1, w2); p2.setFromRotationMatrix(mm).multiply(p1); setWorld(bone, p2);
}
function setWorld(bone, q) { if (bone.parent) { p3.setFromRotationMatrix(mm.extractRotation(bone.parent.matrixWorld)).invert(); bone.quaternion.copy(p3).multiply(q); } else bone.quaternion.copy(q); refresh(bone); }
function refresh(bone) { bone.updateMatrix(); if (bone.parent) bone.matrixWorld.multiplyMatrices(bone.parent.matrixWorld, bone.matrix); else bone.matrixWorld.copy(bone.matrix); }
function setPlace(bone, x) { bone.position.copy(x).applyMatrix4(pi.copy(bone.parent.matrixWorld).invert()); refresh(bone); }
/**
 * Puts the hand exactly at wrist { pos, quat (hand frame) } in world space and hangs the arm behind it. shoulder, hint (direction of the elbow) in world space.
 * The shoulder gives way when the arm is too short, so the hand never leaves the weapon.
 */
export function solveArm(arm, wrist, shoulder, hint, straight = 0.8) {
  const { H, L, U, l2 } = arm, l1 = arm.l1; wr.copy(wrist.pos); sh.copy(shoulder); dir.subVectors(wr, sh); let d = dir.length(); dir.divideScalar(d || 1); const full = (l1 + l2) * 0.985, least = (l1 + l2) * straight; // near hands push the shoulder back, out of the picture, instead of folding the elbow into it
  if (d > full || d < least) { const w = clamp(d, least, full); arm.stretch = d - w; sh.copy(wr).addScaledVector(dir, -w); d = w; } else arm.stretch = 0;
  const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)); pole.copy(hint).addScaledVector(dir, -hint.dot(dir)).normalize(); el.copy(sh).addScaledVector(dir, x).addScaledVector(pole, h); arm.elbow.copy(el);
  p1.copy(wrist.quat).multiply(arm.hand.hand); const hq = q3.copy(p1);
  if (L) {
    if (U) { setPlace(U, sh); dir.subVectors(el, sh).normalize(); point(U, arm.axisU, arm.backL, dir, pole); }
    dir.subVectors(wr, el).normalize(); setPlace(L, el);
    // The back of the forearm follows the back of the hand by 70 percent, the rest is the elbow hinge.
    v1.set(0, 1, 0).applyQuaternion(wrist.quat); v1.addScaledVector(dir, -v1.dot(dir)); const k = v1.length(); v1.normalize(); v2.copy(pole).addScaledVector(dir, -pole.dot(dir)).normalize(); v1.multiplyScalar(0.7 * Math.min(1, k * 1.6)).addScaledVector(v2, 0.3).normalize(); point(L, arm.axisL, arm.backL, dir, v1);
  }
  H.position.copy(arm.rest.Hp); refresh(H); setPlace(H, wr); setWorld(H, hq);
  for (const t of arm.twist) { // swing-free share of the hand's turn
    q1.copy(arm.rest.H).invert().premultiply(H.quaternion); const a = arm.axisL, s = q1.x * a.x + q1.y * a.y + q1.z * a.z; q2.set(a.x * s, a.y * s, a.z * s, q1.w).normalize(); t.o.quaternion.copy(q1.identity().slerp(q2, t.s)).multiply(t.q); refresh(t.o);
  }
}
