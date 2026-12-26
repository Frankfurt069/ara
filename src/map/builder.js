import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
const UP = new THREE.Vector3(0, 1, 0), ONE = new THREE.Vector3(1, 1, 1), CELL = 30;

// Collects a part's geometry per material and 30 m cell. index.js merges the batches of all parts, so many small
// pieces cost a few draw calls and can still be culled. Finish a part with `return b.result()`.
export class Builder {
  constructor(materials) { this.materials = materials; this.batches = new Map(); this.colliders = []; this.objects = []; }

  // World-space geometry (or local plus `matrix`). uv:false keeps the geometry's own uv instead of metre-true projection.
  add(mat, geo, { collide = true, matrix, uv = true, shadow = true, surface, only } = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    if (matrix) { g.applyMatrix4(matrix); if (matrix.determinant() < 0) flip(g); }
    if (!g.attributes.normal) g.computeVertexNormals();
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    g.morphAttributes = {}; g.clearGroups(); if (uv || !g.attributes.uv) projectUv(g, this.materials.tile(mat));
    g.computeBoundingBox(); const c = g.boundingBox.getCenter(new THREE.Vector3()), key = `${mat}|${Math.floor(c.x / CELL)}|${Math.floor(c.z / CELL)}|${shadow ? 1 : 0}`;
    if (!this.batches.has(key)) this.batches.set(key, []); this.batches.get(key).push(g);
    if (collide) this.collider(g, surface ?? this.materials.surface(mat), { only });
    return g;
  }

  // Collision without the bevels and fine segments of the picture.
  #simple(mat, geometry, matrix, { surface, only } = {}) { this.collider(geometry, surface ?? this.materials.surface(mat), { matrix, only }); }

  // Invisible collision. only:'move' stops bodies but not bullets, only:'shot' the reverse.
  collider(geometry, surface = 'concrete', { only, matrix } = {}) { this.colliders.push({ geometry, surface, only, matrix }); }
  colliderBox(x, y, z, w, h, d, surface, { rotY = 0, only } = {}) { this.collider(new THREE.BoxGeometry(w, h, d), surface, { only, matrix: pose(x, y + h / 2, z, 0, rotY, 0) }); }

  // A box standing on (x, y, z). Bevelled edges catch the light.
  box(mat, x, y, z, w, h, d, { bevel = 0.03, rotY = 0, rotX = 0, rotZ = 0, matrix, ...o } = {}) {
    const r = Math.min(bevel, w / 2.1, h / 2.1, d / 2.1), geo = r > 0.004 ? new RoundedBoxGeometry(w, h, d, r > 0.045 ? 2 : 1, r) : new THREE.BoxGeometry(w, h, d), m = pose(x, y + h / 2, z, rotX, rotY, rotZ);
    if (matrix) m.premultiply(matrix); if (o.collide !== false && r > 0.004) this.#simple(mat, new THREE.BoxGeometry(w, h, d), m, o);
    return this.add(mat, geo, { ...o, collide: o.collide !== false && r <= 0.004, matrix: m });
  }

