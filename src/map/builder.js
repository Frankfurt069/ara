import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
export const SURFACE = { asphalt: 'concrete', yard: 'concrete', concrete: 'concrete', concreteDark: 'concrete', brick: 'concrete', brickOld: 'concrete', plaster: 'concrete', plasterTeal: 'concrete', metal: 'metal', rust: 'metal', steel: 'metal', paintTeal: 'metal', paintOchre: 'metal', wood: 'wood', woodDark: 'wood', rock: 'concrete', salt: 'salt', dirt: 'dirt' };
// Collects geometry per material and zone cell, so the whole level is a few dozen draw calls that can still be culled.
export class Builder {
  constructor(assets) { this.assets = assets; this.groups = new Map(); this.cols = []; this.boxes = []; }
  add(mat, geo, { collide = true, matrix, uv = true, shadow = true } = {}) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone(); if (matrix) g.applyMatrix4(matrix);
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    g.morphAttributes = {}; g.clearGroups(); if (uv) this.#project(g, this.assets.tile(mat));
    g.computeBoundingBox(); const c = g.boundingBox.getCenter(new THREE.Vector3()), key = `${mat}|${Math.floor(c.x / 30)}|${Math.floor(c.z / 30)}|${shadow}`;
    if (!this.groups.has(key)) this.groups.set(key, []); this.groups.get(key).push(g);
    if (collide) { this.cols.push({ g, s: SURFACE[mat] ?? 'concrete' }); this.boxes.push(g.boundingBox.clone()); }
    return g;
  }
  #project(g, tile) {
    const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i += 3) {
      const ax = Math.abs(n.getX(i) + n.getX(i + 1) + n.getX(i + 2)), ay = Math.abs(n.getY(i) + n.getY(i + 1) + n.getY(i + 2)), az = Math.abs(n.getZ(i) + n.getZ(i + 1) + n.getZ(i + 2));
      for (let j = i; j < i + 3; j++) { const x = p.getX(j), y = p.getY(j), z = p.getZ(j); uv[j * 2] = (ay >= ax && ay >= az ? x : ax > az ? z : x) / tile; uv[j * 2 + 1] = (ay >= ax && ay >= az ? z : y) / tile; }
    }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  }
  // Box from its base centre; bevelled edges catch light, which is what removes the "game block" look.
  box(mat, x, y, z, w, h, d, { bevel = 0.03, rotY = 0, rotX = 0, rotZ = 0, ...o } = {}) {
    const r = Math.min(bevel, w / 2.1, h / 2.1, d / 2.1), geo = r > 0.004 ? new RoundedBoxGeometry(w, h, d, 2, r) : new THREE.BoxGeometry(w, h, d);
    return this.add(mat, geo, { ...o, matrix: new THREE.Matrix4().compose(new THREE.Vector3(x, y + h / 2, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rotX, rotY, rotZ)), new THREE.Vector3(1, 1, 1)) });
  }
  cyl(mat, a, b, r, o = {}) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), g = new THREE.CylinderGeometry(r, r, d.length(), o.seg ?? 20);
    return this.add(mat, g, { ...o, matrix: new THREE.Matrix4().compose(A.add(B).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), new THREE.Vector3(1, 1, 1)) });
  }
  lathe(mat, x, y, z, profile, o = {}) { return this.add(mat, new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(r, h)), o.seg ?? 32), { ...o, matrix: new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(o.rotX ?? 0, o.rotY ?? 0, o.rotZ ?? 0)), new THREE.Vector3(1, 1, 1)) }); }
  // Wall along x or z with openings [from, to, bottom, top].
  wall(mat, axis, at, from, to, y0, h, openings = [], t = 0.4, trim = 'concrete') {
    const seg = (a, b, lo, hi, m = mat, th = t, col = true) => { if (b - a < 0.02 || hi - lo < 0.02) return; const c = (a + b) / 2; axis === 'x' ? this.box(m, c, y0 + lo, at, b - a, hi - lo, th, { bevel: 0.02, collide: col }) : this.box(m, at, y0 + lo, c, th, hi - lo, b - a, { bevel: 0.02, collide: col }); };
    let cur = from; for (const [a, b, lo, hi] of [...openings].sort((p, q) => p[0] - q[0])) { seg(cur, a, 0, h); seg(a, b, 0, lo); seg(a, b, hi, h); const e = 0.12; seg(a - e, a, lo, hi, trim, t + 0.12); seg(b, b + e, lo, hi, trim, t + 0.12); seg(a - e, b + e, hi, hi + 0.18, trim, t + 0.16); if (lo > 0.1) seg(a - e, b + e, lo - 0.1, lo, trim, t + 0.22); cur = b; }
    seg(cur, to, 0, h); seg(from, to, 0, 0.45, 'concreteDark', t + 0.1, false);
  }
  stairs(mat, x, z, dir, width, height, run, y = 0) { // dir: [dx, dz] uphill; smooth ramp collider under visible steps
    const n = Math.round(height / 0.18), [dx, dz] = dir;
    for (let i = 0; i < n; i++) { const s = (i + 0.5) * run / n; this.box(mat, x + dx * s, y + (i + 1) * height / n - 0.08, z + dz * s, dx ? run / n + 0.05 : width, 0.08, dz ? run / n + 0.05 : width, { bevel: 0.012, collide: false }); }
    const L = Math.hypot(run, height), a = Math.atan2(height, run), g = new THREE.BoxGeometry(width, 0.1, L);
    g.applyMatrix4(new THREE.Matrix4().makeRotationX(-a)); g.applyMatrix4(new THREE.Matrix4().makeRotationY(Math.atan2(dx, dz))); g.translate(x + dx * run / 2, y + height / 2 - 0.05, z + dz * run / 2);
    this.cols.push({ g: g.toNonIndexed(), s: 'metal' }); g.computeBoundingBox(); this.boxes.push(g.boundingBox.clone());
    for (const s of [-1, 1]) { const ox = dz ? s * width / 2 : 0, oz = dx ? s * width / 2 : 0; this.cyl('steel', [x + ox, y + 1, z + oz], [x + ox + dx * run, y + height + 1, z + oz + dz * run], 0.03, { collide: false }); this.cyl(mat, [x + ox, y, z + oz], [x + ox + dx * run, y + height, z + oz + dz * run], 0.07, { collide: false }); }
  }
  finish(scene) {
    for (const [key, list] of this.groups) { const [mat, , , sh] = key.split('|'), m = new THREE.Mesh(mergeGeometries(list), this.assets.material(mat)); m.castShadow = sh === 'true'; m.receiveShadow = true; m.matrixAutoUpdate = false; scene.add(m); }
    const pos = this.cols.reduce((n, c) => n + c.g.attributes.position.array.length, 0), arr = new Float32Array(pos), surf = []; let o = 0;
    for (const { g, s } of this.cols) { const a = g.attributes.position.array; arr.set(a, o); surf.push([(o += a.length) / 9, s]); }
    const col = new THREE.BufferGeometry(); col.setAttribute('position', new THREE.BufferAttribute(arr, 3)); this.groups.clear(); return { col, surf };
  }
}
