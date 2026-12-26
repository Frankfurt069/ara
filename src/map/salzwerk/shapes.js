// Building blocks for the parts of the Salzwerk. bench(ctx) is the map builder with the cheap bevelled boxes, pipes and lathes of the Hallenbad plus what a salt works needs:
// boards with their grain, bolts, hinges, flanges, sagging cables, corrugated sheet, grating. Nothing here collides; collision stays with base/ or comes from b.collider(...).
import * as THREE from 'three';
import { bench as bath, chamfer, pane, cut, mid } from '../maps/hallenbad/shapes.js';
import { Builder, pose } from '../builder.js';
import { materials, UPRIGHT } from './materials.js';
import { lettering } from './surface.js';
import letters from './letters.json';
export { chamfer, pane, cut, mid, pose, materials };
// The Hallenbad's bench announces its own materials first. Here it gets a stand-in for that step, so that none of its pictures are loaded.
const drawer = new Map(), STAND_IN = { set: (n, m) => drawer.set(n, m), get: (n) => drawer.get(n) }, NO_ASSETS = { texture: () => null, tile: () => 1 };
const WITH_MATRIX = { box: 7, cyl: 4, lathe: 5, quad: 2, pipe: 3, add: 2, board: 7, bolt: 3, hinge: 2, span: 7, flange: 4, cable: 4, sheet: 6, grating: 6 };