  cyl(mat, a, b, r, { matrix, seg = 20, ...o } = {}) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), g = new THREE.CylinderGeometry(r, r, d.length(), seg);
    const m = new THREE.Matrix4().compose(A.add(B).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()), ONE);
    if (matrix) m.premultiply(matrix); if (o.collide !== false) this.#simple(mat, new THREE.CylinderGeometry(r, r, g.parameters.height, Math.min(seg, 10)), m, o);
    return this.add(mat, g, { ...o, collide: false, matrix: m });
  }

  // profile: [[radius, height], ...] from bottom to top.
  lathe(mat, x, y, z, profile, { seg = 32, rotX = 0, rotY = 0, rotZ = 0, ...o } = {}) {
    const points = profile.map(([r, h]) => new THREE.Vector2(r, h)), m = pose(x, y, z, rotX, rotY, rotZ); if (o.collide !== false) this.#simple(mat, new THREE.LatheGeometry(points, 10), m, o);
    return this.add(mat, new THREE.LatheGeometry(points, seg), { ...o, collide: false, matrix: m });
  }

  // A wall entry of layout.js: plain segments around the openings, trims and a plinth.
  // The wall ends in the middle of the trims, so that no wall face lies in the face of a trim (that flickers).
  wall({ mat, axis, at, from, to, y, h, t, openings, trim }) {
    const seg = (a, b, lo, hi, m = mat, th = t, collide = true, bevel = 0) => {
      if (b - a < 0.02 || hi - lo < 0.02) return; const c = (a + b) / 2;
      if (axis === 'x') this.box(m, c, y + lo, at, b - a, hi - lo, th, { bevel, collide }); else this.box(m, at, y + lo, c, th, hi - lo, b - a, { bevel, collide });
    };
    const plinth = (a, b) => y === 0 && t > 0.3 && seg(a, b, 0, 0.45, 'concreteDark', t + 0.1, false, 0.02), e = 0.12, m = e / 2; let cur = from, foot = from - 0.05;
    for (const [a, b, lo, hi] of openings) {
      seg(cur, a - m, 0, h); plinth(foot, a - e + 0.02); seg(a - m, b + m, 0, lo > 0.1 ? lo - 0.05 : lo); seg(a - m, b + m, hi + 0.09, h); if (lo > 0.5) plinth(a - e + 0.02, b + e - 0.02);
      seg(a - e, a, lo, hi, trim, t + 0.12, true, 0.02); seg(b, b + e, lo, hi, trim, t + 0.12, true, 0.02); seg(a - e, b + e, hi, hi + 0.18, trim, t + 0.16, true, 0.02);
      if (lo > 0.1) seg(a - e, b + e, lo - 0.1, lo, trim, t + 0.22, true, 0.02); cur = b + m; foot = b + e - 0.02;
    }
    seg(cur, to, 0, h); plinth(foot, to + 0.05);
  }

  // Visible treads and handrails over a smooth ramp that only bodies feel; bullets hit the treads.
  stairs({ x, z, dir: [dx, dz], width, height, run, mat, y = 0, rail = 'steel' }) {
    const n = Math.round(height / 0.18), surface = this.materials.surface(mat);
    for (let i = 0; i < n; i++) { const s = (i + 0.5) * run / n; const deep = run / n + (i === n - 1 ? 0.02 : 0.05), at = s - (i === n - 1 ? 0.015 : 0); this.box(mat, x + dx * at, y + (i + 1) * height / n - 0.08, z + dz * at, dx ? deep : width, 0.08, dz ? deep : width, { bevel: 0.012, only: 'shot' }); }
    const L = Math.hypot(run, height), g = new THREE.BoxGeometry(width, 0.1, L);
    g.rotateX(-Math.atan2(height, run)).rotateY(Math.atan2(dx, dz)).translate(x + dx * run / 2, y + height / 2 - 0.05, z + dz * run / 2); this.collider(g, surface, { only: 'move' });
    for (const s of [-1, 1]) {
      const ox = dz ? s * width / 2 : 0, oz = dx ? s * width / 2 : 0, line = (m, up, r) => this.cyl(m, [x + ox, y + up, z + oz], [x + ox + dx * run, y + height + up, z + oz + dz * run], r, { collide: false, seg: 12 });
      line(rail, 1, 0.025); line(rail, 0.55, 0.015); line(mat, 0, 0.07);
      for (let k = 0; k <= 4; k++) { const f = k / 4; this.cyl(rail, [x + ox + dx * run * f, y + height * f, z + oz + dz * run * f], [x + ox + dx * run * f, y + height * f + 1, z + oz + dz * run * f], 0.02, { collide: false, seg: 8 }); }
      const side = new THREE.BoxGeometry(0.05, 1.1, L); side.rotateX(-Math.atan2(height, run)).rotateY(Math.atan2(dx, dz)).translate(x + ox + dx * run / 2, y + height / 2 + 0.5, z + oz + dz * run / 2); this.collider(side, 'metal', { only: 'move' });
    }
  }

  // Handrail along an axis. The thin bars stay open to bullets, a clip keeps bodies from falling through.
  railing(mat, axis, at, from, to, y, { step = 2, height = 1.05 } = {}) {
    const p = (s, h) => (axis === 'x' ? [s, y + h, at] : [at, y + h, s]), n = Math.max(1, Math.round((to - from) / step));
    for (let i = 0; i <= n; i++) { const s = from + (to - from) * i / n; this.cyl(mat, p(s, 0), p(s, height), 0.022, { collide: false, seg: 8 }); }
    for (const h of [height * 0.52, height]) this.cyl(mat, p(from, h), p(to, h), h === height ? 0.025 : 0.016, { collide: false, seg: 10 });
    const c = (from + to) / 2, l = to - from; this.colliderBox(axis === 'x' ? c : at, y, axis === 'x' ? at : c, axis === 'x' ? l : 0.05, height, axis === 'x' ? 0.05 : l, 'metal', { only: 'move' });
  }

  result(extra = {}) { return { objects: this.objects, colliders: this.colliders, batches: this.batches, ...extra }; }
}

export function pose(x, y, z, rx = 0, ry = 0, rz = 0, s = 1) {
  return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(s, s, s));
}

function flip(g) { for (const a of Object.values(g.attributes)) for (let i = 0; i < a.count; i += 3) for (let k = 0; k < a.itemSize; k++) { const v = a.getComponent(i + 1, k); a.setComponent(i + 1, k, a.getComponent(i + 2, k)); a.setComponent(i + 2, k, v); } }

// Box projection in metres, by the triangle's main axis.
function projectUv(g, tile) {
  const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i += 3) {
    const ax = Math.abs(n.getX(i) + n.getX(i + 1) + n.getX(i + 2)), ay = Math.abs(n.getY(i) + n.getY(i + 1) + n.getY(i + 2)), az = Math.abs(n.getZ(i) + n.getZ(i + 1) + n.getZ(i + 2)), top = ay >= ax && ay >= az, side = ax > az;
    for (let j = i; j < i + 3; j++) { uv[j * 2] = (top || !side ? p.getX(j) : p.getZ(j)) / tile; uv[j * 2 + 1] = (top ? p.getZ(j) : p.getY(j)) / tile; }
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}