export function bench(ctx, seed = 'bench') {
  const kit = materials(ctx), plain = !!ctx.mobile, rnd = kit.random(`salzwerk ${seed}`);
  const b = bath({ mobile: plain, settings: ctx.settings, assets: NO_ASSETS, map: { materials: STAND_IN, builder: () => new Builder(kit.materials), random: kit.random, layout: kit.layout } }), small = b.done;
  const V = (p) => new THREE.Vector3(...p), UP = new THREE.Vector3(0, 1, 0), turnTo = (dir, m = new THREE.Matrix4()) => m.makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, V(dir).normalize()));
  const onto = (at, dir, matrix) => { const m = turnTo(dir).setPosition(...at); return matrix ? m.premultiply(matrix) : m; };
  /** A wooden piece standing on (x, y, z) like b.box, with the grain along its longest side, its own place in the picture and its own tone. Use with swCrate, swCrateOld, swOak, swVeneer, swTimber, swPly. */
  b.board = (m, x, y, z, w, h, d, { bevel = 0.0025, matrix, rotX = 0, rotY = 0, rotZ = 0, ...o } = {}) => {
    const r = Math.min(bevel, w / 4, h / 4, d / 4), g = plain || r < 0.0012 ? new THREE.BoxGeometry(w, h, d).toNonIndexed() : chamfer(w, h, d, r), at = pose(x, y + h / 2, z, rotX, rotY, rotZ); if (matrix) at.premultiply(matrix);
    const size = [w, h, d], long = size.indexOf(Math.max(w, h, d)), tile = kit.materials.tile(m), P = g.attributes.position, N = g.attributes.normal, uv = new Float32Array(P.count * 2), i0 = Math.floor(rnd(0, 15.99)), j0 = Math.floor(rnd(0, 15.99)), s0 = rnd(0.02, 1.9), t0 = rnd(0.02, 0.95), up = UPRIGHT.has(m);
    for (let i = 0; i < P.count; i += 3) {
      const n = [0, 1, 2].map((k) => Math.abs(N.getComponent(i, k) + N.getComponent(i + 1, k) + N.getComponent(i + 2, k))), face = n.indexOf(Math.max(...n)), across = [0, 1, 2].filter((k) => k !== face && k !== long), a = face === long ? across[0] : long, c = face === long ? across[1] : across[0];
      for (let j = i; j < i + 3; j++) { const s = (P.getComponent(j, a) + size[a] / 2) / tile + s0 + 8 * i0, t = (P.getComponent(j, c) + size[c] / 2 + (face === long ? 0 : size[face] * 0.5 * face)) / tile + t0 + 8 * j0; uv[j * 2] = up ? t : s; uv[j * 2 + 1] = up ? s : t; }
    }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return b.add(m, g, { shadow: size.filter((v) => v > 0.05).length > 1, ...o, matrix: at, uv: false });
  };
  /** Hexagon bolt head with washer at `at`, looking along `dir`. r = half the width across the head */
  b.bolt = (m, at, dir = [0, 1, 0], { r = 0.011, washer = true, matrix, ...o } = {}) => {
    if (plain) return; const M = onto(at, dir, matrix); if (washer) b.add(m, new THREE.CylinderGeometry(r * 1.45, r * 1.5, r * 0.22, 10).translate(0, r * 0.11, 0), { shadow: false, ...o, matrix: M });
    b.add(m, new THREE.CylinderGeometry(r * 0.86, r, r * 0.85, 6).rotateY(rnd(0, 1)).translate(0, r * (washer ? 0.64 : 0.42), 0), { shadow: false, ...o, matrix: M });
  };
  /** Butt hinge: pin at `at` along y, leaves to both sides (or one with side 1 / -1), looking to +z. h in metres */
  b.hinge = (m, at, { h = 0.1, w = 0.035, side = 0, matrix, ...o } = {}) => {
    const [x, y, z] = at, q = { matrix, shadow: false, ...o }; for (let i = 0; i < 3; i++) b.cyl(m, [x, y - h / 2 + (i * h) / 3 + 0.0008, z + 0.006], [x, y - h / 2 + ((i + 1) * h) / 3 - 0.0008, z + 0.006], 0.0065, q);
    for (const s of side ? [side] : [-1, 1]) { b.box(m, x + s * (w / 2 + 0.003), y - h / 2, z + 0.00225, w, h, 0.0045, q); for (const k of [-0.32, 0, 0.32]) b.add(m, new THREE.SphereGeometry(0.0042, 6, 3, 0, 6.3, 0, 1.5).rotateX(Math.PI / 2).translate(x + s * (w * 0.62), y + k * h, z + 0.0045), q); }
  };
  /** Pair of pipe flanges with bolts around `at`; the pipe runs along `dir` and has radius r */
  b.flange = (m, at, dir, r, { bolts = r > 0.09 ? 8 : r > 0.05 ? 6 : 4, wide = r * 1.75 + 0.012, thick = 0.014 + r * 0.06, bolt = 'swSteel', matrix, ...o } = {}) => {
    const M = onto(at, dir, matrix), ring = (y) => b.add(m, new THREE.CylinderGeometry(wide, wide, thick, plain ? 10 : 28).translate(0, y, 0), { ...o, matrix: M }); ring(thick / 2 + 0.0015); ring(-thick / 2 - 0.0015); if (plain) return;
    b.add('swRubber', new THREE.CylinderGeometry(wide * 0.8, wide * 0.8, 0.003, 20, 1, true), { shadow: false, matrix: M }); const c = (wide + r) / 2, k = Math.min(0.011, (wide - r) * 0.28);
    for (let i = 0; i < bolts; i++) { const a = ((i + 0.5) / bolts) * Math.PI * 2, p = [Math.cos(a) * c, 0, Math.sin(a) * c]; for (const s of [1, -1]) b.bolt(bolt, [p[0], s * (thick + 0.0015), p[2]], [0, s, 0], { r: k, matrix: M }); }
  };
  /** Cable or rope between two points that sags by `sag` metres */
  b.cable = (m, p, q, r = 0.012, { sag = 0.15, seg = 14, matrix, ...o } = {}) => {
    const A = V(p), B = V(q), n = plain ? 5 : seg, pts = Array.from({ length: n + 1 }, (_, i) => { const t = i / n, v = A.clone().lerp(B, t); v.y -= sag * 4 * t * (1 - t); return v; }); return b.add(m, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n, r, plain ? 3 : r < 0.013 ? 5 : 8, false), { shadow: r > 0.01, ...o, matrix });
  };
  /** Corrugated steel wall, standing on (x, y, z), w long, h high, seen from +z (back: both sides). Container: pitch 0.278, deep 0.036; roof sheet: pitch 0.076, deep 0.018, round */
  b.sheet = (m, x, y, z, w, h, { pitch = 0.278, deep = 0.036, round = false, back = true, rotX = 0, rotY = 0, rotZ = 0, matrix, ...o } = {}) => {
    const line = [], n = Math.max(1, Math.round(w / pitch)), p = w / n; for (let i = 0; i < n; i++) { const s = -w / 2 + i * p; if (round) for (let k = 0; k < (plain ? 2 : 6); k++) { const t = k / (plain ? 2 : 6); line.push([s + t * p, (Math.cos(t * Math.PI * 2) - 1) * deep / 2]); } else line.push([s, 0], [s + p * 0.26, 0], [s + p * 0.5, -deep], [s + p * 0.76, -deep]); } line.push([w / 2, 0]);
    const pos = [], nor = [], put = (a, c, na, nc, f) => { const q = [[a, 0, na], [c, 0, nc], [c, h, nc], [a, 0, na], [c, h, nc], [a, h, na]]; for (const i of f > 0 ? [0, 1, 2, 3, 4, 5] : [0, 2, 1, 3, 5, 4]) { const [k, v, u] = q[i]; pos.push(k[0], v, k[1] - (f < 0 ? 0.002 : 0)); nor.push(f * u[0], 0, f * u[1]); } };
    const N = line.slice(1).map((c, i) => { const a = line[i], dx = c[0] - a[0], dz = c[1] - a[1], l = Math.hypot(dx, dz) || 1; return [-dz / l, dx / l]; }), at = (i) => { const a = N[Math.max(0, i - 1)], c = N[Math.min(N.length - 1, i)], l = Math.hypot(a[0] + c[0], a[1] + c[1]) || 1; return [(a[0] + c[0]) / l, (a[1] + c[1]) / l]; };
    for (let i = 0; i < N.length; i++) for (const f of back ? [1, -1] : [1]) put(line[i], line[i + 1], round ? at(i) : N[i], round ? at(i + 1) : N[i], f);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); const M = pose(x, y, z, rotX, rotY, rotZ); if (matrix) M.premultiply(matrix); return b.add(m, g, { ...o, matrix: M });
  };
  /** Walkway grating with its top at y, middle (x, z), w along x, d along z: bearing bars every 34 mm across x, twisted rods every 100 mm, a frame. On phones a chequer plate. */
  b.grating = (m, x, y, z, w, d, { bar = 0.034, high = 0.03, matrix, ...o } = {}) => {
    if (plain) return b.box('swChecker', x, y - high, z, w, high, d, { matrix, ...o }); const q = { matrix, bevel: 0, ...o }, n = Math.max(1, Math.round(w / bar)), k = Math.max(1, Math.round(d / 0.1)), pos = [];
    const strip = (x0, x1, y0, y1, z0, z1, faces) => { const c = { t: [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], l: [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], r: [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], f: [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], b: [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], u: [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]] }; for (const f of faces) { const [A, B, C, D] = c[f]; pos.push(...A, ...B, ...C, ...A, ...C, ...D); } };
    for (let i = 1; i < n; i++) { const s = x - w / 2 + (i * w) / n; strip(s - 0.0015, s + 0.0015, y - high, y, z - d / 2 + 0.004, z + d / 2 - 0.004, 'tlru'); } for (let i = 1; i < k; i++) { const s = z - d / 2 + (i * d) / k; strip(x - w / 2 + 0.004, x + w / 2 - 0.004, y - 0.009, y - 0.002, s - 0.003, s + 0.003, 'tfbu'); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); b.add(m, g, { matrix, ...o });
    for (const s of [-1, 1]) { b.box(m, x, y - high, z + s * (d / 2 - 0.002), w, high, 0.004, q); b.box(m, x + s * (w / 2 - 0.002), y - high, z, 0.004, high, d - 0.008, q); }
  };
  /** The same helpers in the frame of a thing: const t = b.at(x, y, z, turn); t.box(...) is then relative to it */
  b.at = (x, y = 0, z = 0, turn = 0, scale = 1) => b.frame(x.isMatrix4 ? x : pose(x, y, z, 0, turn, 0, scale));
  b.frame = (M) => { const f = { plain, random: rnd, matrix: M, frame: (m) => b.frame(M.clone().multiply(m)), at: (...a) => b.frame(M.clone().multiply(pose(a[0], a[1] ?? 0, a[2] ?? 0, 0, a[3] ?? 0))) }; for (const [k, n] of Object.entries(WITH_MATRIX)) f[k] = (...a) => { const o = a[n] ?? {}, l = a.slice(0, n); while (l.length < n) l.push(undefined); return b[k](...l, { ...o, matrix: o.matrix ? M.clone().multiply(o.matrix) : M }); }; return f; };
  /** b.done({ objects, colliders }) instead of b.result(): on a computer one mesh per material and 30 m, on phones one per material. Without `colliders` the collision of base/ stays. */
  b.done = (extra = {}) => (plain ? small(extra) : b.result({ colliders: 'base', ...extra }));
  return b;
}

const FACE = { south: 0, east: Math.PI / 2, north: Math.PI, west: -Math.PI / 2 };
/** Lettering of any text, one draw call for all: const t = writing(ctx); t.put('SALZ', x, y, z, 'south', { height: 0.2 }); objects.push(t.mesh('hall')). (x, y, z) is the middle, height that of a capital letter. Lies 1.5 mm in front of the wall. */
export function writing(ctx) {
  const pos = [], nor = [], uv = [], col = [], v = new THREE.Vector3(), n = new THREE.Vector3(), c = new THREE.Color(), S = letters.size;
  const width = (text, style = 'stencil', gap = 0.02) => [...text].reduce((s, ch) => s + (letters.cells[style][ch]?.[6] ?? 0.32) + gap, -gap);
  return {
    /** metres */
    width: (text, height, style, gap) => width(text, style, gap) * height,
    /** face: south, east, north, west or an angle; or give a matrix whose z looks at the reader. style: stencil | paint. align: center | left | right */
    put(text, x, y, z, face = 'south', { height = 0.1, color = 0x1a1a18, style = 'stencil', gap = 0.02, align = 'center', pitch = 0, roll = 0, matrix } = {}) {
      const M = pose(x, y, z, pitch, FACE[face] ?? face, roll); if (matrix) M.premultiply(matrix); n.set(0, 0, 1).transformDirection(M); c.set(color); let s = align === 'left' ? 0 : -width(text, style, gap) * (align === 'right' ? 1 : 0.5);
      for (const ch of text) { const k = letters.cells[style][ch]; if (!k) { s += 0.32 + gap; continue; } const [px, py, w, h, left, top, adv] = k, u = letters.pixel;
        const lo = Math.max(0, (-gap / 2 - left) / (w * u)), hi = Math.min(1, (adv + gap / 2 - left) / (w * u)); // no overlap with the letters beside it
        for (const [e, j] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { const i = e ? hi : lo; v.set((s + left + i * w * u) * height, (top - (1 - j) * h * u - 0.5) * height, 0.0015).applyMatrix4(M); pos.push(v.x, v.y, v.z); nor.push(n.x, n.y, n.z); uv.push((px + i * w) / S, 1 - (py + (1 - j) * h) / S); col.push(c.r, c.g, c.b); }
        s += adv + gap; }
      return this;
    },
    mesh(name = 'letters') {
      const kit = ctx.map.materials; let m = writing.made?.get(kit); if (!m) { m = lettering(ctx.assets.texture('maps/salzwerk/letters.webp'), letters); (writing.made ??= new WeakMap()).set(kit, m); }
      const g = new THREE.BufferGeometry(); for (const [k, a, i] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['color', col, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, i)); const mesh = new THREE.Mesh(g, m); mesh.name = `salzwerk letters ${name}`; mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; return mesh;
    },
  };
}
